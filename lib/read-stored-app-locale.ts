import type { AppLocale } from "../context/locale-dict";
import { safeGetItem } from "./safe-async-storage";

const STORAGE_KEY = "@affairage/app_locale";

export async function readStoredAppLocale(): Promise<AppLocale> {
  const raw = await safeGetItem(STORAGE_KEY);
  if (raw === "en" || raw === "fr" || raw === "pt" || raw === "ar" || raw === "es") return raw;
  return "fr";
}
