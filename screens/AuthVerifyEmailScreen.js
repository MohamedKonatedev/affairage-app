import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from "react-native";

import ScreenShell from "../components/ScreenShell";
import AuthOrangeHeader from "../components/header/AuthOrangeHeader";
import { Typography } from "../constants/theme";
import { authService } from "../services/auth/auth-service";
import { useThemeMode } from "../context/ThemeContext";

export default function AuthVerifyEmailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const { colors } = useThemeMode();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [state, setState] = useState("loading");

  useEffect(() => {
    let cancelled = false;
    const uid = typeof params.uid === "string" ? params.uid : "";
    const token = typeof params.token === "string" ? params.token : "";

    const run = async () => {
      if (!uid || !token) {
        if (!cancelled) setState("error");
        return;
      }
      try {
        await authService.verifyEmail(uid, token);
        if (!cancelled) setState("success");
      } catch {
        if (!cancelled) setState("error");
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [params.token, params.uid]);

  return (
    <ScreenShell hideHeader>
      <AuthOrangeHeader title="Validation email" onBack={() => router.replace("/auth/login")} />
      <View style={styles.root}>
        {state === "loading" ? (
          <>
            <ActivityIndicator size="large" color={colors.brandOrange} />
            <Text style={styles.text}>Validation en cours...</Text>
          </>
        ) : null}
        {state === "success" ? (
          <>
            <Text style={styles.title}>Email validé</Text>
            <Text style={styles.text}>Votre compte est activé. Vous pouvez vous connecter.</Text>
            <TouchableOpacity style={styles.button} onPress={() => router.replace("/auth/login")}>
              <Text style={styles.buttonText}>Aller à la connexion</Text>
            </TouchableOpacity>
          </>
        ) : null}
        {state === "error" ? (
          <>
            <Text style={styles.title}>Lien invalide</Text>
            <Text style={styles.text}>
              Le lien de validation est invalide ou expiré. Demandez un nouvel email.
            </Text>
            <TouchableOpacity style={styles.button} onPress={() => router.replace("/auth/login")}>
              <Text style={styles.buttonText}>Retour à la connexion</Text>
            </TouchableOpacity>
          </>
        ) : null}
      </View>
    </ScreenShell>
  );
}

function createStyles(colors) {
  return StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: colors.background,
      paddingHorizontal: 24,
      justifyContent: "center",
      alignItems: "center",
      gap: 14,
    },
    title: {
      fontFamily: Typography.titleMain,
      fontSize: 22,
      color: colors.primary,
      textAlign: "center",
    },
    text: {
      fontFamily: Typography.textExcerpt,
      fontSize: 15,
      color: colors.secondary,
      textAlign: "center",
    },
    button: {
      marginTop: 8,
      backgroundColor: colors.brandOrange,
      borderRadius: 12,
      paddingHorizontal: 18,
      paddingVertical: 12,
    },
    buttonText: {
      color: "#fff",
      fontFamily: Typography.titleMain,
      fontSize: 15,
    },
  });
}
