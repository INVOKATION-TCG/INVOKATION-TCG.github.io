import { getCardDefinition, getDeckRecipe } from '@invokation/engine';
import type { LocaleCode } from '../i18n/index.js';

export const PROGRESSION_STORAGE_KEY = 'invokation.progression.v1';
export const PACK_COST_AUREAS = 30;
export const DUPLICATE_ESSENCE_VALUE = 15;
export const CRAFT_CARD_ESSENCE_COST = 45;
export const AMAZON_GATE_XP = 400;
export const GOLDEN_ANGLE_DEG = 137.5;
export const MATCH_WIN_XP = 120;
export const MATCH_WIN_AUREAS = 30;
export const MATCH_PARTICIPATION_XP = 50;
export const MATCH_PARTICIPATION_AUREAS = 15;
export const STARTER_AUREAS = 60;

export interface PlayerProgression {
  xp: number;
  aureas: number;
  essence: number;
  packsOpened: number;
  freeStarterPackClaimed: boolean;
  collection: Record<string, number>;
}

export interface SealedPackDefinition {
  id: string;
  deckId: string;
  stationLabel: Record<LocaleCode, string>;
  name: Record<LocaleCode, string>;
  description: Record<LocaleCode, string>;
  requiredXp: number;
  requiredEncounterId?: string;
}

export interface PackPullEntry {
  code: string;
  isDuplicateEssence: boolean;
  essenceGained: number;
  newOwnedCount: number;
}

export interface OpenPackResult {
  ok: true;
  pulls: PackPullEntry[];
  progression: PlayerProgression;
}

export interface OpenPackError {
  ok: false;
  error: 'UNKNOWN_PACK' | 'PACK_LOCKED' | 'INSUFFICIENT_AUREAS';
}

export const MARKET_PACKS: readonly SealedPackDefinition[] = [
  {
    id: 'mage_pack',
    deckId: 'mages-wisdom',
    stationLabel: { en: 'Station 0–1', es: 'Estación 0–1', it: 'Stazione 0–1' },
    name: {
      en: "Mage's Wisdom 3-Card Pack",
      es: 'Sobre 3 Cartas · Sabiduría del Mago',
      it: 'Bustina 3 Carte · Saggezza del Mago'
    },
    description: {
      en: 'Aligners, Ark recovery spells, and arcane Heroes from the starter sanctuary.',
      es: 'Alineadores, hechizos del Arca y Héroes arcanos del santuario inicial.',
      it: 'Allineatori, magie dell’Arca ed Eroi arcani del santuario iniziale.'
    },
    requiredXp: 0
  },
  {
    id: 'gladiator_pack',
    deckId: 'gladiators-heart',
    stationLabel: { en: 'Station 1', es: 'Estación 1', it: 'Stazione 1' },
    name: {
      en: "Gladiator's Heart 3-Card Pack",
      es: 'Sobre 3 Cartas · Corazón de Gladiador',
      it: 'Bustina 3 Carte · Cuore di Gladiatore'
    },
    description: {
      en: 'Gladiatori di Cuore fighters, Lionheart traits, and Roman column breakthroughs.',
      es: 'Luchadores Gladiatori di Cuore, rasgos Corazón de León y empuje de columnas.',
      it: 'Combattenti Gladiatori di Cuore, tratti Cuore di Leone e sfondamento colonne.'
    },
    requiredXp: 0
  },
  {
    id: 'silent_mirror_pack',
    deckId: 'takeshi-neo-blade',
    stationLabel: { en: 'Station 2', es: 'Estación 2', it: 'Stazione 2' },
    name: {
      en: 'Silent Mirror 3-Card Pack',
      es: 'Sobre 3 Cartas · Espejo Silencioso',
      it: 'Bustina 3 Carte · Specchio Silenzioso'
    },
    description: {
      en: "Takeshi's disciplined bounces, Battle ambushes, and serene counter-tempo.",
      es: 'Retornos serenos, emboscadas en Batalla y contratempo de Takeshi.',
      it: 'Ritorni sereni, imboscate in Battaglia e controtempo di Takeshi.'
    },
    requiredXp: 120,
    requiredEncounterId: 's2_takeshi_qualifier'
  },
  {
    id: 'corporate_tech_pack',
    deckId: 'kefla-atlantean-tide',
    stationLabel: { en: 'Station 2', es: 'Estación 2', it: 'Stazione 2' },
    name: {
      en: 'Corporate Tech 3-Card Pack',
      es: 'Sobre 3 Cartas · Estrategia Corporativa',
      it: 'Bustina 3 Carte · Strategia Aziendale'
    },
    description: {
      en: "Kefla's promotional Neo/Corporation lockdowns, counters, and draw engines.",
      es: 'Cartas promocionales de Kefla con contadores, bloqueos y ventaja de mano.',
      it: 'Carte promozionali di Kefla con segnalini, blocchi e vantaggio carte.'
    },
    requiredXp: 240,
    requiredEncounterId: 's2_kefla_top8'
  },
  {
    id: 'amazonica_pack',
    deckId: 'amazonica-force',
    stationLabel: { en: 'Station 3 · Champion Gate', es: 'Estación 3 · Sello Campeona', it: 'Stazione 3 · Soglia Campionessa' },
    name: {
      en: 'Amazonica Force 3-Card Pack',
      es: 'Sobre 3 Cartas · Fuerza Amazónica',
      it: 'Bustina 3 Carte · Forza Amazzone'
    },
    description: {
      en: "Lara Costa's tournament-grade Amazon warriors — unlocked at 400 XP or by defeating Lara in Station 3.",
      es: 'Guerreras de torneo de Lara Costa — se desbloquea al llegar a 400 XP o vencer a Lara en Estación 3.',
      it: 'Guerriere da torneo di Lara Costa — sbloccate a 400 XP o battendo Lara nella Stazione 3.'
    },
    requiredXp: AMAZON_GATE_XP,
    requiredEncounterId: 's3_lara_final'
  },
  {
    id: 'duat_heka_pack',
    deckId: 'demian-crimson-pact',
    stationLabel: { en: 'Station 4', es: 'Estación 4', it: 'Stazione 4' },
    name: {
      en: 'Guardians of the Duat 3-Card Pack',
      es: 'Sobre 3 Cartas · Guardianes de la Duat',
      it: 'Bustina 3 Carte · Guardiani della Duat'
    },
    description: {
      en: "Demian's Egyptian Heka spells, Ark manipulation, and crimson eclipse spirits.",
      es: 'Magia Heka egipcia de Demian, control del Arca y espíritus del eclipse.',
      it: 'Magia Heka egizia di Demian, controllo dell’Arca e spiriti dell’eclissi.'
    },
    requiredXp: 520,
    requiredEncounterId: 's4_demian_mirror'
  }
];

function getStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return typeof window.localStorage !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function buildStarterCollection(): Record<string, number> {
  const starter = getDeckRecipe('mages-wisdom');
  const collection: Record<string, number> = {};
  for (const entry of starter.cards) {
    collection[entry.code] = (collection[entry.code] ?? 0) + entry.quantity;
  }
  return collection;
}

export function loadProgression(): PlayerProgression {
  const fallback: PlayerProgression = {
    xp: 0,
    aureas: STARTER_AUREAS,
    essence: 0,
    packsOpened: 0,
    freeStarterPackClaimed: false,
    collection: buildStarterCollection()
  };

  const storage = getStorage();
  if (!storage) return fallback;

  try {
    const raw = storage.getItem(PROGRESSION_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PlayerProgression>;
    const collection: Record<string, number> = {};
    if (parsed.collection && typeof parsed.collection === 'object' && !Array.isArray(parsed.collection)) {
      for (const [code, qty] of Object.entries(parsed.collection)) {
        if (typeof qty === 'number' && Number.isFinite(qty) && qty > 0) {
          collection[code] = Math.min(3, Math.floor(qty));
        }
      }
    }
    return {
      xp: typeof parsed.xp === 'number' && Number.isFinite(parsed.xp) && parsed.xp >= 0 ? Math.floor(parsed.xp) : 0,
      aureas:
        typeof parsed.aureas === 'number' && Number.isFinite(parsed.aureas) && parsed.aureas >= 0
          ? Math.floor(parsed.aureas)
          : STARTER_AUREAS,
      essence:
        typeof parsed.essence === 'number' && Number.isFinite(parsed.essence) && parsed.essence >= 0
          ? Math.floor(parsed.essence)
          : 0,
      packsOpened:
        typeof parsed.packsOpened === 'number' && Number.isFinite(parsed.packsOpened) && parsed.packsOpened >= 0
          ? Math.floor(parsed.packsOpened)
          : 0,
      freeStarterPackClaimed: Boolean(parsed.freeStarterPackClaimed),
      collection: Object.keys(collection).length > 0 ? collection : buildStarterCollection()
    };
  } catch {
    return fallback;
  }
}

function saveProgression(next: PlayerProgression): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(PROGRESSION_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearProgression(): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(PROGRESSION_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function isPackUnlocked(
  pack: SealedPackDefinition,
  xp: number,
  completedEncounters: readonly string[]
): boolean {
  if (xp >= pack.requiredXp) return true;
  if (pack.requiredEncounterId && completedEncounters.includes(pack.requiredEncounterId)) {
    return true;
  }
  return false;
}

export function grantProgressionRewards(
  xpGained: number,
  aureasGained: number
): {
  xpGained: number;
  aureasGained: number;
  progression: PlayerProgression;
} {
  const current = loadProgression();
  const safeXp = Math.max(0, Math.floor(xpGained));
  const safeAureas = Math.max(0, Math.floor(aureasGained));
  const next: PlayerProgression = {
    ...current,
    xp: current.xp + safeXp,
    aureas: current.aureas + safeAureas
  };
  saveProgression(next);
  return { xpGained: safeXp, aureasGained: safeAureas, progression: next };
}

const STATION_WIN_REWARDS: Record<1 | 2 | 3 | 4 | 5, { xp: number; aureas: number }> = {
  1: { xp: 120, aureas: 30 },
  2: { xp: 150, aureas: 40 },
  3: { xp: 180, aureas: 50 },
  4: { xp: 200, aureas: 55 },
  5: { xp: 220, aureas: 60 }
};

export function getStationWinRewards(stationNumber?: 1 | 2 | 3 | 4 | 5 | null): {
  xp: number;
  aureas: number;
} {
  if (stationNumber && STATION_WIN_REWARDS[stationNumber]) {
    return STATION_WIN_REWARDS[stationNumber];
  }
  return { xp: MATCH_WIN_XP, aureas: MATCH_WIN_AUREAS };
}

export function awardMatchRewards(
  outcome: 'WIN' | 'LOSS' | 'DRAW',
  stationNumber?: 1 | 2 | 3 | 4 | 5 | null
): {
  xpGained: number;
  aureasGained: number;
  progression: PlayerProgression;
} {
  const winRewards = getStationWinRewards(stationNumber);
  const xpGained = outcome === 'WIN' ? winRewards.xp : MATCH_PARTICIPATION_XP;
  const aureasGained = outcome === 'WIN' ? winRewards.aureas : MATCH_PARTICIPATION_AUREAS;
  return grantProgressionRewards(xpGained, aureasGained);
}

function nextSeeded(state: number): { value: number; state: number } {
  const next = (Math.imul(state, 1664525) + 1013904223) >>> 0;
  return { value: next / 0x100000000, state: next };
}

function executePackPull(
  deckId: string,
  current: PlayerProgression,
  aureasCost: number,
  markStarterClaimed: boolean,
  seed?: number
): OpenPackResult {
  const recipe = getDeckRecipe(deckId);
  const pool: string[] = [];
  for (const entry of recipe.cards) {
    try {
      if (getCardDefinition(entry.code).category === 'MAP') continue;
    } catch {
      continue;
    }
    for (let i = 0; i < entry.quantity; i++) {
      pool.push(entry.code);
    }
  }

  const nextCollection = { ...current.collection };
  let nextEssence = current.essence;
  const pulls: PackPullEntry[] = [];
  let rngState = (seed ?? ((Date.now() ^ (current.packsOpened + 1) * 2654435761) >>> 0)) || 1;

  for (let i = 0; i < 3; i++) {
    let roll: number;
    if (seed !== undefined) {
      const step = nextSeeded(rngState);
      rngState = step.state;
      roll = step.value;
    } else {
      roll = Math.random();
    }
    const idx = Math.floor(roll * pool.length) % pool.length;
    const code = pool[idx]!;
    const owned = nextCollection[code] ?? 0;
    if (owned >= 3) {
      nextEssence += DUPLICATE_ESSENCE_VALUE;
      pulls.push({
        code,
        isDuplicateEssence: true,
        essenceGained: DUPLICATE_ESSENCE_VALUE,
        newOwnedCount: owned
      });
    } else {
      const updated = owned + 1;
      nextCollection[code] = updated;
      pulls.push({
        code,
        isDuplicateEssence: false,
        essenceGained: 0,
        newOwnedCount: updated
      });
    }
  }

  // XP is never deducted when spending Aureas
  const next: PlayerProgression = {
    xp: current.xp,
    aureas: Math.max(0, current.aureas - aureasCost),
    essence: nextEssence,
    packsOpened: current.packsOpened + 1,
    freeStarterPackClaimed: current.freeStarterPackClaimed || markStarterClaimed,
    collection: nextCollection
  };
  saveProgression(next);
  return { ok: true, pulls, progression: next };
}

export function claimFreeStarterPack(
  seed?: number
): OpenPackResult | { ok: false; error: 'ALREADY_CLAIMED' } {
  const current = loadProgression();
  if (current.freeStarterPackClaimed) {
    return { ok: false, error: 'ALREADY_CLAIMED' };
  }
  return executePackPull('mages-wisdom', current, 0, true, seed);
}

export function openSealedPack(
  packId: string,
  completedEncounters: readonly string[],
  seed?: number
): OpenPackResult | OpenPackError {
  const pack = MARKET_PACKS.find((p) => p.id === packId);
  if (!pack) {
    return { ok: false, error: 'UNKNOWN_PACK' };
  }

  const current = loadProgression();
  if (!isPackUnlocked(pack, current.xp, completedEncounters)) {
    return { ok: false, error: 'PACK_LOCKED' };
  }
  if (current.aureas < PACK_COST_AUREAS) {
    return { ok: false, error: 'INSUFFICIENT_AUREAS' };
  }

  return executePackPull(pack.deckId, current, PACK_COST_AUREAS, false, seed);
}

export function craftCard(
  code: string
): { ok: true; progression: PlayerProgression } | { ok: false; error: 'UNKNOWN_CARD' | 'INSUFFICIENT_ESSENCE' | 'MAX_OWNED' } {
  try {
    const def = getCardDefinition(code);
    if (def.category === 'MAP') {
      return { ok: false, error: 'UNKNOWN_CARD' };
    }
  } catch {
    return { ok: false, error: 'UNKNOWN_CARD' };
  }

  const current = loadProgression();
  const owned = current.collection[code] ?? 0;
  if (owned >= 3) {
    return { ok: false, error: 'MAX_OWNED' };
  }
  if (current.essence < CRAFT_CARD_ESSENCE_COST) {
    return { ok: false, error: 'INSUFFICIENT_ESSENCE' };
  }

  const next: PlayerProgression = {
    ...current,
    essence: current.essence - CRAFT_CARD_ESSENCE_COST,
    collection: {
      ...current.collection,
      [code]: owned + 1
    }
  };
  saveProgression(next);
  return { ok: true, progression: next };
}
