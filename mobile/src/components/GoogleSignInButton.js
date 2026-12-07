import React, { useState } from "react";
import {
  Modal,
  StyleSheet,
  Text,
  TextInput,
  View,
  KeyboardAvoidingView,
  Platform,
  Image,
  TouchableOpacity,
} from "react-native";
import { GoogleButton, PrimaryButton, ErrorBanner } from "./ui";
import { colors } from "../theme";
import { signInOrRegisterWithGoogleMobile } from "../services/authService";

const GOOGLE_G = require("../../assets/google-g.png");

export default function GoogleSignInButton({
  title = "Continue with Google",
  onSuccess,
  onError,
  beforePress,
}) {
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const openGoogleSheet = () => {
    if (typeof beforePress === "function" && !beforePress()) {
      return;
    }
    setErrorMsg("");
    setModalVisible(true);
  };

  const handleModalSubmit = async () => {
    if (!email.trim()) {
      setErrorMsg("Please enter your Google email address.");
      return;
    }
    if (!password || password.length < 8) {
      setErrorMsg("Please enter your password (at least 8 characters).");
      return;
    }
    setLoading(true);
    setErrorMsg("");
    try {
      const user = await signInOrRegisterWithGoogleMobile(
        email.trim(),
        password,
        displayName.trim()
      );
      setModalVisible(false);
      setPassword("");
      onSuccess && onSuccess(user);
    } catch (err) {
      setErrorMsg(err.message || "Failed to sign in with Google.");
      onError && onError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <GoogleButton
        title={title}
        loading={loading}
        onPress={openGoogleSheet}
      />

      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => !loading && setModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.backdrop}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={styles.sheet}>
            <View style={styles.googleHeader}>
              <Image
                source={GOOGLE_G}
                style={{ width: 36, height: 36, marginBottom: 10 }}
                resizeMode="contain"
              />
              <Text style={styles.sheetTitle}>Sign in with Google</Text>
              <Text style={styles.sheetSub}>
                Enter your Google email and password to sync in Expo Go
              </Text>
            </View>

            <ErrorBanner message={errorMsg} />

            <Text style={styles.label}>GOOGLE ACCOUNT EMAIL</Text>
            <TextInput
              style={styles.input}
              placeholder="you@gmail.com"
              placeholderTextColor={colors.inkSubtle}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              value={email}
              onChangeText={setEmail}
            />

            <Text style={styles.label}>DISPLAY NAME (NEW ACCOUNTS)</Text>
            <TextInput
              style={styles.input}
              placeholder="Juan Dela Cruz"
              placeholderTextColor={colors.inkSubtle}
              autoCapitalize="words"
              value={displayName}
              onChangeText={setDisplayName}
            />

            <Text style={styles.label}>PASSWORD</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter password (8+ chars)"
              placeholderTextColor={colors.inkSubtle}
              secureTextEntry
              value={password}
              onChangeText={setPassword}
            />

            <PrimaryButton
              title="Continue"
              onPress={handleModalSubmit}
              loading={loading}
              style={{ marginTop: 8 }}
            />

            <TouchableOpacity
              disabled={loading}
              onPress={() => setModalVisible(false)}
              style={{ alignSelf: "center", paddingVertical: 12, marginTop: 4 }}
            >
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(16, 24, 40, 0.48)",
    justifyContent: "center",
    paddingHorizontal: 22,
  },
  sheet: {
    backgroundColor: "#fff",
    borderRadius: 22,
    padding: 24,
  },
  googleHeader: {
    alignItems: "center",
    marginBottom: 16,
  },
  sheetTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: colors.ink,
  },
  sheetSub: {
    fontSize: 12.5,
    color: colors.inkMuted,
    marginTop: 4,
    textAlign: "center",
  },
  label: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.8,
    color: colors.inkMuted,
    marginBottom: 6,
  },
  input: {
    height: 48,
    borderRadius: 12,
    borderWidth: 1.2,
    borderColor: colors.border,
    backgroundColor: colors.field,
    paddingHorizontal: 14,
    fontSize: 15,
    color: colors.ink,
    marginBottom: 12,
  },
  cancelText: {
    color: colors.inkMuted,
    fontWeight: "600",
    fontSize: 14,
  },
});
