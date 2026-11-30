
// Import Firebase SDK functions
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyCMgu_B4DmssY1oa1p8Rj61z_YB6CCOG20",
  authDomain: "mytune-f9459.firebaseapp.com",
  projectId: "mytune-f9459",
  storageBucket: "mytune-f9459.firebasestorage.app",
  messagingSenderId: "833160941449",
  appId: "1:833160941449:web:9f087d103bb10acf145b58",
  measurementId: "G-VJ9MN7DJ0T"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firebase Authentication
export const auth = getAuth(app);

// Initialize Cloud Firestore
export const db = getFirestore(app);

// Export Firebase app
export default app;
