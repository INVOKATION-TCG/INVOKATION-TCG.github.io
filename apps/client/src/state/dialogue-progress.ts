export const SEEN_DIALOGUES_STORAGE_KEY = 'invokation.seenDialogues.v1';

function getStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return typeof window.localStorage !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function loadSeenDialogueIds(): Set<string> {
  const storage = getStorage();
  if (!storage) return new Set();
  try {
    const raw = storage.getItem(SEEN_DIALOGUES_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((entry): entry is string => typeof entry === 'string' && entry.length > 0));
  } catch {
    return new Set();
  }
}

export function hasSeenDialogue(sceneId: string): boolean {
  return loadSeenDialogueIds().has(sceneId);
}

export function markDialogueSeen(sceneId: string): void {
  if (!sceneId) return;
  const storage = getStorage();
  if (!storage) return;
  const ids = loadSeenDialogueIds();
  if (ids.has(sceneId)) return;
  ids.add(sceneId);
  try {
    storage.setItem(SEEN_DIALOGUES_STORAGE_KEY, JSON.stringify(Array.from(ids)));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function clearSeenDialogues(): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(SEEN_DIALOGUES_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
