import { describe, expect, it } from 'vitest';
import { AMAZON_GATE_XP } from '../src/state/progression.js';
import {
  ALL_OFFICIAL_DECK_IDS,
  STARTER_AVATAR_IDS,
  getUnlockedAiDeckIds,
  getUnlockedPlayerDeckIds,
  isAvatarUnlocked,
  isStationUnlocked
} from '../src/state/unlocks.js';

describe('Progressive Unlocks (#63)', () => {
  it('unlocks Story stations strictly in order for Player mode and all at once in DEV mode', () => {
    const empty = { isDev: false, completedTutorialCount: 0, completedEncounters: [] };
    expect(isStationUnlocked(0, empty)).toBe(true);
    expect(isStationUnlocked(1, empty)).toBe(false);
    expect(isStationUnlocked(2, empty)).toBe(false);
    expect(isStationUnlocked(3, empty)).toBe(false);
    expect(isStationUnlocked(4, empty)).toBe(false);
    expect(isStationUnlocked(5, empty)).toBe(false);
    expect(isStationUnlocked('MIRROR', empty)).toBe(false);
    expect(isStationUnlocked('ROGUELIKE', empty)).toBe(false);

    const afterTutorial = { isDev: false, completedTutorialCount: 4, completedEncounters: [] };
    expect(isStationUnlocked(1, afterTutorial)).toBe(true);
    expect(isStationUnlocked(2, afterTutorial)).toBe(false);

    const afterSt1 = {
      isDev: false,
      completedTutorialCount: 4,
      completedEncounters: ['s1_carl_practice', 's1_renn_duel']
    };
    expect(isStationUnlocked(2, afterSt1)).toBe(true);
    expect(isStationUnlocked(3, afterSt1)).toBe(false);

    const afterSt2 = {
      isDev: false,
      completedTutorialCount: 4,
      completedEncounters: ['s1_carl_practice', 's1_renn_duel', 's2_takeshi_qualifier', 's2_kefla_top8']
    };
    expect(isStationUnlocked(3, afterSt2)).toBe(true);
    expect(isStationUnlocked(4, afterSt2)).toBe(false);

    const afterLara = {
      isDev: false,
      completedTutorialCount: 4,
      completedEncounters: [...afterSt2.completedEncounters, 's3_lara_final']
    };
    expect(isStationUnlocked(4, afterLara)).toBe(true);
    expect(isStationUnlocked('MIRROR', afterLara)).toBe(true);
    expect(isStationUnlocked(5, afterLara)).toBe(false);

    const afterDemian = {
      isDev: false,
      completedTutorialCount: 4,
      completedEncounters: [...afterLara.completedEncounters, 's4_demian_mirror']
    };
    expect(isStationUnlocked(5, afterDemian)).toBe(true);
    expect(isStationUnlocked('ROGUELIKE', afterDemian)).toBe(true);

    const devCtx = { isDev: true, completedTutorialCount: 0, completedEncounters: [] };
    expect(isStationUnlocked(5, devCtx)).toBe(true);
    expect(isStationUnlocked('ROGUELIKE', devCtx)).toBe(true);
  });

  it('starts Player Quick Match with only Mages Wisdom and gates Amazonica Force until Station 3 / 400 XP', () => {
    expect(getUnlockedPlayerDeckIds({ isDev: false, completedEncounters: [], xp: 0 })).toEqual([
      'mages-wisdom'
    ]);
    expect(
      getUnlockedPlayerDeckIds({ isDev: false, completedEncounters: [], xp: AMAZON_GATE_XP })
    ).toContain('amazonica-force');
    expect(
      getUnlockedPlayerDeckIds({ isDev: false, completedEncounters: ['s3_lara_final'], xp: 0 })
    ).toContain('amazonica-force');
    expect(getUnlockedAiDeckIds({ isDev: false, completedEncounters: [] })).toEqual([
      'mages-wisdom',
      'gladiators-heart'
    ]);
    expect(getUnlockedAiDeckIds({ isDev: true, completedEncounters: [] })).toEqual(
      ALL_OFFICIAL_DECK_IDS
    );
  });

  it('keeps starter avatars open and locks campaign avatars until defeated', () => {
    for (const id of STARTER_AVATAR_IDS) {
      expect(isAvatarUnlocked(id, { isDev: false, unlockedAvatars: [] })).toBe(true);
    }
    expect(isAvatarUnlocked('lara', { isDev: false, unlockedAvatars: [] })).toBe(false);
    expect(isAvatarUnlocked('lara', { isDev: false, unlockedAvatars: ['lara'] })).toBe(true);
    expect(isAvatarUnlocked('lara', { isDev: true, unlockedAvatars: [] })).toBe(true);
  });
});
