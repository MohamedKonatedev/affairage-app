import { safeGetItem, safeSetItem } from "./safe-async-storage";

const KEY = "@affairage/editor_selection_v1";

export type EditorSelectionPersisted = {
  dateKey: string;
  /** Articles déjà ajoutés aux favoris (persistés sur la journée). */
  consumedPostIds: number[];
};

function todayKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function emptyState(): EditorSelectionPersisted {
  return { dateKey: todayKey(), consumedPostIds: [] };
}

export async function loadEditorSelectionState(): Promise<EditorSelectionPersisted> {
  const raw = await safeGetItem(KEY);
  if (!raw) return emptyState();
  try {
    const p = JSON.parse(raw) as Partial<EditorSelectionPersisted>;
    if (!p || typeof p.dateKey !== "string") return emptyState();
    if (p.dateKey !== todayKey()) return emptyState();
    return {
      dateKey: p.dateKey,
      consumedPostIds: Array.isArray(p.consumedPostIds)
        ? p.consumedPostIds.map(Number).filter((n) => Number.isFinite(n))
        : [],
    };
  } catch {
    return emptyState();
  }
}

export async function saveEditorSelectionState(next: EditorSelectionPersisted): Promise<void> {
  await safeSetItem(KEY, JSON.stringify(next));
}
