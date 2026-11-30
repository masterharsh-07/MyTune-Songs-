const BASE_URL = import.meta.env.BASE_URL;
const LOGIN_URL = `${BASE_URL}src/pages/login.html`;
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
  onAuthStateChanged,
  updateProfile,
  sendPasswordResetEmail
} from "firebase/auth";

import { auth } from "./firebase.js";
import { ensureUserDoc } from "./profile.js";

// ============================================
// GOOGLE PROVIDER
// ============================================

const googleProvider = new GoogleAuthProvider();

// ============================================
// DISPLAY MESSAGES
// ============================================

function showMessage(elementId, message, type = "error") {
  const element = document.getElementById(elementId);

  if (!element) return;

  element.textContent = message;
  element.style.color =
    type === "success" ? "#22c55e" : "#ef4444";

  element.style.fontSize = "14px";
  element.style.marginTop = "12px";
  element.style.marginBottom = "12px";
}

// ============================================
// FIREBASE ERROR MESSAGES
// ============================================

function getErrorMessage(error) {
  const errors = {
    "auth/email-already-in-use":
      "This email is already registered. Please login.",

    "auth/invalid-email":
      "Please enter a valid email address.",

    "auth/weak-password":
      "Password must contain at least 6 characters.",

    "auth/user-not-found":
      "No account found with this email.",

    "auth/wrong-password":
      "Incorrect email or password.",

    "auth/invalid-credential":
      "Incorrect email or password.",

    "auth/user-disabled":
      "This account has been disabled.",

    "auth/popup-closed-by-user":
      "Google sign-in was cancelled.",

    "auth/network-request-failed":
      "Network error. Check your internet connection.",

    "auth/too-many-requests":
      "Too many attempts. Please try again later.",

    "auth/operation-not-allowed":
      "This sign-in method is not enabled in Firebase.",

    "auth/api-key-not-valid":
      "Firebase API key is invalid. Check your Firebase configuration.",

    "auth/unauthorized-domain":
      "This website domain is not authorized in Firebase."
  };

  return errors[error?.code] ||
    error?.message ||
    "Something went wrong. Please try again.";
}

// ============================================
// SAVE USER PROFILE SAFELY
// ============================================

async function saveUserProfile(user, name = "") {
  try {
    await ensureUserDoc(user, {
      displayName: name || user.displayName || ""
    });

    console.log("User profile saved successfully.");

    return true;

  } catch (error) {
    console.error("Firestore profile error:", error);

    return false;
  }
}

// ============================================
// REGISTER USER
// ============================================

async function registerUser(name, email, password) {

  // Step 1: Create Firebase Authentication account
  const userCredential =
    await createUserWithEmailAndPassword(
      auth,
      email,
      password
    );

  const user = userCredential.user;

  console.log("Firebase account created:", user.uid);

  // Step 2: Update display name
  try {
    await updateProfile(user, {
      displayName: name
    });

    console.log("Display name updated.");

  } catch (error) {
    console.error("Display name update error:", error);
  }

  // Step 3: Save profile in Firestore
  const profileSaved = await saveUserProfile(user, name);

  // Step 4: Sign out after registration
  try {
    await signOut(auth);
    console.log("User signed out after registration.");

  } catch (error) {
    console.error("Sign-out error:", error);
  }

  return {
    user,
    profileSaved
  };
}

// ============================================
// LOGIN USER
// ============================================

async function loginUser(email, password) {

  const userCredential =
    await signInWithEmailAndPassword(
      auth,
      email,
      password
    );

  const user = userCredential.user;

  console.log("Login successful:", user.uid);

  // Attempt to create or update the profile.
  // Do not block authentication if profile saving fails.
  await saveUserProfile(user);

  return user;
}

// ============================================
// GOOGLE SIGN-IN
// ============================================

async function googleSignIn() {

  const result = await signInWithPopup(
    auth,
    googleProvider
  );

  const user = result.user;

  console.log("Google sign-in successful:", user.uid);

  await saveUserProfile(user);

  return user;
}

// ============================================
// LOGOUT
// ============================================

export async function logout() {

  try {
    await signOut(auth);

   window.location.href = `${import.meta.env.BASE_URL}src/pages/login.html`;

  } catch (error) {
    console.error("Logout error:", error);
    alert(getErrorMessage(error));
  }
}

// ============================================
// AUTHENTICATION PROTECTION
// ============================================

export function requireAuth(callback) {

  onAuthStateChanged(auth, user => {

    if (user) {
      callback(user);

    } else {
      window.location.href = `${import.meta.env.BASE_URL}src/pages/login.html`;
    }

  });
}

// ============================================
// SETUP AUTHENTICATION PAGES
// ============================================

function setupAuthPage() {

  const loginForm =
    document.getElementById("loginForm");

  const registerForm =
    document.getElementById("registerForm");

  const isRegisterPage = !!registerForm;

  // ==========================================
  // REGISTRATION
  // ==========================================

  if (registerForm) {

    registerForm.addEventListener("submit", async event => {

      event.preventDefault();

      const form = event.currentTarget;

      const name =
        form.elements.namedItem("name")?.value.trim();

      const email =
        form.elements.namedItem("email")?.value.trim();

      const password =
        form.elements.namedItem("password")?.value;

      const confirmPassword =
        form.elements.namedItem("confirmPassword")?.value;

      if (!name || !email || !password || !confirmPassword) {

        showMessage(
          "registerMessage",
          "Please fill in all fields."
        );

        return;
      }

      if (password !== confirmPassword) {

        showMessage(
          "registerMessage",
          "Passwords do not match."
        );

        return;
      }

      if (password.length < 6) {

        showMessage(
          "registerMessage",
          "Password must contain at least 6 characters."
        );

        return;
      }

      const submitButton =
        form.querySelector('[type="submit"]');

      if (submitButton) submitButton.disabled = true;

      try {

        const result = await registerUser(
          name,
          email,
          password
        );

        // Account creation succeeded.
        const message = result.profileSaved
          ? "Registration successful! Redirecting to login..."
          : "Account created! Profile saving needs attention. Redirecting to login...";

        showMessage(
          "registerMessage",
          message,
          "success"
        );

        form.reset();

        // Redirect to login page
        setTimeout(() => {
          window.location.replace(LOGIN_URL);
        }, 1800);

      } catch (error) {

        console.error("Registration error:", error);

        showMessage(
          "registerMessage",
          getErrorMessage(error)
        );

      } finally {

        if (submitButton) submitButton.disabled = false;

      }

    });

  }

  // ==========================================
  // LOGIN
  // ==========================================

  if (loginForm) {

    loginForm.addEventListener("submit", async event => {

      event.preventDefault();

      const form = event.currentTarget;

      const email =
        form.elements.namedItem("email")?.value.trim();

      const password =
        form.elements.namedItem("password")?.value;

      if (!email || !password) {

        showMessage(
          "loginMessage",
          "Please enter your email and password."
        );

        return;
      }

      const submitButton =
        form.querySelector('[type="submit"]');

      if (submitButton) submitButton.disabled = true;

      try {

        await loginUser(email, password);

        showMessage(
          "loginMessage",
          "Login successful! Redirecting...",
          "success"
        );

        setTimeout(() => {
          window.location.replace("/");
        }, 800);

      } catch (error) {

        console.error("Login error:", error);

        showMessage(
          "loginMessage",
          getErrorMessage(error)
        );

      } finally {

        if (submitButton) submitButton.disabled = false;

      }

    });

  }

  // ==========================================
  // GOOGLE LOGIN / REGISTRATION
  // ==========================================

  const googleButtons = document.querySelectorAll(
    "#googleLoginBtn, #googleRegisterBtn"
  );

  googleButtons.forEach(button => {

    button.addEventListener("click", async () => {

      button.disabled = true;

      try {

        await googleSignIn();

        if (isRegisterPage) {

          await signOut(auth);

          showMessage(
            "registerMessage",
            "Google registration successful! Please login.",
            "success"
          );

          setTimeout(() => {
            window.location.replace(LOGIN_URL);
          }, 1500);

        } else {

          window.location.replace("/");

        }

      } catch (error) {

        console.error("Google sign-in error:", error);

        showMessage(
          isRegisterPage
            ? "registerMessage"
            : "loginMessage",
          getErrorMessage(error)
        );

      } finally {

        button.disabled = false;

      }

    });

  });

  // ==========================================
  // FORGOT PASSWORD
  // ==========================================

  const forgotPassword =
    document.getElementById("forgotPassword");

  if (forgotPassword) {

    forgotPassword.addEventListener("click", async event => {

      event.preventDefault();

      const email =
        loginForm?.elements.namedItem("email")?.value.trim();

      if (!email) {

        showMessage(
          "loginMessage",
          "Please enter your email address first."
        );

        return;
      }

      try {

        await sendPasswordResetEmail(auth, email);

        showMessage(
          "loginMessage",
          "Password reset email sent. Check your inbox.",
          "success"
        );

      } catch (error) {

        console.error("Password reset error:", error);

        showMessage(
          "loginMessage",
          getErrorMessage(error)
        );

      }

    });

  }

}

// ============================================
// INITIALIZE AUTHENTICATION
// ============================================

setupAuthPage();
