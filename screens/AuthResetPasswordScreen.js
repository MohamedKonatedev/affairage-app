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

import ScreenShell from "../components/ScreenShell";
import AuthOrangeHeader from "../components/header/AuthOrangeHeader";
import { Typography } from "../constants/theme";
import { authService } from "../services/auth/auth-service";
import { useThemeMode } from "../context/ThemeContext";

export default function AuthResetPasswordScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { colors } = useThemeMode();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const onSubmit = async () => {
    const login = typeof params.login === "string" ? params.login : "";
    const key = typeof params.key === "string" ? params.key : "";
    if (!login || !key) {
      setError("Lien invalide ou incomplet.");
      return;
    }
    if (password !== passwordConfirm) {
      setError("Les mots de passe ne correspondent pas.");
      return;
    }
    setError("");
    setBusy(true);
    try {
      await authService.resetPassword(login, key, password);
      setSuccess(true);
    } catch (e) {
      const code = e instanceof Error ? e.message : "";
      if (code === "shortPassword") setError("Le mot de passe doit contenir au moins 6 caractères.");
      else if (code === "invalid_or_expired_token") setError("Lien expiré ou invalide.");
      else if (code === "missing") setError("Veuillez saisir un nouveau mot de passe.");
      else setError("Impossible de réinitialiser le mot de passe.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScreenShell hideHeader>
      <AuthOrangeHeader
        title="Nouveau mot de passe"
        onBack={() => router.replace("/auth/login")}
      />
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {success ? (
          <>
            <Text style={styles.title}>Mot de passe modifié</Text>
            <Text style={styles.text}>Vous pouvez maintenant vous connecter.</Text>
            <TouchableOpacity style={styles.button} onPress={() => router.replace("/auth/login")}>
              <Text style={styles.buttonText}>Aller à la connexion</Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            <Text style={styles.label}>Nouveau mot de passe</Text>
            <TextInput
              style={styles.input}
              secureTextEntry
              value={password}
              onChangeText={setPassword}
              placeholder="Au moins 6 caractères"
              placeholderTextColor={colors.secondary}
              selectionColor={colors.brandOrange}
            />
            <Text style={styles.label}>Confirmer le nouveau mot de passe</Text>
            <TextInput
              style={styles.input}
              secureTextEntry
              value={passwordConfirm}
              onChangeText={setPasswordConfirm}
              placeholder="Répéter le mot de passe"
              placeholderTextColor={colors.secondary}
              selectionColor={colors.brandOrange}
            />
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <TouchableOpacity style={styles.button} onPress={onSubmit} disabled={busy}>
              {busy ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.buttonText}>Valider</Text>
              )}
            </TouchableOpacity>
          </>
        )}
      </KeyboardAvoidingView>
    </ScreenShell>
  );
}

function createStyles(colors) {
  return StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: colors.background,
      paddingHorizontal: 24,
      paddingTop: 20,
    },
    title: {
      fontFamily: Typography.titleMain,
      fontSize: 22,
      color: colors.primary,
      marginBottom: 8,
    },
    text: {
      fontFamily: Typography.textExcerpt,
      color: colors.secondary,
      marginBottom: 16,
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
      backgroundColor: colors.card,
      color: colors.primary,
      borderRadius: 10,
      paddingHorizontal: 14,
      paddingVertical: 12,
      marginBottom: 12,
    },
    error: {
      color: "#c00",
      fontFamily: Typography.textExcerpt,
      marginBottom: 12,
    },
    button: {
      backgroundColor: colors.brandOrange,
      borderRadius: 12,
      paddingVertical: 14,
      alignItems: "center",
      marginTop: 6,
    },
    buttonText: {
      color: "#fff",
      fontFamily: Typography.titleMain,
      fontSize: 15,
    },
  });
}
