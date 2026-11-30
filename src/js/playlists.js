
import {
  collection,
  addDoc,
  deleteDoc,
  doc,
  updateDoc,
  onSnapshot,
  serverTimestamp,
  arrayUnion
} from "firebase/firestore";

import { db } from "./firebase.js";

const playlistsCollection = uid =>
  collection(db, "users", uid, "playlists");

export async function createPlaylist(uid, data) {
  const playlist = {
    name: data.name.trim(),
    description: data.description?.trim() || "",
    songIds: [],
    createdAt: serverTimestamp()
  };

  const result = await addDoc(
    playlistsCollection(uid),
    playlist
  );

  return { id: result.id, ...playlist };
}

export function listenToPlaylists(uid, callback, onError) {
  return onSnapshot(
    playlistsCollection(uid),
    snapshot => {
      const playlists = snapshot.docs.map(item => ({
        id: item.id,
        ...item.data()
      }));

      playlists.sort(
        (a, b) =>
          (b.createdAt?.seconds || 0) -
          (a.createdAt?.seconds || 0)
      );

      callback(playlists);
    },
    error => onError?.(error)
  );
}

export async function addSongToPlaylist(
  uid, playlistId, songId
) {
  await updateDoc(
    doc(db, "users", uid, "playlists", playlistId),
    { songIds: arrayUnion(songId) }
  );
}

export async function deletePlaylist(uid, playlistId) {
  await deleteDoc(
    doc(db, "users", uid, "playlists", playlistId)
  );
}
