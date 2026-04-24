import { useFocusEffect, useRouter } from "expo-router";
import { usePushPreferences } from "../context/PushPreferencesContext";
import * as Haptics from "expo-haptics";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";

import AccountItem from "../components/account/AccountItem";
import AccountProfileHeader from "../components/account/AccountProfileHeader";
import AccountSection from "../components/account/AccountSection";
import ScreenShell from "../components/ScreenShell";
import AuthOrangeHeader from "../components/header/AuthOrangeHeader";
import { Typography } from "../constants/theme";
import { useAuth } from "../context/AuthContext";
import { useThemeMode } from "../context/ThemeContext";
import {
  loadAccountProfileCache,
  peekAccountProfileCache,
  saveAccountProfileCache,
} from "../lib/account-profile-cache";
import { getServerProfile } from "../services/domain/user-data";
import {
  getLocalAvatarForUser,
  setLocalAvatarForUser,
} from "../services/domain/local-user-cache";

export default function AuthAccountScreen() {
  const router = useRouter();
  const { user, accessToken, logout, logoutAll } = useAuth();
  const { refresh: refreshPushPrefs } = usePushPreferences();
  const { colors } = useThemeMode();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [error, setError] = useState("");
  const [profileName, setProfileName] = useState(() => {
    if (!user?.id) return user?.displayName ?? "";
    const p = peekAccountProfileCache();
    if (p && p.userId === String(user.id) && p.displayName) return p.displayName;
    return user?.displayName ?? "";
  });
  const [profileEmail, setProfileEmail] = useState(() => {
    if (!user?.id) return user?.email ?? "";
    const p = peekAccountProfileCache();
    if (p && p.userId === String(user.id) && p.email) return p.email;
    return user?.email ?? "";
  });
  const [profileAvatar, setProfileAvatar] = useState(() => {
    if (!user?.id) return "";
    const p = peekAccountProfileCache();
    if (p && p.userId === String(user.id) && p.avatarUrl) return p.avatarUrl;
    return "";
  });
  const [logoutLoading, setLogoutLoading] = useState(false);
  const [logoutAllLoading, setLogoutAllLoading] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);

  useEffect(() => {
    setProfileName(user?.displayName ?? "");
    setProfileEmail(user?.email ?? "");
    if (user?.id) {
      void (async () => {
        const hit = await loadAccountProfileCache();
        if (hit && hit.userId === String(user.id)) {
          if (hit.displayName) setProfileName(hit.displayName);
          if (hit.email) setProfileEmail(hit.email);
          if (hit.avatarUrl) setProfileAvatar(hit.avatarUrl);
        }
        const uri = await getLocalAvatarForUser(String(user.id));
        if (uri) setProfileAvatar((prev) => prev || uri);
      })();
    } else {
      setProfileAvatar("");
    }
  }, [user?.id, accessToken]);

  const loadAccountData = useCallback(async () => {
    if (!user || !accessToken) return;
    try {
      const localAvatar = await getLocalAvatarForUser(String(user.id));
      if (localAvatar) setProfileAvatar((prev) => prev || localAvatar);
      const profile = await getServerProfile(accessToken);
      if (!profile) {
        return;
      }
      const name = profile.display_name || user.displayName || "";
      const email = profile.email || user.email || "";
      const nextAvatar = profile.avatar_url || localAvatar || "";
      setProfileName(name);
      setProfileEmail(email);
      setProfileAvatar(nextAvatar);
      if (nextAvatar) {
        await setLocalAvatarForUser(String(user.id), nextAvatar);
      }
      void saveAccountProfileCache({
        userId: String(user.id),
        displayName: name,
        email,
        avatarUrl: nextAvatar || "",
      });
    } catch {
      const localAvatar = await getLocalAvatarForUser(String(user.id));
      setProfileAvatar((prev) => prev || localAvatar || "");
      setError("Impossible de synchroniser le profil.");
    }
  }, [user?.id, accessToken, user?.displayName, user?.email]);

  useEffect(() => {
    void loadAccountData();
  }, [loadAccountData]);

  useFocusEffect(
    useCallback(() => {
      void loadAccountData();
      if (user && accessToken) {
        void refreshPushPrefs();
      }
    }, [loadAccountData, refreshPushPrefs, user, accessToken])
  );

  const onLogout = async () => {
    Alert.alert("Déconnexion", "Voulez-vous vraiment vous déconnecter ?", [
      { text: "Annuler", style: "cancel" },
      {
        text: "Se déconnecter",
        style: "destructive",
        onPress: async () => {
          setError("");
          setLogoutLoading(true);
          try {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            setIsLeaving(true);
            await logout();
            setIsLeaving(false);
          } catch {
            setError("Erreur lors de la déconnexion.");
            setIsLeaving(false);
          } finally {
            setLogoutLoading(false);
          }
        },
      },
    ]);
  };

  const onLogoutAll = async () => {
    Alert.alert(
      "Déconnexion globale",
      "Voulez-vous vous déconnecter de tous les appareils ?",
      [
        { text: "Annuler", style: "cancel" },
        {
          text: "Tout déconnecter",
          style: "destructive",
          onPress: async () => {
            setError("");
            setLogoutAllLoading(true);
            try {
              await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              setIsLeaving(true);
              await logoutAll();
              setIsLeaving(false);
            } catch {
              setError("Erreur lors de la déconnexion globale.");
              setIsLeaving(false);
            } finally {
              setLogoutAllLoading(false);
            }
          },
        },
      ]
    );
  };

  const navigate = (route) => {
    void Haptics.selectionAsync();
    router.push(route);
  };

  return (
    <ScreenShell hideHeader>
      <AuthOrangeHeader title="Compte" onBack={() => router.back()} />
      {isLeaving ? (
        <View style={styles.leavingOverlay}>
          <ActivityIndicator size="large" color={colors.brandOrange} />
        </View>
      ) : null}
      <ScrollView style={styles.root} contentContainerStyle={styles.content}>
        {!user ? (
          <View style={styles.guestHero}>
            <Text style={styles.guestTitle}>Crée ton compte pour personnaliser ton expérience</Text>
            <Text style={styles.guestSubtitle}>
              Une expérience média sur mesure pour suivre l’actualité qui te correspond.
            </Text>
            <View style={styles.benefitsBox}>
              <Text style={styles.benefit}>• sauvegarder des articles</Text>
              <Text style={styles.benefit}>• recevoir des alertes</Text>
              <Text style={styles.benefit}>• recevoir la newsletter</Text>
            </View>
            <TouchableOpacity style={styles.primaryBtn} onPress={() => navigate("/auth/login")}>
              <Text style={styles.primaryBtnText}>Se connecter</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.outlineBtn} onPress={() => navigate("/auth/register")}>
              <Text style={styles.outlineBtnText}>Créer un compte</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View>
            <AccountProfileHeader
              displayName={profileName}
              email={profileEmail}
              avatarUrl={profileAvatar}
              loading={false}
              colors={colors}
            />

            <AccountSection title="Mon activité" colors={colors}>
              <AccountItem
                label="Mes favoris"
                icon="bookmark-outline"
                onPress={() => navigate("/favorites")}
                colors={colors}
              />
              <AccountItem
                label="Historique"
                icon="time-outline"
                onPress={() => navigate("/auth/history")}
                colors={colors}
              />
            </AccountSection>

            <AccountSection title="Préférences" colors={colors}>
              <AccountItem
                label="Notifications"
                icon="notifications-outline"
                onPress={() => navigate("/auth/notifications")}
                colors={colors}
              />
              <AccountItem
                label="Newsletter"
                icon="mail-outline"
                onPress={() => navigate("/auth/newsletter")}
                colors={colors}
              />
            </AccountSection>

            <AccountSection title="Compte" colors={colors}>
              <AccountItem
                label="Modifier le profil"
                icon="person-circle-outline"
                onPress={() => navigate("/auth/profile")}
                colors={colors}
              />
              <AccountItem
                label="Changer mot de passe"
                icon="key-outline"
                onPress={() => navigate("/auth/change-password")}
                colors={colors}
              />
              <AccountItem
                label="Appareils connectés"
                subtitle="Sessions actives multi-appareils"
                icon="phone-portrait-outline"
                onPress={() => navigate("/auth/sessions")}
                colors={colors}
              />
            </AccountSection>

            <AccountSection title="Sécurité" colors={colors}>
              <AccountItem
                label="Se déconnecter"
                icon="log-out-outline"
                onPress={onLogout}
                loading={logoutLoading}
                destructive
                colors={colors}
              />
              <AccountItem
                label="Se déconnecter de tous les appareils"
                icon="shield-outline"
                onPress={onLogoutAll}
                loading={logoutAllLoading}
                destructive
                colors={colors}
              />
              <AccountItem
                label="Supprimer mon compte"
                icon="trash-outline"
                onPress={() => navigate("/auth/delete-account")}
                destructive
                colors={colors}
              />
            </AccountSection>
            {error ? <Text style={styles.error}>{error}</Text> : null}
          </View>
        )}
      </ScrollView>
    </ScreenShell>
  );
}

function createStyles(colors) {
  return StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: colors.background,
    },
    content: {
      paddingHorizontal: 18,
      paddingTop: 16,
      paddingBottom: 40,
    },
    guestHero: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 20,
      backgroundColor: colors.card,
      padding: 20,
      shadowColor: "#000",
      shadowOpacity: 0.07,
      shadowRadius: 14,
      shadowOffset: { width: 0, height: 6 },
      elevation: 4,
    },
    guestTitle: {
      fontFamily: Typography.titleMain,
      fontSize: 24,
      color: colors.primary,
      marginBottom: 10,
      lineHeight: 30,
    },
    guestSubtitle: {
      fontFamily: Typography.textExcerpt,
      fontSize: 15,
      color: colors.secondary,
      marginBottom: 16,
      lineHeight: 22,
    },
    benefitsBox: {
      marginBottom: 20,
      padding: 14,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      backgroundColor: "rgba(255,255,255,0.02)",
    },
    benefit: {
      fontFamily: Typography.textExcerpt,
      color: colors.primary,
      marginBottom: 6,
      fontSize: 15,
    },
    primaryBtn: {
      backgroundColor: colors.brandOrange,
      paddingVertical: 15,
      borderRadius: 14,
      alignItems: "center",
      marginBottom: 12,
    },
    primaryBtnText: {
      color: "#fff",
      fontFamily: Typography.titleMain,
      fontSize: 16,
    },
    outlineBtn: {
      borderWidth: 1,
      borderColor: colors.border,
      paddingVertical: 15,
      borderRadius: 14,
      alignItems: "center",
      backgroundColor: colors.card,
    },
    outlineBtnText: {
      fontFamily: Typography.titleMain,
      fontSize: 16,
      color: colors.primary,
    },
    error: {
      marginTop: 10,
      color: "#b71c1c",
      fontFamily: Typography.textExcerpt,
      lineHeight: 20,
    },
    leavingOverlay: {
      ...StyleSheet.absoluteFillObject,
      zIndex: 20,
      backgroundColor: colors.background,
      alignItems: "center",
      justifyContent: "center",
    },
  });
}
