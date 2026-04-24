import React, { createContext, useCallback, useContext, useMemo, useState } from "react";

/**
 * Cible d’ouverture déterminée dès l’onboarding (welcome vs tabs) pour
 * ne pas afficher le calque de salut si on va sur welcome.
 */
export type EntryAppTarget = "pending" | "welcome" | "tabs";

const Ctx = createContext<{
  target: EntryAppTarget;
  setAppTarget: (t: "welcome" | "tabs") => void;
} | null>(null);

export function EntryRouteProvider({ children }: { children: React.ReactNode }) {
  const [target, setTarget] = useState<EntryAppTarget>("pending");
  const setAppTarget = useCallback((t: "welcome" | "tabs") => {
    setTarget(t);
  }, []);
  const v = useMemo(() => ({ target, setAppTarget }), [target, setAppTarget]);
  return <Ctx.Provider value={v}>{children}</Ctx.Provider>;
}

export function useEntryRoute() {
  const c = useContext(Ctx);
  if (!c) {
    return { target: "pending" as EntryAppTarget, setAppTarget: () => void 0 };
  }
  return c;
}
