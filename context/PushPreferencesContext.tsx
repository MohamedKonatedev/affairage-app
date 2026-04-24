import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Alert } from "react-native";

import { useAuth } from "./AuthContext";
import { anyPushChannelOn, withSyncedPushEnabled } from "../lib/push-channels";
import { GUEST_PUSH_PREF_KEY, getPushPermissionStatus, registerGuestPushDevice, registerPushDevice, syncPushDeviceWithPreferences, unregisterGuestPushDevice, unregisterPushDevice, type PushRegistrationResult } from "../services/domain/push";
import { getServerPreferences, putServerPreferences, type UserPreferences } from "../services/domain/user-data";
import { safeGetItem, safeSetItem } from "../lib/safe-async-storage";

type PushPreferencesContextValue = {
  ready: boolean;
  /** Push activé (compte) ou invité. */
  masterOn: boolean;
  prefs: UserPreferences | null;
  saving: boolean;
  pushInfo: string;
  setPushInfo: (s: string) => void;
  refresh: () => Promise<void>;
  /** Active ou désactive le push principal (même logique partout : menu, en-tête). */
  setMasterOn: (next: boolean) => Promise<void>;
  updatePreferences: (next: UserPreferences) => Promise<UserPreferences | null>;
};

const Ctx = createContext<PushPreferencesContextValue | null>(null);

export function PushPreferencesProvider({ children }: { children: React.ReactNode }) {
  const { user, accessToken } = useAuth();
  const [ready, setReady] = useState(false);
  const [masterOn, setMasterOnState] = useState(false);
  const [prefs, setPrefs] = useState<UserPreferences | null>(null);
  const [saving, setSaving] = useState(false);
  const [pushInfo, setPushInfo] = useState("");

  const isLoggedIn = Boolean(user && accessToken);

  useEffect(() => {
    if (!isLoggedIn || !accessToken) return;
    if (!prefs?.push_enabled || !anyPushChannelOn(prefs)) return;
    void syncPushDeviceWithPreferences(accessToken, { requestPermission: false });
  }, [isLoggedIn, accessToken, user?.id, prefs]);

  const load = useCallback(async () => {
    if (isLoggedIn && accessToken) {
      try {
        const p = await getServerPreferences(accessToken);
        if (p == null) {
          setPrefs(null);
          setMasterOnState(false);
        } else {
          setPrefs(p);
          setMasterOnState(anyPushChannelOn(p) && p.push_enabled);
        }
        setReady(true);
        return;
      } catch {
        setPrefs(null);
        setMasterOnState(false);
        setReady(true);
        return;
      }
    }
    const g = await safeGetItem(GUEST_PUSH_PREF_KEY);
    setMasterOnState(g === "1");
    setPrefs(null);
    setReady(true);
  }, [isLoggedIn, accessToken, user?.id]);

  useEffect(() => {
    setReady(false);
    void load();
  }, [load]);

  const refresh = useCallback(async () => {
    await load();
  }, [load]);

  const updatePreferences = useCallback(
    async (next: UserPreferences): Promise<UserPreferences | null> => {
      if (!accessToken || !user) return null;
      setSaving(true);
      setPushInfo("");
      const wasAnyOn = prefs ? anyPushChannelOn(prefs) : false;
      try {
        const toSave = withSyncedPushEnabled(next);
        const saved = await putServerPreferences(accessToken, toSave);
        if (saved == null) {
          setSaving(false);
          return null;
        }
        setPrefs(saved);
        setMasterOnState(anyPushChannelOn(saved) && saved.push_enabled);
        if (saved.push_enabled) {
          if (!wasAnyOn) {
            const reg: PushRegistrationResult = await registerPushDevice(accessToken, {
              requestPermission: true,
            });
            if (!reg.ok) {
              if (reg.reason === "unauthorized") {
                return saved;
              }
              const st = await getPushPermissionStatus();
              if (st === "denied" || reg.reason === "permission_denied") {
                setPushInfo("Autorisation notifications refusée sur cet appareil.");
              } else if (reg.reason === "token_unavailable") {
                setPushInfo("Jeton push indisponible. Vérifiez le build / la connexion.");
              } else if (reg.reason === "not_device") {
                setPushInfo("Simulateur : notifications non disponibles.");
              } else {
                setPushInfo("Impossible d’activer les notifications.");
              }
            }
          } else {
            void syncPushDeviceWithPreferences(accessToken, { requestPermission: false });
          }
        } else {
          try {
            await unregisterPushDevice(accessToken);
          } catch {
            /* ignore */
          }
        }
        return saved;
      } catch {
        setPushInfo("Impossible d’enregistrer les préférences.");
        return null;
      } finally {
        setSaving(false);
      }
    },
    [accessToken, user, prefs]
  );

  const setMasterOn = useCallback(
    async (next: boolean) => {
      setPushInfo("");
      if (saving) return;
      setSaving(true);
      try {
        if (isLoggedIn && accessToken && user) {
          const fromServer = await getServerPreferences(accessToken);
          const current =
            prefs ?? (fromServer == null ? null : fromServer);
          if (current == null) {
            setSaving(false);
            return;
          }
          if (next) {
            const reg = await registerPushDevice(accessToken, { requestPermission: true });
            if (!reg.ok) {
              if (reg.reason === "unauthorized") {
                return;
              }
              const st = await getPushPermissionStatus();
              if (st === "denied" || reg.reason === "permission_denied") {
                setPushInfo("Autorisation notifications refusée sur cet appareil.");
              } else if (reg.reason === "token_unavailable") {
                setPushInfo("Jeton push indisponible. Vérifiez le build / la connexion.");
              } else if (reg.reason === "not_device") {
                setPushInfo("Simulateur : notifications non disponibles.");
              } else {
                setPushInfo("Impossible d’activer les notifications.");
              }
              return;
            }
            const saved = await putServerPreferences(
              accessToken,
              withSyncedPushEnabled({
                ...current,
                push_enabled: true,
                push_all_articles: true,
                breaking_news: true,
                push_cote_ivoire: true,
              })
            );
            if (saved != null) {
              setPrefs(saved);
              setMasterOnState(anyPushChannelOn(saved) && saved.push_enabled);
            }
          } else {
            const saved = await putServerPreferences(
              accessToken,
              withSyncedPushEnabled({
                ...current,
                push_all_articles: false,
                breaking_news: false,
                push_cote_ivoire: false,
                push_enabled: false,
              })
            );
            if (saved != null) {
              setPrefs(saved);
            }
            setMasterOnState(false);
            try {
              await unregisterPushDevice(accessToken);
            } catch {
              /* ignore */
            }
            try {
              await unregisterGuestPushDevice();
            } catch {
              /* même jeton */
            }
          }
        } else if (next) {
          const reg = await registerGuestPushDevice({ requestPermission: true });
          if (!reg.ok) {
            const st = await getPushPermissionStatus();
            if (st === "denied" || reg.reason === "permission_denied") {
              setPushInfo("Autorisation notifications refusée sur cet appareil.");
            } else {
              setPushInfo("Impossible d’activer les notifications invité.");
            }
            return;
          }
          setMasterOnState(true);
        } else {
          try {
            await unregisterGuestPushDevice();
          } catch {
            /* ignore */
          }
          setMasterOnState(false);
        }
      } catch {
        Alert.alert(
          "Notifications",
          "Impossible de modifier les notifications maintenant. Réessaie plus tard."
        );
      } finally {
        setSaving(false);
        void load();
      }
    },
    [isLoggedIn, accessToken, user, prefs, saving, load]
  );

  const value = useMemo<PushPreferencesContextValue>(
    () => ({
      ready,
      masterOn,
      prefs,
      saving,
      pushInfo,
      setPushInfo,
      refresh,
      setMasterOn,
      updatePreferences,
    }),
    [ready, masterOn, prefs, saving, pushInfo, refresh, setMasterOn, updatePreferences]
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePushPreferences(): PushPreferencesContextValue {
  const c = useContext(Ctx);
  if (!c) {
    throw new Error("usePushPreferences must be used within PushPreferencesProvider");
  }
  return c;
}
