import { useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import React, { useEffect, useMemo, useState } from "react";
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import ScreenShell from "../components/ScreenShell";
import AuthOrangeHeader from "../components/header/AuthOrangeHeader";
import { Typography } from "../constants/theme";
import { useAuth } from "../context/AuthContext";
import { useThemeMode } from "../context/ThemeContext";
import {
  getServerProfile,
  putServerProfile,
  uploadServerAvatar,
} from "../services/domain/user-data";
import {
  getLocalAvatarForUser,
  setLocalAvatarForUser,
} from "../services/domain/local-user-cache";

export default function AuthProfileEditorScreen() {
  const router = useRouter();
  const { accessToken, user } = useAuth();
  const { colors } = useThemeMode();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [saving, setSaving] = useState(false);
  const [displayName, setDisplayName] = useState(() => (user?.displayName ?? "").trim());
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [country, setCountry] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [message, setMessage] = useState("");
  const [avatarZoom, setAvatarZoom] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (!user || !accessToken) return;
      const localAvatar = await getLocalAvatarForUser(String(user?.id || ""));
      if (!cancelled && localAvatar) {
        setAvatarUrl(localAvatar);
      }
      try {
        const p = await getServerProfile(accessToken);
        if (!p || cancelled) {
          return;
        }
        if (!cancelled) {
          setDisplayName(p.display_name ?? "");
          setFirstName(p.first_name ?? "");
          setLastName(p.last_name ?? "");
          setPhone(p.phone ?? "");
          setCountry(p.country ?? "");
          if (p.avatar_url) {
            setAvatarUrl(p.avatar_url);
            if (user?.id) {
              await setLocalAvatarForUser(String(user.id), p.avatar_url);
            }
          } else {
            setAvatarUrl(localAvatar || "");
          }
        }
      } catch {
        /* garde les champs saisis */
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [accessToken, user?.id]);

  const onSave = async () => {
    if (!user || !accessToken) return;
    setSaving(true);
    setMessage("");
    try {
      const next = await putServerProfile(accessToken, {
        display_name: displayName.trim() || `${firstName.trim()} ${lastName.trim()}`.trim() || "Utilisateur",
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        phone: phone.trim(),
        country: country.trim(),
      });
      if (next) {
        setMessage("Profil mis à jour.");
      } else {
        setMessage("");
      }
    } catch {
      setMessage("Impossible de mettre à jour le profil.");
    } finally {
      setSaving(false);
    }
  };

  const onPickPhoto = async () => {
    if (!user || !accessToken) return;
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setMessage("Autorisation photo refusée.");
      return;
    }
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.7,
      allowsEditing: true,
      aspect: [1, 1],
      base64: true,
    });
    if (picked.canceled || !picked.assets?.[0]?.base64) return;
    setSaving(true);
    try {
      const asset = picked.assets[0];
      if (asset.uri && user?.id) {
        await setLocalAvatarForUser(String(user.id), asset.uri);
        setAvatarUrl(asset.uri);
      }
      const profile = await uploadServerAvatar(
        accessToken,
        asset.base64,
        asset.mimeType || "image/jpeg"
      );
      if (!profile) {
        setMessage("");
        return;
      }
      const serverAvatar = profile.avatar_url || asset.uri || "";
      setAvatarUrl(serverAvatar);
      if (user?.id && serverAvatar) {
        await setLocalAvatarForUser(String(user.id), serverAvatar);
      }
      setMessage("Photo de profil mise à jour.");
    } catch (e) {
      const code = e instanceof Error ? e.message : "";
      if (code.includes("413")) {
        setMessage("Image trop lourde. Choisissez une photo plus légère.");
      } else if (code.includes("400")) {
        setMessage("Format image non pris en charge.");
      } else {
        setMessage("Photo enregistrée localement. Réessayez plus tard pour la synchronisation serveur.");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenShell hideHeader>
      <AuthOrangeHeader title="Modifier le profil" onBack={() => router.back()} />
      <ScrollView style={styles.root} contentContainerStyle={styles.content}>
        <View style={styles.card}>
            <Text style={styles.label}>Photo de profil</Text>
            <View style={styles.avatarBlock}>
              <TouchableOpacity
                activeOpacity={0.9}
                disabled={!avatarUrl}
                onPress={() => {
                  if (avatarUrl) setAvatarZoom(true);
                }}
              >
                {avatarUrl ? (
                  <Image source={{ uri: avatarUrl }} style={styles.avatarPreview} />
                ) : (
                  <View style={[styles.avatarPreview, styles.avatarFallback]}>
                    <Text style={styles.avatarFallbackText}>Photo</Text>
                  </View>
                )}
              </TouchableOpacity>
              <TouchableOpacity style={styles.photoBtn} onPress={onPickPhoto} disabled={saving}>
                <Text style={styles.photoBtnText}>Choisir une photo</Text>
              </TouchableOpacity>
            </View>
            <Modal
              visible={avatarZoom}
              transparent
              animationType="fade"
              onRequestClose={() => setAvatarZoom(false)}
            >
              <Pressable style={styles.zoomBackdrop} onPress={() => setAvatarZoom(false)}>
                {avatarUrl ? (
                  <Image
                    source={{ uri: avatarUrl }}
                    style={styles.zoomImage}
                    resizeMode="contain"
                  />
                ) : null}
              </Pressable>
            </Modal>
            <Text style={styles.label}>Prénom</Text>
            <TextInput
              value={firstName}
              onChangeText={setFirstName}
              style={styles.input}
              placeholder="Prénom"
              placeholderTextColor={colors.secondary}
            />
            <Text style={styles.label}>Nom</Text>
            <TextInput
              value={lastName}
              onChangeText={setLastName}
              style={styles.input}
              placeholder="Nom"
              placeholderTextColor={colors.secondary}
            />
            <Text style={styles.label}>Téléphone</Text>
            <TextInput
              value={phone}
              onChangeText={setPhone}
              style={styles.input}
              placeholder="+225 …"
              placeholderTextColor={colors.secondary}
              keyboardType="phone-pad"
            />
            <Text style={styles.label}>Pays</Text>
            <TextInput
              value={country}
              onChangeText={setCountry}
              style={styles.input}
              placeholder="Ex. Côte d'Ivoire"
              placeholderTextColor={colors.secondary}
            />
            <Text style={styles.label}>E-mail</Text>
            <TextInput
              value={user?.email ?? ""}
              style={styles.input}
              editable={false}
              placeholderTextColor={colors.secondary}
            />
            <Text style={styles.label}>Nom affiché (public)</Text>
            <TextInput
              value={displayName}
              onChangeText={setDisplayName}
              style={styles.input}
              placeholder="Comme sur le site"
              placeholderTextColor={colors.secondary}
            />
            <TouchableOpacity style={styles.btn} onPress={onSave} disabled={saving}>
              <Text style={styles.btnText}>{saving ? "Enregistrement..." : "Enregistrer"}</Text>
            </TouchableOpacity>
            {message ? <Text style={styles.msg}>{message}</Text> : null}
            </View>
      </ScrollView>
    </ScreenShell>
  );
}

function createStyles(colors) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.background },
    content: { padding: 16 },
    card: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      backgroundColor: colors.card,
      padding: 14,
    },
    label: {
      fontFamily: Typography.textExcerpt,
      color: colors.secondary,
      marginBottom: 6,
      marginTop: 8,
    },
    avatarBlock: { marginTop: 8, marginBottom: 8, alignItems: "center", gap: 10 },
    input: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 10,
      color: colors.primary,
      backgroundColor: colors.background,
      marginTop: 8,
    },
    avatarPreview: { width: 96, height: 96, borderRadius: 48, borderWidth: 1, borderColor: colors.border },
    avatarFallback: { alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
    avatarFallbackText: { color: colors.secondary, fontFamily: Typography.textExcerpt },
    photoBtn: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: colors.background },
    photoBtnText: { color: colors.primary, fontFamily: Typography.textExcerpt },
    btn: {
      marginTop: 16,
      backgroundColor: colors.brandOrange,
      borderRadius: 10,
      alignItems: "center",
      paddingVertical: 12,
    },
    btnText: { color: "#fff", fontFamily: Typography.titleMain, fontSize: 16 },
    msg: { marginTop: 10, color: colors.secondary, fontFamily: Typography.textExcerpt },
    zoomBackdrop: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.92)",
      justifyContent: "center",
      alignItems: "center",
      padding: 20,
    },
    zoomImage: {
      width: "100%",
      height: "100%",
      maxWidth: 420,
      maxHeight: 520,
    },
  });
}

