import {
  generateRoguelikeTree,
  type RoguelikeNode
} from '../config/roguelike-run.js';
import { grantProgressionRewards } from './progression.js';

export const ROGUELIKE_STORAGE_KEY = 'invokation.roguelikeRun.v1';

export type RoguelikeRunStatus = 'ACTIVE' | 'WON' | 'LOST';

export interface RoguelikeRunState {
  seed: number;
  nodes: RoguelikeNode[];
  currentNodeId: string | null;
  completedNodeIds: string[];
  status: RoguelikeRunStatus;
  wins: number;
  bestWins: number;
  boons: string[];
  updatedAt: number;
}

interface PersistedRoguelikePayload {
  seed: number;
  currentNodeId: string | null;
  completedNodeIds: string[];
  status: RoguelikeRunStatus;
  wins: number;
  bestWins: number;
  boons: string[];
  updatedAt: number;
}

function getStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return typeof window.localStorage !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function buildRunState(
  seed: number,
  bestWins = 0,
  overrides: Partial<Omit<RoguelikeRunState, 'seed' | 'nodes'>> = {}
): RoguelikeRunState {
  const safeSeed = (Math.floor(seed) || 1) >>> 0;
  return {
    seed: safeSeed,
    nodes: generateRoguelikeTree(safeSeed),
    currentNodeId: overrides.currentNodeId ?? null,
    completedNodeIds: overrides.completedNodeIds ?? [],
    status: overrides.status ?? 'ACTIVE',
    wins: overrides.wins ?? 0,
    bestWins: Math.max(bestWins, overrides.bestWins ?? 0),
    boons: overrides.boons ?? [],
    updatedAt: overrides.updatedAt ?? Date.now()
  };
}

function saveRoguelikeRun(run: RoguelikeRunState): void {
  const storage = getStorage();
  if (!storage) return;
  const payload: PersistedRoguelikePayload = {
    seed: run.seed,
    currentNodeId: run.currentNodeId,
    completedNodeIds: run.completedNodeIds,
    status: run.status,
    wins: run.wins,
    bestWins: run.bestWins,
    boons: run.boons,
    updatedAt: run.updatedAt
  };
  try {
    storage.setItem(ROGUELIKE_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage errors
  }
}

export function loadRoguelikeRun(): RoguelikeRunState {
  const storage = getStorage();
  if (!storage) {
    return buildRunState(10137, 0);
  }
  try {
    const raw = storage.getItem(ROGUELIKE_STORAGE_KEY);
    if (!raw) {
      const fresh = buildRunState((Date.now() & 0x7fffffff) || 10137, 0);
      saveRoguelikeRun(fresh);
      return fresh;
    }
    const parsed = JSON.parse(raw) as Partial<PersistedRoguelikePayload>;
    const seed =
      typeof parsed.seed === 'number' && Number.isFinite(parsed.seed) && parsed.seed > 0
        ? Math.floor(parsed.seed)
        : 10137;
    const status: RoguelikeRunStatus =
      parsed.status === 'WON' || parsed.status === 'LOST' || parsed.status === 'ACTIVE'
        ? parsed.status
        : 'ACTIVE';
    const wins =
      typeof parsed.wins === 'number' && Number.isFinite(parsed.wins) && parsed.wins >= 0
        ? Math.floor(parsed.wins)
        : 0;
    const bestWins =
      typeof parsed.bestWins === 'number' && Number.isFinite(parsed.bestWins) && parsed.bestWins >= wins
        ? Math.floor(parsed.bestWins)
        : wins;
    const completedNodeIds = Array.isArray(parsed.completedNodeIds)
      ? parsed.completedNodeIds.filter((id): id is string => typeof id === 'string')
      : [];
    const boons = Array.isArray(parsed.boons)
      ? parsed.boons.filter((b): b is string => typeof b === 'string')
      : [];
    return buildRunState(seed, bestWins, {
      currentNodeId: typeof parsed.currentNodeId === 'string' ? parsed.currentNodeId : null,
      completedNodeIds,
      status,
      wins,
      bestWins,
      boons,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now()
    });
  } catch {
    return buildRunState(10137, 0);
  }
}

export function startNewRoguelikeRun(seed = (Date.now() & 0x7fffffff) || 10137): RoguelikeRunState {
  const prev = loadRoguelikeRun();
  const next = buildRunState(seed, prev.bestWins);
  saveRoguelikeRun(next);
  return next;
}

export function getAvailableNextNodeIds(run: RoguelikeRunState): string[] {
  if (run.status !== 'ACTIVE') return [];
  if (run.completedNodeIds.length === 0) return ['n0'];
  const completedSet = new Set(run.completedNodeIds);
  const lastCompletedId = run.completedNodeIds[run.completedNodeIds.length - 1]!;
  const lastNode = run.nodes.find((node) => node.id === lastCompletedId);
  if (!lastNode) return [];
  return lastNode.nextIds.filter((nextId) => !completedSet.has(nextId));
}

export function resolveSanctuaryNode(nodeId: string): RoguelikeRunState {
  const run = loadRoguelikeRun();
  if (run.status !== 'ACTIVE') return run;
  const available = getAvailableNextNodeIds(run);
  if (!available.includes(nodeId)) return run;
  const node = run.nodes.find((entry) => entry.id === nodeId);
  if (!node || node.type !== 'SANCTUARY') return run;

  grantProgressionRewards(node.rewardXp, node.rewardAureas);
  const next: RoguelikeRunState = {
    ...run,
    currentNodeId: node.id,
    completedNodeIds: [...run.completedNodeIds, node.id],
    boons: [...run.boons, `${node.id}:${node.rewardAureas}A`],
    updatedAt: Date.now()
  };
  saveRoguelikeRun(next);
  return next;
}

export function recordRoguelikeDuelResult(nodeId: string, won: boolean): RoguelikeRunState {
  const run = loadRoguelikeRun();
  if (run.status !== 'ACTIVE') return run;
  const node = run.nodes.find((entry) => entry.id === nodeId);
  if (!node) return run;

  if (!won) {
    const failed: RoguelikeRunState = {
      ...run,
      currentNodeId: node.id,
      status: 'LOST',
      updatedAt: Date.now()
    };
    saveRoguelikeRun(failed);
    return failed;
  }

  if (run.completedNodeIds.includes(node.id)) {
    return run;
  }

  const nextWins = run.wins + 1;
  const completed: RoguelikeRunState = {
    ...run,
    currentNodeId: node.id,
    completedNodeIds: [...run.completedNodeIds, node.id],
    wins: nextWins,
    bestWins: Math.max(run.bestWins, nextWins),
    status: node.type === 'BOSS' ? 'WON' : 'ACTIVE',
    updatedAt: Date.now()
  };
  saveRoguelikeRun(completed);
  return completed;
}

export function clearRoguelikeRun(): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(ROGUELIKE_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
