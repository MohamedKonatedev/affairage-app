import * as Notifications from "expo-notifications";
import { useCallback, useEffect, useState } from "react";
import { AppState, type AppStateStatus } from "react-native";

export function useNotificationPermission(): {
  granted: boolean;
  refresh: () => Promise<void>;
} {
  const [granted, setGranted] = useState(false);

  const refresh = useCallback(async () => {
    const { status } = await Notifications.getPermissionsAsync();
    setGranted(status === "granted");
  }, []);

  useEffect(() => {
    void refresh();
    const sub = AppState.addEventListener("change", (next: AppStateStatus) => {
      if (next === "active") void refresh();
    });
    return () => sub.remove();
  }, [refresh]);

  return { granted, refresh };
}
