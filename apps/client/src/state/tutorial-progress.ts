import { ALL_TUTORIAL_SCENARIO_IDS, type TutorialScenarioId } from '../config/tutorial-scenarios.js';

export const TUTORIAL_PROGRESS_STORAGE_KEY = 'invokation.tutorialProgress.v1';

const VALID_TUTORIAL_SET = new Set<string>(ALL_TUTORIAL_SCENARIO_IDS);

function getStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return typeof window.localStorage !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function loadCompletedTutorials(): Set<TutorialScenarioId> {
  const storage = getStorage();
  if (!storage) return new Set();
  try {
    const raw = storage.getItem(TUTORIAL_PROGRESS_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(
      parsed.filter((entry): entry is TutorialScenarioId => typeof entry === 'string' && VALID_TUTORIAL_SET.has(entry))
    );
  } catch {
    return new Set();
  }
}

export function markTutorialCompleted(id: TutorialScenarioId): void {
  const storage = getStorage();
  if (!storage) return;
  const completed = loadCompletedTutorials();
  if (completed.has(id)) return;
  completed.add(id);
  try {
    storage.setItem(TUTORIAL_PROGRESS_STORAGE_KEY, JSON.stringify(Array.from(completed)));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function clearTutorialProgress(): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(TUTORIAL_PROGRESS_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
