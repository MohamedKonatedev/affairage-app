import { useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, FlatList, StyleSheet, Text, TouchableOpacity, View } from "react-native";

import ScreenShell from "../components/ScreenShell";
import AuthOrangeHeader from "../components/header/AuthOrangeHeader";
import { Typography } from "../constants/theme";
import { useAuth } from "../context/AuthContext";
import { useThemeMode } from "../context/ThemeContext";
import { getServerSessions, revokeServerSession } from "../services/domain/user-data";

export default function AuthSessionsScreen() {
  const router = useRouter();
  const { accessToken, user } = useAuth();
  const { colors, isDark } = useThemeMode();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const [loading, setLoading] = useState(true);
  const [sessions, setSessions] = useState([]);

  const load = async () => {
    if (!user || !accessToken) {
      setSessions([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const rows = await getServerSessions(accessToken);
      if (rows == null) {
        setSessions([]);
        return;
      }
      setSessions(Array.isArray(rows) ? rows : []);
    } catch {
      setSessions([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [accessToken, user?.id]);

  const onRevoke = async (id) => {
    if (!user || !accessToken) return;
    await revokeServerSession(accessToken, id).catch(() => undefined);
    await load();
  };

  return (
    <ScreenShell hideHeader>
      <AuthOrangeHeader title="Appareils connectés" onBack={() => router.back()} />
      <View style={styles.root}>
        <FlatList
          data={loading ? [] : sessions}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={!loading && sessions.length === 0 ? styles.emptyContainer : undefined}
          ListEmptyComponent={
            loading ? (
              <View style={styles.emptyWrap}>
                <ActivityIndicator color={colors.brandOrange} />
                <Text style={styles.emptyHint}>Chargement…</Text>
              </View>
            ) : (
              <Text style={styles.empty}>Aucune session active.</Text>
            )
          }
          renderItem={({ item }) => (
            <View style={styles.card}>
              <Text style={styles.title}>
                {item.device_name || item.device_type || "Appareil inconnu"}
                {item.is_current ? " (cet appareil)" : ""}
              </Text>
              <Text style={styles.meta}>Dernière activité: {item.last_used_at || "-"}</Text>
              {!item.is_current ? (
                <TouchableOpacity style={styles.btn} onPress={() => onRevoke(item.id)}>
                  <Text style={styles.btnText}>Déconnecter</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          )}
        />
      </View>
    </ScreenShell>
  );
}

function createStyles(colors, isDark) {
  const dangerBorder = isDark ? "#ff8a80" : "#b71c1c";
  const dangerText = isDark ? "#ff8a80" : "#b71c1c";
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.background, padding: 16 },
    emptyContainer: { flexGrow: 1, justifyContent: "center" },
    emptyWrap: { alignItems: "center", paddingVertical: 32 },
    emptyHint: {
      marginTop: 10,
      color: colors.secondary,
      fontFamily: Typography.textExcerpt,
      textAlign: "center",
    },
    empty: { color: colors.secondary, fontFamily: Typography.textExcerpt, textAlign: "center" },
    card: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      backgroundColor: colors.card,
      padding: 12,
      marginBottom: 10,
    },
    title: { color: colors.primary, fontFamily: Typography.titleMain, fontSize: 15 },
    meta: { color: colors.secondary, fontFamily: Typography.textExcerpt, fontSize: 12, marginTop: 4 },
    btn: {
      marginTop: 8,
      alignSelf: "flex-start",
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: dangerBorder,
    },
    btnText: { color: dangerText, fontFamily: Typography.textExcerpt },
  });
}

