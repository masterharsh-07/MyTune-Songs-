
import { addSong } from "./songs.js";

const DB_NAME = "MyTuneLocalLibrary";
const STORE_NAME = "fileHandles";
const AUDIO_EXTENSIONS = /\.(mp3|wav|ogg|m4a|aac|flac|opus|webm)$/i;

/* ---------------- INDEXEDDB ---------------- */

function openLibraryDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function saveFileHandle(id, handle) {
  if (typeof id !== "string" || !id.trim() || !handle) {
    throw new Error("Invalid file handle or file ID.");
  }

  const db = await openLibraryDB();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readwrite");

    transaction.objectStore(STORE_NAME).put({ id, handle });

    transaction.oncomplete = () => {
      db.close();
      resolve();
    };

    transaction.onerror = () => {
      db.close();
      reject(transaction.error);
    };

    transaction.onabort = () => {
      db.close();
      reject(transaction.error || new Error("Saving file handle was aborted."));
    };
  });
}

async function readFileHandle(id) {
  if (typeof id !== "string" || !id.trim()) {
    throw new Error(
      "Invalid local file ID. This song may need to be imported again."
    );
  }

  const db = await openLibraryDB();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readonly");
    const request = transaction.objectStore(STORE_NAME).get(id);

    request.onsuccess = () => {
      const handle = request.result?.handle || null;
      db.close();
      resolve(handle);
    };

    request.onerror = () => {
      db.close();
      reject(request.error);
    };

    transaction.onabort = () => {
      db.close();
      reject(transaction.error || new Error("Unable to read local file handle."));
    };
  });
}

export async function removeLocalFile(id) {
  if (typeof id !== "string" || !id.trim()) return;

  const db = await openLibraryDB();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readwrite");

    transaction.objectStore(STORE_NAME).delete(id);

    transaction.oncomplete = () => {
      db.close();
      resolve();
    };

    transaction.onerror = () => {
      db.close();
      reject(transaction.error);
    };
  });
}

/* ---------------- SONG METADATA ---------------- */

function getSongMetadata(fileName) {
  const nameWithoutExtension = fileName.replace(/\.[^/.]+$/, "");
  const parts = nameWithoutExtension.split(" - ");

  if (parts.length >= 2) {
    return {
      artist: parts[0].trim() || "Unknown Artist",
      title: parts.slice(1).join(" - ").trim() || nameWithoutExtension
    };
  }

  return {
    title: nameWithoutExtension.trim(),
    artist: "Unknown Artist"
  };
}

/* ---------------- FOLDER SCANNING ---------------- */

async function collectAudioFiles(directoryHandle, files = []) {
  for await (const [name, handle] of directoryHandle.entries()) {
    if (handle.kind === "file" && AUDIO_EXTENSIONS.test(name)) {
      files.push(handle);
    }

    if (handle.kind === "directory") {
      await collectAudioFiles(handle, files);
    }
  }

  return files;
}

/* ---------------- IMPORT MUSIC FOLDER ---------------- */

export async function importMusicFolder(uid, onProgress = () => {}) {
  if (!uid) {
    throw new Error("You must be logged in to import music.");
  }

  if (!("showDirectoryPicker" in window)) {
    throw new Error("Folder importing requires Chrome or Edge.");
  }

  // This must be invoked directly from a user click.
  const directoryHandle = await window.showDirectoryPicker({
    mode: "read"
  });

  onProgress({ stage: "scanning", current: 0, total: 0 });

  const fileHandles = await collectAudioFiles(directoryHandle);

  if (!fileHandles.length) {
    return { imported: 0, failed: 0, total: 0 };
  }

  let imported = 0;
  let failed = 0;
  let completed = 0;

  onProgress({
    stage: "importing",
    current: 0,
    total: fileHandles.length
  });

  const concurrency = 4;

  async function worker() {
    while (true) {
      const index = completed++;

      if (index >= fileHandles.length) return;

      const handle = fileHandles[index];
      const localFileId = crypto.randomUUID();

      try {
        const file = await handle.getFile();
        const metadata = getSongMetadata(file.name);

        // Save the local file reference first.
        await saveFileHandle(localFileId, handle);

        try {
          await addSong(uid, {
            title: metadata.title,
            artist: metadata.artist,
            album: "",
            coverUrl: "",
            sourceType: "local",
            fileName: file.name,
            fileSize: file.size,
            fileHash: "",
            duration: 0,
            localFileId
          });

          imported++;
        } catch (error) {
          await removeLocalFile(localFileId);
          throw error;
        }
      } catch (error) {
        console.error("Unable to import:", handle.name, error);
        failed++;
      }

      onProgress({
        stage: "importing",
        current: Math.min(completed, fileHandles.length),
        total: fileHandles.length,
        imported,
        failed,
        fileName: handle.name
      });
    }
  }

  await Promise.all(
    Array.from(
      { length: Math.min(concurrency, fileHandles.length) },
      () => worker()
    )
  );

  return {
    imported,
    failed,
    total: fileHandles.length
  };
}

/* ---------------- GET LOCAL AUDIO FILE ---------------- */

export async function getLocalFile(localFileId) {
  if (typeof localFileId !== "string" || !localFileId.trim()) {
    throw new Error(
      "This song has no valid local file ID. Please import it again."
    );
  }

  const handle = await readFileHandle(localFileId);

  if (!handle) {
    throw new Error(
      "Local music file reference not found. Please import the music folder again."
    );
  }

  let permission = await handle.queryPermission({ mode: "read" });

  if (permission !== "granted") {
    permission = await handle.requestPermission({ mode: "read" });
  }

  if (permission !== "granted") {
    throw new Error(
      "Music folder permission is required. Please reconnect your music folder."
    );
  }

  return await handle.getFile();
}
