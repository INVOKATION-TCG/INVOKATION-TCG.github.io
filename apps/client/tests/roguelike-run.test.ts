import { afterEach, describe, expect, it, vi } from 'vitest';
import { generateRoguelikeTree, getRoguelikeNodeAiProfile } from '../src/config/roguelike-run.js';
import { getArenaStageForMatch } from '../src/config/stages.js';
import { SUPPORTED_LOCALES } from '../src/i18n/index.js';
import { ClientMatchController } from '../src/state/match-controller.js';
import { clearProgression, loadProgression } from '../src/state/progression.js';
import {
  clearRoguelikeRun,
  getAvailableNextNodeIds,
  loadRoguelikeRun,
  recordRoguelikeDuelResult,
  resolveSanctuaryNode,
  startNewRoguelikeRun
} from '../src/state/roguelike-progress.js';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    }
  };
}

describe('Offline Roguelike Mode (#30 - Paths of the Tree)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('generates an 11-node branching DAG spanning all 4 Hero Map paths with full localization', () => {
    const nodes = generateRoguelikeTree(4242);
    expect(nodes).toHaveLength(11);

    const idSet = new Set(nodes.map((n) => n.id));
    expect(idSet.size).toBe(11);

    const paths = new Set(nodes.map((n) => n.path));
    expect(paths).toEqual(new Set(['WARRIOR', 'MERCHANT', 'HERALD', 'MAGE']));

    for (const node of nodes) {
      for (const nextId of node.nextIds) {
        const nextNode = nodes.find((n) => n.id === nextId);
        expect(nextNode).toBeDefined();
        expect(nextNode!.tier).toBeGreaterThan(node.tier);
      }
      for (const loc of SUPPORTED_LOCALES) {
        expect(node.title[loc].trim().length).toBeGreaterThan(0);
        expect(node.description[loc].trim().length).toBeGreaterThan(0);
      }
    }

    expect(nodes[0]!.id).toBe('n0');
    expect(nodes[10]!.type).toBe('BOSS');
    expect(nodes[10]!.nextIds).toEqual([]);
    expect(getRoguelikeNodeAiProfile(nodes[0]!)).toBe('STANDARD');
    expect(getRoguelikeNodeAiProfile(nodes[10]!)).toBe('CHAMPION');
  });

  it('tracks branching progression, Sanctuary boons, BOSS victory, and run defeat cleanly', () => {
    const localStorage = createMemoryStorage();
    vi.stubGlobal('window', { localStorage, location: { search: '' } });
    clearRoguelikeRun();
    clearProgression();

    let run = startNewRoguelikeRun(9001);
    expect(getAvailableNextNodeIds(run)).toEqual(['n0']);

    run = recordRoguelikeDuelResult('n0', true);
    expect(run.wins).toBe(1);
    expect(run.bestWins).toBe(1);
    expect(getAvailableNextNodeIds(run)).toEqual(['n1', 'n2']);

    const beforeProg = loadProgression();
    run = resolveSanctuaryNode('n2');
    const afterProg = loadProgression();
    expect(afterProg.aureas).toBe(beforeProg.aureas + 25);
    expect(afterProg.xp).toBe(beforeProg.xp + 35);
    expect(run.completedNodeIds).toContain('n2');
    expect(getAvailableNextNodeIds(run)).toEqual(['n4', 'n5']);

    run = recordRoguelikeDuelResult('n4', true);
    run = recordRoguelikeDuelResult('n7', true);
    run = recordRoguelikeDuelResult('n9', true);
    expect(run.status).toBe('ACTIVE');
    expect(getAvailableNextNodeIds(run)).toEqual(['n10']);

    run = recordRoguelikeDuelResult('n10', true);
    expect(run.status).toBe('WON');
    expect(run.wins).toBe(5);
    expect(run.bestWins).toBe(5);
    expect(getAvailableNextNodeIds(run)).toEqual([]);

    const secondRun = startNewRoguelikeRun(9002);
    expect(secondRun.bestWins).toBe(5);
    expect(secondRun.wins).toBe(0);
    const lostRun = recordRoguelikeDuelResult('n0', false);
    expect(lostRun.status).toBe('LOST');
    expect(lostRun.bestWins).toBe(5);
    expect(loadRoguelikeRun().status).toBe('LOST');
  });

  it('launches roguelike duel via ClientMatchController and round-trips deterministic JSON replay', () => {
    const localStorage = createMemoryStorage();
    vi.stubGlobal('window', { localStorage, location: { search: '' } });
    clearRoguelikeRun();
    clearProgression();
    const run = startNewRoguelikeRun(777);

    const ctrl = new ClientMatchController({ aiDelayMs: 0 });
    ctrl.startRoguelikeNode('n2');
    expect(ctrl.getSnapshot().activeRoguelikeNodeId).toBeNull();

    ctrl.startRoguelikeNode('n0', 12345);
    const snap = ctrl.getSnapshot();
    expect(snap.activeRoguelikeNodeId).toBe('n0');
    expect(snap.screen).toBe('MATCH');
    expect(snap.hasActiveMatch).toBe(true);
    expect(
      getArenaStageForMatch(snap.selectedAiDeckId, null, null, null, snap.activeRoguelikeNodeId).id
    ).toBe(run.nodes[0]!.stageId);

    const replayJson = ctrl.exportMatchReplay();
    expect(replayJson).not.toBeNull();
    const parsed = JSON.parse(replayJson!);
    expect(parsed.format).toBe('invokation-replay-v1');
    expect(parsed.seed).toBe(12345);

    const importRes = ctrl.importMatchReplay(replayJson!);
    expect(importRes.ok).toBe(true);
    expect(ctrl.getSnapshot().activeRoguelikeNodeId).toBeNull();

    ctrl.dispose();
  });
});
