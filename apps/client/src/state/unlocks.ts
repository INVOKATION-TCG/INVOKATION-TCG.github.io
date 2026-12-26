import {
  CORE_TUTORIAL_SCENARIOS,
  areCoreTutorialsCompleted
} from '../config/tutorial-scenarios.js';
import { AMAZON_GATE_XP } from './progression.js';

export type StoryStationKey = 0 | 1 | 2 | 3 | 4 | 5 | 'MIRROR' | 'ROGUELIKE';

export const STARTER_AVATAR_IDS: readonly string[] = [
  'starter_1m',
  'starter_2f',
  'starter_3b',
  'starter_4w',
  'starter_5h'
];

export const ALL_OFFICIAL_DECK_IDS: readonly string[] = [
  'gladiators-heart',
  'mages-wisdom',
  'amazonica-force',
  'demian-crimson-pact',
  'kefla-atlantean-tide',
  'takeshi-neo-blade'
];

export function isStationUnlocked(
  station: StoryStationKey,
  ctx: {
    isDev: boolean;
    completedTutorialCount: number;
    completedTutorials?: ReadonlySet<string>;
    completedEncounters: readonly string[];
  }
): boolean {
  if (ctx.isDev) return true;
  if (station === 0) return true;
  const done = new Set(ctx.completedEncounters);
  if (station === 1) {
    if (ctx.completedTutorials) {
      return areCoreTutorialsCompleted(ctx.completedTutorials);
    }
    return ctx.completedTutorialCount >= CORE_TUTORIAL_SCENARIOS.length;
  }
  if (station === 2) {
    return done.has('s1_carl_practice') && done.has('s1_renn_duel');
  }
  if (station === 3) {
    return done.has('s2_takeshi_qualifier') && done.has('s2_kefla_top8');
  }
  if (station === 4 || station === 'MIRROR') {
    return done.has('s3_lara_final');
  }
  return done.has('s4_demian_mirror');
}

export function getUnlockedPlayerDeckIds(ctx: {
  isDev: boolean;
  completedEncounters: readonly string[];
  xp: number;
}): string[] {
  if (ctx.isDev) return [...ALL_OFFICIAL_DECK_IDS];
  const done = new Set(ctx.completedEncounters);
  const unlocked = ['mages-wisdom'];
  if (done.has('s1_carl_practice')) unlocked.push('gladiators-heart');
  if (done.has('s2_takeshi_qualifier')) unlocked.push('takeshi-neo-blade');
  if (done.has('s2_kefla_top8')) unlocked.push('kefla-atlantean-tide');
  if (done.has('s3_lara_final') || ctx.xp >= AMAZON_GATE_XP) {
    unlocked.push('amazonica-force');
  }
  if (done.has('s4_demian_mirror')) unlocked.push('demian-crimson-pact');
  return unlocked;
}

export function getUnlockedAiDeckIds(ctx: {
  isDev: boolean;
  completedEncounters: readonly string[];
}): string[] {
  if (ctx.isDev) return [...ALL_OFFICIAL_DECK_IDS];
  const done = new Set(ctx.completedEncounters);
  const unlocked = ['mages-wisdom', 'gladiators-heart'];
  if (done.has('s1_carl_practice') && done.has('s1_renn_duel')) {
    unlocked.push('takeshi-neo-blade');
  }
  if (done.has('s2_takeshi_qualifier')) {
    unlocked.push('kefla-atlantean-tide');
  }
  if (done.has('s2_takeshi_qualifier') && done.has('s2_kefla_top8')) {
    unlocked.push('amazonica-force');
  }
  if (done.has('s3_lara_final')) {
    unlocked.push('demian-crimson-pact');
  }
  return unlocked;
}

export function isAvatarUnlocked(
  avatarId: string,
  ctx: {
    isDev: boolean;
    unlockedAvatars: readonly string[];
  }
): boolean {
  if (ctx.isDev) return true;
  if (STARTER_AVATAR_IDS.includes(avatarId)) return true;
  return ctx.unlockedAvatars.includes(avatarId);
}
