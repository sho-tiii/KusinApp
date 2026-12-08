import {
  updatePassword,
  updateProfile,
  EmailAuthProvider,
  reauthenticateWithCredential,
  signOut,
} from "firebase/auth";
import { ref, get, update, serverTimestamp } from "firebase/database";
import { auth, db } from "../config/firebase";
import { loginUser } from "./authService";

export async function loginAdmin(email, password, remember = true) {
  const user = await loginUser(email, password, remember);

  const userRef = ref(db, `users/${user.uid}`);
  const snapshot = await get(userRef);

  if (!snapshot.exists()) {
    await signOut(auth);
    throw new Error("No administrative account record found in database.");
  }

  const profile = snapshot.val();
  const role = profile.role || "user";

  if (role !== "admin" && role !== "super_admin") {
    await signOut(auth);
    throw new Error(
      "Access Restricted: This portal is reserved for authorized Admin and Super Admin accounts only."
    );
  }

  return { user, profile };
}

export async function updateAdminProfile(uid, { displayName }) {
  if (!uid) throw new Error("Administrator UID is required.");
  const trimmedName = typeof displayName === "string" ? displayName.trim() : "";
  if (!trimmedName || trimmedName.length < 2) {
    throw new Error("Display name must be at least 2 characters.");
  }

  if (auth.currentUser) {
    await updateProfile(auth.currentUser, { displayName: trimmedName });
  }

  const userRef = ref(db, `users/${uid}`);
  await update(userRef, {
    displayName: trimmedName,
    updatedAt: serverTimestamp(),
  });
}

export async function changeAdminPassword(currentPassword, newPassword) {
  const user = auth.currentUser;
  if (!user || !user.email) {
    throw new Error("No active administrator session found.");
  }

  if (!newPassword || newPassword.length < 8) {
    throw new Error("New password must be at least 8 characters long.");
  }

  try {
    const credential = EmailAuthProvider.credential(user.email, currentPassword);
    await reauthenticateWithCredential(user, credential);

    await updatePassword(user, newPassword);

    const userRef = ref(db, `users/${user.uid}`);
    await update(userRef, {
      passwordUpdatedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    if (error.code === "auth/wrong-password" || error.code === "auth/invalid-credential") {
      throw new Error("The current password you entered is incorrect.", { cause: error });
    }
    if (error.code === "auth/weak-password") {
      throw new Error("The new password is too weak. Please use a stronger password.", {
        cause: error,
      });
    }
    throw new Error(error.message || "Failed to update password. Please try again.", {
      cause: error,
    });
  }
}
