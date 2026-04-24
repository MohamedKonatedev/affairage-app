import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import { safeGetItem, safeSetItem } from "../lib/safe-async-storage";

const STORAGE_KEY = "@affairage/article_text_scale_v1";
const MIN = 0.85;
const MAX = 1.35;
const STEP = 0.05;
const DEFAULT = 1;

type ReaderTextContextValue = {
  scale: number;
  setScale: (n: number) => void;
  increase: () => void;
  decrease: () => void;
  canIncrease: boolean;
  canDecrease: boolean;
};

const ReaderTextContext = createContext<ReaderTextContextValue | null>(null);

function clamp(n: number) {
  return Math.min(MAX, Math.max(MIN, Math.round(n / STEP) * STEP));
}

export function ReaderTextProvider({ children }: { children: React.ReactNode }) {
  const [scale, setScaleState] = useState(DEFAULT);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancel = false;
    void (async () => {
      const raw = await safeGetItem(STORAGE_KEY);
      if (cancel) return;
      const n = raw != null ? Number.parseFloat(raw) : Number.NaN;
      if (!Number.isFinite(n)) {
        setScaleState(DEFAULT);
      } else {
        setScaleState(clamp(n));
      }
      setReady(true);
    })();
    return () => {
      cancel = true;
    };
  }, []);

  const setScale = useCallback((n: number) => {
    const next = clamp(n);
    setScaleState(next);
    void safeSetItem(STORAGE_KEY, String(next));
  }, []);

  const increase = useCallback(() => {
    setScaleState((prev) => {
      const next = clamp(prev + STEP);
      void safeSetItem(STORAGE_KEY, String(next));
      return next;
    });
  }, []);

  const decrease = useCallback(() => {
    setScaleState((prev) => {
      const next = clamp(prev - STEP);
      void safeSetItem(STORAGE_KEY, String(next));
      return next;
    });
  }, []);

  const canIncrease = scale < MAX - 0.0001;
  const canDecrease = scale > MIN + 0.0001;

  const value = useMemo<ReaderTextContextValue>(
    () => ({
      scale: ready ? scale : DEFAULT,
      setScale,
      increase,
      decrease,
      canIncrease,
      canDecrease,
    }),
    [ready, scale, setScale, increase, decrease, canIncrease, canDecrease]
  );

  return (
    <ReaderTextContext.Provider value={value}>
      {children}
    </ReaderTextContext.Provider>
  );
}

export function useReaderText(): ReaderTextContextValue {
  const ctx = useContext(ReaderTextContext);
  if (!ctx) {
    throw new Error("useReaderText must be used within ReaderTextProvider");
  }
  return ctx;
}

export { MIN as READER_TEXT_SCALE_MIN, MAX as READER_TEXT_SCALE_MAX, STEP as READER_TEXT_SCALE_STEP };
