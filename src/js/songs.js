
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

export async function addSong(uid, data) {
  const song = {
    title: data.title.trim(),
    artist: data.artist.trim(),
    audioUrl: data.audioUrl.trim(),
    coverUrl: data.coverUrl?.trim() || "",
    album: data.album?.trim() || "",
    liked: false,
    plays: 0,
    createdAt: serverTimestamp()
  };

  const result = await addDoc(songsCollection(uid), song);

  return {
    id: result.id,
    ...song
  };
}

export async function removeSong(uid, songId) {
  await deleteDoc(
    doc(db, "users", uid, "songs", songId)
  );
}

export async function toggleSongLike(uid, songId, liked) {
  await updateDoc(
    doc(db, "users", uid, "songs", songId),
    { liked: !liked }
  );
}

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

export async function incrementSongPlay(uid, songId) {
  await updateDoc(
    doc(db, "users", uid, "songs", songId),
    { plays: increment(1) }
  );
}
