/**
 * Noms de polices chargés via `expo-font` (Roboto Condensed, Montserrat, etc.).
 * Fichier sans autre import app : évite les cycles de modules qui laissaient
 * `Typography` indéfini pendant l’init (StyleSheet.create au chargement).
 */
export const Typography = {
  titleMain: "RobotoCondensed_700Bold",
  titleCategory: "Montserrat_900Black",
  textBody: "SourceSerifPro_400Regular",
  textExcerpt: "Manrope_400Regular",
  accent: "RobotoCondensed_500Medium",
} as const;
