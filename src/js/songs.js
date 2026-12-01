
import {
  collection,
  addDoc,
  deleteDoc,
  doc,
  updateDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
  increment
} from "firebase/firestore";

import { db } from "./firebase.js";

/* ---------------- COLLECTION REFERENCES ---------------- */

const songsCollection = (uid) =>
  collection(db, "users", uid, "songs");

const songDocument = (uid, songId) =>
  doc(db, "users", uid, "songs", songId);

/* ---------------- ADD LOCAL SONG ---------------- */

export async function addSong(uid, data) {
  if (!uid) {
    throw new Error("User is not logged in.");
  }

  if (!data || typeof data !== "object") {
    throw new Error("Invalid song information.");
  }

  const title = data.title?.trim() || "";
  const artist = data.artist?.trim() || "";
  const localFileId = data.localFileId;

  if (!title) {
    throw new Error("Song title is required.");
  }

  if (!artist) {
    throw new Error("Artist name is required.");
  }

  if (
    typeof localFileId !== "string" ||
    !localFileId.trim()
  ) {
    throw new Error("A valid local music file reference is required.");
  }

  const song = {
    title,
    artist,
    album: data.album?.trim() || "",
    coverUrl: data.coverUrl?.trim() || "",

    // Local music information
    sourceType: "local",
    fileName: data.fileName || "",
    fileSize: Number(data.fileSize) || 0,
    fileHash: data.fileHash || "",
    duration: Number(data.duration) || 0,
    localFileId: localFileId.trim(),

    // Song statistics
    liked: false,
    plays: 0,

    createdAt: serverTimestamp()
  };

  const result = await addDoc(
    songsCollection(uid),
    song
  );

  return {
    id: result.id,
    ...song
  };
}

/* ---------------- DELETE SONG ---------------- */

export async function removeSong(uid, songId) {
  if (!uid || !songId) {
    throw new Error("User ID and song ID are required.");
  }

  await deleteDoc(
    songDocument(uid, songId)
  );
}

/* ---------------- LIKE / UNLIKE SONG ---------------- */

export async function toggleSongLike(uid, songId, liked) {
  if (!uid || !songId) {
    throw new Error("User ID and song ID are required.");
  }

  await updateDoc(
    songDocument(uid, songId),
    {
      liked: !liked
    }
  );
}

/* ---------------- REAL-TIME SONG LISTENER ---------------- */

export function listenToSongs(uid, callback, onError) {
  if (!uid) {
    throw new Error("User is not logged in.");
  }

  if (typeof callback !== "function") {
    throw new Error("A valid songs callback is required.");
  }

  const q = query(
    songsCollection(uid),
    orderBy("createdAt", "desc")
  );

  return onSnapshot(
    q,

    (snapshot) => {
      const songs = snapshot.docs.map((item) => ({
        id: item.id,
        ...item.data()
      }));

      callback(songs);
    },

    (error) => {
      if (typeof onError === "function") {
        onError(error);
      } else {
        console.error("Error loading songs:", error);
      }
    }
  );
}

/* ---------------- INCREMENT SONG PLAYS ---------------- */

export async function incrementSongPlay(uid, songId) {
  if (!uid || !songId) {
    throw new Error("User ID and song ID are required.");
  }

  await updateDoc(
    songDocument(uid, songId),
    {
      plays: increment(1)
    }
  );
}

/* ---------------- UPDATE SONG METADATA ---------------- */

export async function updateSong(uid, songId, data) {
  if (!uid || !songId) {
    throw new Error("User ID and song ID are required.");
  }

  if (!data || typeof data !== "object") {
    throw new Error("Invalid song update information.");
  }

  const updates = {};

  if (data.title !== undefined) {
    updates.title = data.title.trim();
  }

  if (data.artist !== undefined) {
    updates.artist = data.artist.trim();
  }

  if (data.album !== undefined) {
    updates.album = data.album.trim();
  }

  if (data.coverUrl !== undefined) {
    updates.coverUrl = data.coverUrl.trim();
  }

  if (data.duration !== undefined) {
    updates.duration = Number(data.duration) || 0;
  }

  if (Object.keys(updates).length === 0) {
    return;
  }

  await updateDoc(
    songDocument(uid, songId),
    updates
  );
}
