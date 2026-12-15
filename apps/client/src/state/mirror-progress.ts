import {
  ALL_MIRROR_CHALLENGE_IDS,
  type MirrorChallengeId
} from '../config/mirror-challenges.js';

export const MIRROR_PROGRESS_STORAGE_KEY = 'invokation.mirrorChallenges.v1';

const VALID_IDS = new Set<string>(ALL_MIRROR_CHALLENGE_IDS);

function getStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return typeof window.localStorage !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function loadSolvedMirrorChallenges(): Set<MirrorChallengeId> {
  const storage = getStorage();
  if (!storage) return new Set();
  try {
    const raw = storage.getItem(MIRROR_PROGRESS_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(
      parsed.filter((entry): entry is MirrorChallengeId => typeof entry === 'string' && VALID_IDS.has(entry))
    );
  } catch {
    return new Set();
  }
}

export function markMirrorChallengeSolved(id: MirrorChallengeId): void {
  const storage = getStorage();
  if (!storage) return;
  const solved = loadSolvedMirrorChallenges();
  if (solved.has(id)) return;
  solved.add(id);
  try {
    storage.setItem(MIRROR_PROGRESS_STORAGE_KEY, JSON.stringify(Array.from(solved)));
  } catch {
    // Ignore storage errors
  }
}

export function clearMirrorChallenges(): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(MIRROR_PROGRESS_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
