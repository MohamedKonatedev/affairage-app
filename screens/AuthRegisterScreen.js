import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
} from "react-native";
import AuthOrangeHeader from "../components/header/AuthOrangeHeader";
import ScreenShell from "../components/ScreenShell";
import { Typography } from "../constants/theme";
import { useAuth } from "../context/AuthContext";
import { useLocale } from "../context/LocaleContext";
import { useThemeMode } from "../context/ThemeContext";

export default function AuthRegisterScreen() {
  const router = useRouter();
  const { from } = useLocalSearchParams();
  const { register, resendVerification } = useAuth();
  const { t } = useLocale();
  const { colors } = useThemeMode();
  const styles = useMemo(() => createAuthFormStyles(colors), [colors]);
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  const errMsg = (code) => {
    switch (code) {
      case "missing":
        return t("authErrorMissing");
      case "exists":
        return t("authErrorExists");
      case "shortPassword":
        return t("authErrorShort");
      case "register_not_available":
        return t("authRegisterUnavailable");
      case "verification_required":
        return "Inscription réussie. Vérifiez votre email avant de vous connecter.";
      default:
        return t("authErrorGeneric");
    }
  };

  const onSubmit = async () => {
    setError("");
    setInfo("");
    setBusy(true);
    try {
      const r = await register(email, password, displayName);
      if (r.ok) {
        setInfo("Inscription réussie. Vérifiez votre email pour activer le compte.");
      } else if (r.error === "verification_required") {
        setInfo(errMsg(r.error));
      } else {
        setError(errMsg(r.error));
      }
    } finally {
      setBusy(false);
    }
  };

  const onResendVerification = async () => {
    setError("");
    const r = await resendVerification(email);
    if (r.ok) setInfo("Email de confirmation renvoyé.");
    else setError(t("authErrorGeneric"));
  };

  return (
    <ScreenShell hideHeader>
      <AuthOrangeHeader
        title={t("authRegisterTitle")}
        onBack={() =>
          from === "welcome-account"
            ? router.replace("/welcome?slide=account")
            : router.back()
        }
      />
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <Text style={styles.label}>{t("authName")}</Text>
        <TextInput
          style={styles.input}
          value={displayName}
          onChangeText={setDisplayName}
          autoComplete="name"
          placeholderTextColor={colors.secondary}
          selectionColor={colors.brandOrange}
        />

        <Text style={styles.label}>{t("authEmail")}</Text>
        <TextInput
          style={styles.input}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="email"
          placeholderTextColor={colors.secondary}
          selectionColor={colors.brandOrange}
        />

        <Text style={styles.label}>{t("authPassword")}</Text>
        <TextInput
          style={styles.input}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="new-password"
          placeholderTextColor={colors.secondary}
          selectionColor={colors.brandOrange}
        />

        {error ? <Text style={styles.error}>{error}</Text> : null}
        {info ? <Text style={styles.info}>{info}</Text> : null}

        <TouchableOpacity
          style={[styles.primaryBtn, busy && styles.primaryBtnDisabled]}
          onPress={onSubmit}
          disabled={busy}
        >
          {busy ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.primaryBtnText}>{t("authSubmitRegister")}</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.linkRow}
          onPress={() => router.replace("/auth/login")}
        >
          <Text style={styles.linkMuted}>{t("authHasAccount")} </Text>
          <Text style={styles.linkBold}>{t("authLoginLink")}</Text>
        </TouchableOpacity>
        {!!info ? (
          <TouchableOpacity style={styles.linkRow} onPress={onResendVerification}>
            <Text style={styles.linkBold}>Renvoyer l'email de confirmation</Text>
          </TouchableOpacity>
        ) : null}
      </KeyboardAvoidingView>
    </ScreenShell>
  );
}

function createAuthFormStyles(colors) {
  return StyleSheet.create({
  root: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 16,
    backgroundColor: colors.background,
  },
  label: {
    fontFamily: Typography.textExcerpt,
    fontSize: 14,
    color: colors.secondary,
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    marginBottom: 16,
    backgroundColor: colors.card,
    color: colors.primary,
  },
  error: {
    color: "#c00",
    marginBottom: 12,
    fontFamily: Typography.textExcerpt,
  },
  info: {
    color: colors.brandGreen,
    marginBottom: 12,
    fontFamily: Typography.textExcerpt,
  },
  primaryBtn: {
    backgroundColor: colors.brandOrange,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 8,
  },
  primaryBtnDisabled: { opacity: 0.7 },
  primaryBtnText: {
    fontFamily: Typography.titleMain,
    fontSize: 16,
    color: "#fff",
  },
  linkRow: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 24,
    flexWrap: "wrap",
  },
  linkMuted: {
    fontFamily: Typography.textExcerpt,
    color: colors.secondary,
  },
  linkBold: {
    fontFamily: Typography.titleMain,
    color: colors.brandOrange,
  },
  });
}
