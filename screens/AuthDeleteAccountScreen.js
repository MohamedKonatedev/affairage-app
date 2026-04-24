import { useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
import { Alert, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";

import ScreenShell from "../components/ScreenShell";
import AuthOrangeHeader from "../components/header/AuthOrangeHeader";
import { Typography } from "../constants/theme";
import { useAuth } from "../context/AuthContext";
import { useThemeMode } from "../context/ThemeContext";
import { deleteServerAccount } from "../services/domain/user-data";

export default function AuthDeleteAccountScreen() {
  const router = useRouter();
  const { accessToken, logout } = useAuth();
  const { colors } = useThemeMode();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const doDelete = async () => {
    if (!accessToken) return;
    setBusy(true);
    setMessage("");
    try {
      const ok = await deleteServerAccount(accessToken, password);
      if (ok) {
        await logout();
        router.replace("/(tabs)");
      } else {
        setMessage("");
      }
    } catch {
      setMessage("Suppression impossible. Vérifiez votre mot de passe.");
    } finally {
      setBusy(false);
    }
  };

  const onConfirm = () => {
    Alert.alert(
      "Supprimer le compte",
      "Cette action est irréversible. Confirmer la suppression complète ?",
      [
        { text: "Annuler", style: "cancel" },
        { text: "Supprimer", style: "destructive", onPress: () => void doDelete() },
      ]
    );
  };

  return (
    <ScreenShell hideHeader>
      <AuthOrangeHeader title="Supprimer mon compte" onBack={() => router.back()} />
      <View style={styles.root}>
        <Text style={styles.warning}>
          Cette action supprime votre compte, sessions, appareils, favoris, préférences et historique.
        </Text>
        <TextInput
          value={password}
          onChangeText={setPassword}
          style={styles.input}
          placeholder="Mot de passe actuel"
          secureTextEntry
        />
        <TouchableOpacity style={styles.btn} onPress={onConfirm} disabled={busy}>
          <Text style={styles.btnText}>{busy ? "Suppression..." : "Supprimer définitivement"}</Text>
        </TouchableOpacity>
        {message ? <Text style={styles.msg}>{message}</Text> : null}
      </View>
    </ScreenShell>
  );
}

function createStyles(colors) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.background, padding: 16 },
    warning: { color: colors.secondary, fontFamily: Typography.textExcerpt, lineHeight: 20, marginBottom: 12 },
    input: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: colors.card, color: colors.primary },
    btn: { marginTop: 14, backgroundColor: "#b71c1c", borderRadius: 10, paddingVertical: 12, alignItems: "center" },
    btnText: { color: "#fff", fontFamily: Typography.titleMain, fontSize: 16 },
    msg: { marginTop: 10, color: "#b71c1c", fontFamily: Typography.textExcerpt },
  });
}

