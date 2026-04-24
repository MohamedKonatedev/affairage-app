import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import type { WpSourceId } from "@/constants/sources";
import { safeGetItem, safeSetItem } from "@/lib/safe-async-storage";
import { useAuth } from "./AuthContext";
import {
  addServerFavorite,
  deleteServerFavorite,
  getServerFavorites,
} from "@/services/domain/user-data";

const STORAGE_KEY = "@affairage/favorite_post_ids";
const QUEUE_KEY = "@affairage/favorite_ops_queue";

export function favoriteStorageKey(
  sourceId: WpSourceId | string,
  postId: number
): string {
  return `${sourceId}:${postId}`;
}

function parseFavoriteKey(key: string): { sourceId: string; postId: number } | null {
  const idx = key.lastIndexOf(":");
  if (idx <= 0) return null;
  const sourceId = key.slice(0, idx);
  const postId = Number(key.slice(idx + 1));
  if (!Number.isFinite(postId)) return null;
  return { sourceId, postId };
}

function migrateLegacyArray(parsed: unknown[]): string[] {
  if (parsed.length === 0) return [];
  if (typeof parsed[0] === "number") {
    return parsed
      .map((n) => Number(n))
      .filter((n) => Number.isFinite(n))
      .map((n) => favoriteStorageKey("affairage", n));
  }
  if (typeof parsed[0] === "string") {
    return parsed.filter((s): s is string => typeof s === "string" && s.includes(":"));
  }
  return [];
}

type FavoritesContextValue = {
  favoriteKeys: string[];
  hydrated: boolean;
  toggleFavorite: (sourceId: WpSourceId | string, postId: number) => void;
  isFavorite: (sourceId: WpSourceId | string, postId: number) => boolean;
};

type FavoriteOp = {
  type: "add" | "remove";
  sourceId: string;
  postId: number;
  at: number;
};

function dedupeQueue(ops: FavoriteOp[]): FavoriteOp[] {
  const latest = new Map<string, FavoriteOp>();
  for (const op of ops) {
    const key = `${op.sourceId}:${op.postId}`;
    const prev = latest.get(key);
    if (!prev || op.at >= prev.at) {
      latest.set(key, op);
    }
  }
  return [...latest.values()].sort((a, b) => a.at - b.at);
}

function normalizeFavoriteKeys(keys: string[]): string[] {
  return [...new Set(keys.filter((k) => !!parseFavoriteKey(k)))];
}

function mapServerRowsToKeys(
  rows: Array<{ article_id: string; source_id: string }>
): string[] {
  const mapped = rows
    .filter(
      (row) => Number.isFinite(Number(row.article_id)) && String(row.source_id).length > 0
    )
    .map((row) => favoriteStorageKey(row.source_id, Number(row.article_id)));
  return normalizeFavoriteKeys(mapped);
}

function buildMergeAddOps(localKeys: string[], serverKeys: string[]): FavoriteOp[] {
  const serverSet = new Set(serverKeys);
  const now = Date.now();
  const adds: FavoriteOp[] = [];
  for (const key of localKeys) {
    if (serverSet.has(key)) continue;
    const parsed = parseFavoriteKey(key);
    if (!parsed) continue;
    adds.push({
      type: "add",
      sourceId: parsed.sourceId,
      postId: parsed.postId,
      at: now,
    });
  }
  return adds;
}

const FavoritesContext = createContext<FavoritesContextValue | null>(null);

export function FavoritesProvider({ children }: { children: React.ReactNode }) {
  const { user, accessToken } = useAuth();
  const [favoriteKeys, setFavoriteKeys] = useState<string[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [queue, setQueue] = useState<FavoriteOp[]>([]);
  const [retryTick, setRetryTick] = useState(0);
  const syncInFlightRef = useRef(false);
  const didInitialServerSyncRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const raw = await safeGetItem(STORAGE_KEY);
        if (cancelled) return;
        if (raw) {
          const parsed = JSON.parse(raw) as unknown;
          if (Array.isArray(parsed)) {
            const next = migrateLegacyArray(parsed);
            setFavoriteKeys(next);
            if (
              parsed.length > 0 &&
              typeof parsed[0] === "number" &&
              next.length > 0
            ) {
              await safeSetItem(STORAGE_KEY, JSON.stringify(next));
            }
          }
        }
        const queueRaw = await safeGetItem(QUEUE_KEY);
        if (!cancelled && queueRaw) {
          const parsedQueue = JSON.parse(queueRaw) as unknown;
          if (Array.isArray(parsedQueue)) {
            const safeQueue = dedupeQueue(
              (parsedQueue as FavoriteOp[]).filter((op) => {
                return (
                  (op?.type === "add" || op?.type === "remove") &&
                  Number.isFinite(Number(op?.postId)) &&
                  typeof op?.sourceId === "string"
                );
              })
            );
            setQueue(safeQueue);
          }
        }
      } catch {
        /* ignore */
      } finally {
        if (!cancelled) setHydrated(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const persist = useCallback(async (keys: string[]) => {
    try {
      await safeSetItem(STORAGE_KEY, JSON.stringify(keys));
    } catch {
      /* ignore */
    }
  }, []);

  const persistQueue = useCallback(async (ops: FavoriteOp[]) => {
    try {
      await safeSetItem(QUEUE_KEY, JSON.stringify(ops));
    } catch {
      /* ignore */
    }
  }, []);

  const toggleFavorite = useCallback(
    (sourceId: WpSourceId | string, postId: number) => {
      const key = favoriteStorageKey(sourceId, postId);
      setFavoriteKeys((prev) => {
        const next = prev.includes(key)
          ? prev.filter((k) => k !== key)
          : [...prev, key];
        const normalizedNext = normalizeFavoriteKeys(next);
        void persist(normalizedNext);
        const op: FavoriteOp = {
          type: prev.includes(key) ? "remove" : "add",
          sourceId: String(sourceId),
          postId,
          at: Date.now(),
        };
        setQueue((q) => {
          const nextQ = dedupeQueue([...q, op]);
          void persistQueue(nextQ);
          return nextQ;
        });
        return normalizedNext;
      });
    },
    [persist, persistQueue]
  );

  const isFavorite = useCallback(
    (sourceId: WpSourceId | string, postId: number) =>
      favoriteKeys.includes(favoriteStorageKey(sourceId, postId)),
    [favoriteKeys]
  );

  const value = useMemo(
    () => ({ favoriteKeys, hydrated, toggleFavorite, isFavorite }),
    [favoriteKeys, hydrated, toggleFavorite, isFavorite]
  );

  useEffect(() => {
    let cancelled = false;
    const flushQueueAndSync = async () => {
      if (!hydrated) return;
      if (!user || !accessToken) return;
      if (queue.length === 0 && didInitialServerSyncRef.current) return;
      if (syncInFlightRef.current) return;
      syncInFlightRef.current = true;
      try {
        // 1) Read server truth first
        const firstServerRows = await getServerFavorites(accessToken);
        if (firstServerRows == null || cancelled || !user || !accessToken) {
          return;
        }
        const serverKeysBefore = mapServerRowsToKeys(firstServerRows);
        const localKeys = normalizeFavoriteKeys(favoriteKeys);

        // 2) Merge local anonymous favorites into authenticated server account.
        const mergeAddOps = buildMergeAddOps(localKeys, serverKeysBefore);
        const pending = dedupeQueue([...queue, ...mergeAddOps]);
        let successCount = 0;
        for (const op of pending) {
          if (cancelled || !user || !accessToken) {
            return;
          }
          try {
            const stepOk =
              op.type === "add"
                ? await addServerFavorite(
                    accessToken,
                    String(op.postId),
                    op.sourceId
                  )
                : await deleteServerFavorite(
                    accessToken,
                    String(op.postId),
                    op.sourceId
                  );
            if (!stepOk) {
              break;
            }
            successCount += 1;
          } catch {
            break;
          }
        }
        if (!cancelled && user && accessToken) {
          const remaining = pending.slice(successCount);
          setQueue(remaining);
          await persistQueue(remaining);
        }

        // 3) Re-read server and reflect it in UI/storage (server is final source when connected)
        if (cancelled || !user || !accessToken) {
          return;
        }
        const serverRows = await getServerFavorites(accessToken);
        if (cancelled || serverRows == null) {
          return;
        }
        const serverKeys = mapServerRowsToKeys(serverRows);
        setFavoriteKeys((prev) => {
          const prevNorm = normalizeFavoriteKeys(prev);
          const same =
            prevNorm.length === serverKeys.length &&
            prevNorm.every((k, i) => k === serverKeys[i]);
          if (same) return prev;
          return serverKeys;
        });
        await persist(serverKeys);
        didInitialServerSyncRef.current = true;
      } catch {
        // Keep optimistic UI, queue retained for automatic retry.
      } finally {
        syncInFlightRef.current = false;
      }
    };
    void flushQueueAndSync();
    return () => {
      cancelled = true;
      syncInFlightRef.current = false;
    };
  }, [user?.id, accessToken, hydrated, queue, retryTick, persist, persistQueue]);

  useEffect(() => {
    if (!user || !accessToken) {
      didInitialServerSyncRef.current = false;
    }
  }, [user?.id, accessToken]);

  useEffect(() => {
    if (!hydrated || !user || !accessToken) return;
    if (queue.length === 0) return;
    const id = setInterval(() => {
      setRetryTick((t) => t + 1);
    }, 7000);
    return () => clearInterval(id);
  }, [hydrated, user?.id, accessToken, queue.length]);

  return (
    <FavoritesContext.Provider value={value}>
      {children}
    </FavoritesContext.Provider>
  );
}

export function useFavorites(): FavoritesContextValue {
  const ctx = useContext(FavoritesContext);
  if (!ctx) {
    throw new Error("useFavorites doit être utilisé dans un FavoritesProvider");
  }
  return ctx;
}

export { parseFavoriteKey };
