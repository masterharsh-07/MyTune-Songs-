
import {
  doc,
  getDoc,
  setDoc,
  serverTimestamp
} from "firebase/firestore";

import { db } from "./firebase.js";

// ============================================
// CREATE OR UPDATE USER PROFILE
// ============================================

export async function ensureUserDoc(user, extra = {}) {

  if (!user || !user.uid) {
    throw new Error("Invalid Firebase user.");
  }

  try {

    const userRef = doc(db, "users", user.uid);

    // Check whether user profile already exists
    const snapshot = await getDoc(userRef);

    const profile = {
      uid: user.uid,
      displayName:
        extra.displayName || user.displayName || "MyTune User",
      email: user.email || "",
      photoURL: user.photoURL || "",
      updatedAt: serverTimestamp()
    };

    if (!snapshot.exists()) {

      // Create new user profile
      await setDoc(userRef, {
        ...profile,
        createdAt: serverTimestamp()
      });

      console.log("New user profile created:", user.uid);

    } else {

      // Update existing user profile
      await setDoc(userRef, profile, {
        merge: true
      });

      console.log("User profile updated:", user.uid);

    }

    return true;

  } catch (error) {

    console.error("Firestore ensureUserDoc failed:", {
      code: error.code,
      message: error.message,
      uid: user.uid
    });

    throw error;
  }
}
