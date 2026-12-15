export const CAMPAIGN_PROGRESS_STORAGE_KEY = 'invokation.campaignProgress.v1';

export interface CampaignProgress {
  completedEncounters: string[];
  unlockedAvatars: string[];
  unlockedPacks: string[];
}

const EMPTY_PROGRESS: CampaignProgress = {
  completedEncounters: [],
  unlockedAvatars: [],
  unlockedPacks: []
};

function getStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return typeof window.localStorage !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function uniqueStrings(list: unknown): string[] {
  if (!Array.isArray(list)) return [];
  const seen = new Set<string>();
  for (const item of list) {
    if (typeof item === 'string' && item.trim()) {
      seen.add(item.trim());
    }
  }
  return Array.from(seen);
}

export function loadCampaignProgress(): CampaignProgress {
  const storage = getStorage();
  if (!storage) {
    return {
      completedEncounters: [...EMPTY_PROGRESS.completedEncounters],
      unlockedAvatars: [...EMPTY_PROGRESS.unlockedAvatars],
      unlockedPacks: [...EMPTY_PROGRESS.unlockedPacks]
    };
  }
  try {
    const raw = storage.getItem(CAMPAIGN_PROGRESS_STORAGE_KEY);
    if (!raw) {
      return { completedEncounters: [], unlockedAvatars: [], unlockedPacks: [] };
    }
    const parsed = JSON.parse(raw) as Partial<CampaignProgress>;
    return {
      completedEncounters: uniqueStrings(parsed?.completedEncounters),
      unlockedAvatars: uniqueStrings(parsed?.unlockedAvatars),
      unlockedPacks: uniqueStrings(parsed?.unlockedPacks)
    };
  } catch {
    return { completedEncounters: [], unlockedAvatars: [], unlockedPacks: [] };
  }
}

export function recordCampaignVictory(
  encounterId: string,
  rewards?: { avatarId?: string; packId?: string }
): CampaignProgress {
  const current = loadCampaignProgress();
  const next: CampaignProgress = {
    completedEncounters: uniqueStrings([...current.completedEncounters, encounterId]),
    unlockedAvatars: rewards?.avatarId
      ? uniqueStrings([...current.unlockedAvatars, rewards.avatarId])
      : current.unlockedAvatars,
    unlockedPacks: rewards?.packId
      ? uniqueStrings([...current.unlockedPacks, rewards.packId])
      : current.unlockedPacks
  };

  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(CAMPAIGN_PROGRESS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }
  return next;
}

export function clearCampaignProgress(): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(CAMPAIGN_PROGRESS_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
