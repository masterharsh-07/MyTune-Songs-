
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

const songsCollection = uid =>
  collection(db, "users", uid, "songs");

// Extract YouTube video ID from supported URL formats
export function getYouTubeVideoId(value) {
  if (!value) return null;

  try {
    const url = new URL(value);
    const host = url.hostname.replace(/^www\./, "");

    let id = null;

    if (host === "youtu.be") {
      id = url.pathname.split("/").filter(Boolean)[0];
    } else if (
      host === "youtube.com" ||
      host === "m.youtube.com" ||
      host === "music.youtube.com"
    ) {
      id =
        url.searchParams.get("v") ||
        url.pathname.match(
          /^\/(?:embed|shorts|live)\/([^/?]+)/
        )?.[1];
    }

    return id && /^[a-zA-Z0-9_-]{11}$/.test(id)
      ? id
      : null;

  } catch {
    return null;
  }
}

// ADD SONG
export async function addSong(uid, data) {

  const audioUrl = data.audioUrl?.trim() || "";
  const youtubeUrl = data.youtubeUrl?.trim() || "";

  if (Boolean(audioUrl) === Boolean(youtubeUrl)) {
    throw new Error(
      "Enter either an MP3 URL or a YouTube URL, not both."
    );
  }

  let youtubeVideoId = null;
  let sourceType = "audio";

  if (youtubeUrl) {

    youtubeVideoId = getYouTubeVideoId(youtubeUrl);

    if (!youtubeVideoId) {
      throw new Error(
        "Please enter a valid YouTube video URL."
      );
    }

    sourceType = "youtube";
  }

  const coverUrl =
    data.coverUrl?.trim() ||
    (
      youtubeVideoId
        ? `https://img.youtube.com/vi/${youtubeVideoId}/hqdefault.jpg`
        : ""
    );

  const song = {

    title: data.title.trim(),

    artist: data.artist.trim(),

    audioUrl: audioUrl,

    youtubeUrl: youtubeUrl,

    youtubeVideoId: youtubeVideoId,

    sourceType: sourceType,

    coverUrl: coverUrl,

    album: data.album?.trim() || "",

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

// DELETE SONG
export async function removeSong(uid, songId) {

  await deleteDoc(
    doc(db, "users", uid, "songs", songId)
  );

}

// LIKE / UNLIKE SONG
export async function toggleSongLike(uid, songId, liked) {

  await updateDoc(
    doc(db, "users", uid, "songs", songId),
    {
      liked: !liked
    }
  );

}

// REAL-TIME SONG LISTENER
export function listenToSongs(uid, callback, onError) {

  const q = query(
    songsCollection(uid),
    orderBy("createdAt", "desc")
  );

  return onSnapshot(
    q,

    snapshot => {

      const songs = snapshot.docs.map(item => ({
        id: item.id,
        ...item.data()
      }));

      callback(songs);

    },

    error => onError?.(error)
  );

}

// INCREMENT SONG PLAYS
export async function incrementSongPlay(uid, songId) {

  await updateDoc(
    doc(db, "users", uid, "songs", songId),
    {
      plays: increment(1)
    }
  );

}
