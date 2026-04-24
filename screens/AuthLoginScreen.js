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

export default function AuthLoginScreen() {
  const router = useRouter();
  const { from } = useLocalSearchParams();
  const { login, forgotPassword, resendVerification } = useAuth();
  const { t } = useLocale();
  const { colors } = useThemeMode();
  const styles = useMemo(() => createAuthFormStyles(colors), [colors]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [busyForgot, setBusyForgot] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  const errMsg = (code) => {
    switch (code) {
      case "missing":
        return t("authErrorMissing");
      case "invalid":
        return t("authErrorInvalid");
      case "email_not_verified":
        return "Email non validé. Vérifie ta boîte mail puis réessaie.";
      default:
        return t("authErrorGeneric");
    }
  };

  const onSubmit = async () => {
    setError("");
    setInfo("");
    setBusy(true);
    try {
      const r = await login(email, password);
      if (r.ok) router.replace("/(tabs)");
      else setError(errMsg(r.error));
    } finally {
      setBusy(false);
    }
  };

  const onForgotPassword = async () => {
    setError("");
    setInfo("");
    setBusyForgot(true);
    try {
      const r = await forgotPassword(email);
      if (r.ok) {
        setInfo(t("authForgotPasswordSent"));
      } else if (r.error === "forgot_not_available") {
        setError(t("authForgotPasswordUnavailable"));
      } else if (r.error === "missing") {
        setError(t("authErrorMissing"));
      } else {
        setError(t("authErrorGeneric"));
      }
    } finally {
      setBusyForgot(false);
    }
  };

  const onResendVerification = async () => {
    setError("");
    setInfo("");
    const r = await resendVerification(email);
    if (r.ok) setInfo("Email de validation renvoyé.");
    else setError(t("authErrorGeneric"));
  };

  return (
    <ScreenShell hideHeader>
      <AuthOrangeHeader
        title={t("authLoginTitle")}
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
        <Text style={styles.label}>{t("authEmail")}</Text>
        <TextInput
          style={styles.input}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="email"
          placeholder="email@exemple.com"
          placeholderTextColor={colors.secondary}
          selectionColor={colors.brandOrange}
        />

        <Text style={styles.label}>{t("authPassword")}</Text>
        <TextInput
          style={styles.input}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="password"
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
            <Text style={styles.primaryBtnText}>{t("authSubmitLogin")}</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.forgotLink}
          onPress={onForgotPassword}
          disabled={busyForgot}
        >
          {busyForgot ? (
            <ActivityIndicator size="small" color={colors.brandOrange} />
          ) : (
            <Text style={styles.linkBold}>{t("authForgotPassword")}</Text>
          )}
        </TouchableOpacity>

        {error.includes("Email non valide") ? (
          <TouchableOpacity style={styles.forgotLink} onPress={onResendVerification}>
            <Text style={styles.linkBold}>Renvoyer l'email de validation</Text>
          </TouchableOpacity>
        ) : null}

        <TouchableOpacity
          style={styles.linkRow}
          onPress={() => router.replace("/auth/register")}
        >
          <Text style={styles.linkMuted}>{t("authNoAccount")} </Text>
          <Text style={styles.linkBold}>{t("authCreateLink")}</Text>
        </TouchableOpacity>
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
  forgotLink: {
    alignItems: "center",
    marginTop: 12,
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
