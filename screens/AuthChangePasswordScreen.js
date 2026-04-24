import { useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";

import ScreenShell from "../components/ScreenShell";
import AuthOrangeHeader from "../components/header/AuthOrangeHeader";
import { Typography } from "../constants/theme";
import { useAuth } from "../context/AuthContext";
import { useThemeMode } from "../context/ThemeContext";
import { changeServerPassword } from "../services/domain/user-data";

export default function AuthChangePasswordScreen() {
  const router = useRouter();
  const { accessToken } = useAuth();
  const { colors } = useThemeMode();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const onSubmit = async () => {
    if (!accessToken) return;
    setSaving(true);
    setMessage("");
    try {
      const ok = await changeServerPassword(accessToken, {
        current_password: currentPassword,
        new_password: newPassword,
      });
      if (ok) {
        setCurrentPassword("");
        setNewPassword("");
        setMessage("Mot de passe modifie.");
      } else {
        setMessage("");
      }
    } catch {
      setMessage("Impossible de changer le mot de passe.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenShell hideHeader>
      <AuthOrangeHeader title="Changer mot de passe" onBack={() => router.back()} />
      <View style={styles.root}>
        <TextInput
          value={currentPassword}
          onChangeText={setCurrentPassword}
          style={styles.input}
          placeholder="Mot de passe actuel"
          secureTextEntry
        />
        <TextInput
          value={newPassword}
          onChangeText={setNewPassword}
          style={styles.input}
          placeholder="Nouveau mot de passe"
          secureTextEntry
        />
        <TouchableOpacity style={styles.btn} onPress={onSubmit} disabled={saving}>
          <Text style={styles.btnText}>{saving ? "Mise a jour..." : "Mettre a jour"}</Text>
        </TouchableOpacity>
        {message ? <Text style={styles.msg}>{message}</Text> : null}
      </View>
    </ScreenShell>
  );
}

function createStyles(colors) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.background, padding: 16 },
    input: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 10,
      backgroundColor: colors.card,
      color: colors.primary,
      marginBottom: 10,
    },
    btn: {
      marginTop: 8,
      paddingVertical: 12,
      borderRadius: 10,
      alignItems: "center",
      backgroundColor: colors.brandOrange,
    },
    btnText: { color: "#fff", fontFamily: Typography.titleMain, fontSize: 16 },
    msg: { marginTop: 10, color: colors.secondary, fontFamily: Typography.textExcerpt },
  });
}

