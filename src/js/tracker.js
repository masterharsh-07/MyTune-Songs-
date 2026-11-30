
import {
  collection,
  addDoc,
  doc,
  updateDoc,
  increment,
  serverTimestamp
} from "firebase/firestore";

import { db } from "./firebase.js";

const historyCollection = uid =>
  collection(db, "users", uid, "listeningHistory");

export async function recordPlay(uid, song) {
  const result = await addDoc(
    historyCollection(uid),
    {
      songId: song.id,
      title: song.title,
      artist: song.artist,
      playedAt: serverTimestamp(),
      listenedSeconds: 0
    }
  );

  return result.id;
}

export async function addListeningTime(
  uid, historyId, seconds
) {
  if (!historyId || seconds <= 0) return;

  await updateDoc(
    doc(
      db,
      "users",
      uid,
      "listeningHistory",
      historyId
    ),
    {
      listenedSeconds: increment(seconds)
    }
  );
}
