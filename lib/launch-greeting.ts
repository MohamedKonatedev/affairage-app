/**
 * 5h–18h : salutation « matin / journée » ; le reste : « soir / nuit ».
 */
export type GreetingPart = "morning" | "evening";

export function getGreetingPart(date = new Date()): GreetingPart {
  const h = date.getHours();
  return h >= 5 && h < 18 ? "morning" : "evening";
}
