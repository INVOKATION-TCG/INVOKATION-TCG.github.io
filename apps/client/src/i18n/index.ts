import {
  getCardDefinition,
  type AiDifficultyProfile,
  type Civilization,
  type MapPathId,
  type PriorityWindowKind,
  type TurnPhase
} from '@invokation/engine';
import type { AiPacingSpeed } from '../state/user-preferences.js';
import esCardsJson from './cards/es.json';
import enCardsJson from './cards/en.json';
import itCardsJson from './cards/it.json';
import enJson from './locales/en.json';
import esJson from './locales/es.json';
import itJson from './locales/it.json';

export type LocaleCode = 'en' | 'es' | 'it';

export const SUPPORTED_LOCALES: readonly LocaleCode[] = ['en', 'es', 'it'];

export const LOCALE_LABELS: Record<LocaleCode, string> = {
  en: 'EN',
  es: 'ES',
  it: 'IT'
};

export interface LocaleMessages {
  appTitle: string;
  subtitle: string;
  bookSubtitle: string;
  modeQuickMatch: string;
  modeStory: string;
  modeDeckBuilder: string;
  modeMarket: string;
  comingSoonBadge: string;
  backToTitle: string;
  selectAvatar: string;
  setDefaultAvatar: string;
  avatarLockedHint: string;
  storyTabLockedHint: string;
  profileLabel: string;
  chooseDeck: string;
  aiDeckLabel: string;
  startMatch: string;
  resumeMatch: string;
  newMatch: string;
  surrenderBtn: string;
  rematch: string;
  backToMenu: string;
  exitApp: string;
  exportReplay: string;
  exportReplayCopied: string;
  importReplay: string;
  importReplayPrompt: string;
  importReplayError: string;
  optionsTitle: string;
  languageLabel: string;
  languageHint: string;
  accessibilityLabel: string;
  accessibilityHint: string;
  animationsLabel: string;
  animationsHint: string;
  pauseBackgroundAnimation: string;
  playBackgroundAnimation: string;
  bluffLabel: string;
  bluffHint: string;
  aiPacingLabel: string;
  aiPacingHint: string;
  aiPacingOptions: Record<AiPacingSpeed, string>;
  aiDifficultyLabel: string;
  aiDifficultyHint: string;
  aiDifficultyOptions: Record<AiDifficultyProfile, string>;
  aiDifficultyDescriptions: Record<AiDifficultyProfile, string>;
  dialogueNext: string;
  dialogueContinue: string;
  dialogueSkip: string;
  dialogueSkipSeen: string;
  dialogueSkipSeenHint: string;
  tutorialStationTitle: string;
  tutorialStationSubtitle: string;
  tutorialProgress: (done: number, total: number) => string;
  tutorialPlayBtn: string;
  tutorialReplayBtn: string;
  tutorialCompletedBadge: string;
  tutorialObjectiveLabel: string;
  tutorialHintToggle: string;
  tutorialRetryBtn: string;
  tutorialCoreSectionTitle: string;
  tutorialCoreSectionSubtitle: string;
  tutorialAdvSectionTitle: string;
  tutorialAdvSectionSubtitle: string;
  tutorialAdvBonusBadge: string;
  tutorialStepProgressLabel: string;
  tutorialCompleteTitle: string;
  tutorialNextLesson: string;
  tutorialBackToHub: string;
  deckBuilderTitle: string;
  deckBuilderSubtitle: string;
  deckBuilderNameLabel: string;
  deckBuilderSearchPlaceholder: string;
  deckBuilderPresetPlaceholder: string;
  deckBuilderSavedLabel: string;
  deckBuilderNewDeck: string;
  deckBuilderSaveDeck: string;
  deckBuilderDeleteDeck: string;
  deckBuilderExportCode: string;
  deckBuilderImportCode: string;
  deckBuilderImportPrompt: string;
  deckBuilderCodeCopied: string;
  deckBuilderSavedNotice: string;
  deckBuilderUnsavedConfirm: string;
  deckBuilderMapIncluded: string;
  deckBuilderValidBadge: string;
  deckBuilderInvalidBadge: string;
  deckBuilderErrTooFew: (detail: string) => string;
  deckBuilderErrTooMany: (detail: string) => string;
  deckBuilderErrTooManyCopies: (detail: string) => string;
  deckBuilderErrNotOwned: (detail: string) => string;
  deckBuilderOwnedLabel: string;
  deckBuilderGetInMarket: string;
  deckBuilderLockedTitle: string;
  deckBuilderLockedDesc: string;
  deckBuilderWarnMissingLevels: (detail: string) => string;
  deckBuilderWarnLowLv1: (detail: string) => string;
  deckBuilderWarnNoAligners: string;
  storyTabStation0: string;
  storyTabStation1: string;
  storyTabStation2: string;
  storyTabStation3: string;
  storyTabStation4: string;
  storyTabStation5: string;
  campaignStation1Title: string;
  campaignStation1Subtitle: string;
  campaignStation2Title: string;
  campaignStation2Subtitle: string;
  campaignStation3Title: string;
  campaignStation3Subtitle: string;
  campaignStation4Title: string;
  campaignStation4Subtitle: string;
  campaignStation5Title: string;
  campaignStation5Subtitle: string;
  campaignEndScreenBtn: string;
  campaignEndScreenTitle: string;
  campaignEndScreenQuote: string;
  campaignEndScreenSub: string;
  campaignChallengeBtn: string;
  campaignRematchBtn: string;
  campaignRewardLabel: string;
  campaignUnlockedNotice: string;
  gardenTitle: string;
  gardenGuidesLabel: string;
  gardenGuidesQuote: string;
  gardenXpLabel: string;
  gardenAureasLabel: string;
  gardenEssenceLabel: string;
  gardenOpenMarketBtn: string;
  marketTitle: string;
  marketSubtitle: string;
  marketOpenPackBtn: string;
  marketLockedBadge: string;
  marketChampionGateHint: (xp: number) => string;
  marketPackPullTitle: string;
  marketDuplicateBadge: (essence: number) => string;
  marketNewCardBadge: string;
  marketCraftTitle: string;
  marketCraftBtn: string;
  marketCollectionCount: string;
  marketFreePackTitle: string;
  marketFreePackBtn: string;
  marketChampionProgress: string;
  gardenNextPackProgress: string;
  storyTabMirror: string;
  mirrorHubTitle: string;
  mirrorHubSubtitle: string;
  mirrorPlayBtn: string;
  mirrorResetBtn: string;
  mirrorSolvedTitle: string;
  mirrorNextBtn: string;
  mirrorCoachLabel: string;
  storyTabRoguelike: string;
  roguelikeHubTitle: string;
  roguelikeHubSubtitle: string;
  roguelikeStatusActive: string;
  roguelikeStatusWon: string;
  roguelikeStatusLost: string;
  roguelikeWinsLabel: string;
  roguelikeBestLabel: string;
  roguelikeNewRunBtn: string;
  roguelikeLoadReplayBtn: string;
  roguelikeStartNodeBtn: string;
  roguelikeSanctuaryBtn: string;
  roguelikeLockedNodeLabel: string;
  roguelikeTierLabel: string;
  roguelikeNodeDuel: string;
  roguelikeNodeElite: string;
  roguelikeNodeSanctuary: string;
  roguelikeNodeBoss: string;
  playModeLabel: string;
  playModeHint: string;
  playModePlayer: string;
  playModeDev: string;
  playModeBadgeDev: string;
  playModePickerTitle: string;
  playModePickerSubtitle: string;
  playModePlayerDesc: string;
  playModeDevDesc: string;
  resetProgressLabel: string;
  resetProgressHint: string;
  resetProgressBtn: string;
  resetProgressConfirm: string;
  deckFilterCivAll: string;
  deckFilterLevelAll: string;
  deckFilterLevelOption: (level: number) => string;
  deckFilterCivAria: string;
  deckFilterLevelAria: string;
  civilizations: Record<Civilization, string>;
  musicVolumeLabel: string;
  sfxVolumeLabel: string;
  holdToAdvanceHint: string;
  rollDice: string;
  rerollDice: string;
  advancePhase: string;
  passPriority: string;
  cancel: string;
  back: string;
  confirmDiscard: string;
  confirmSelection: string;
  chooseOptions: string;
  backToPool: string;
  viewDeckCards: string;
  viewColumnStack: string;
  devAiHand: string;
  devAiHandHint: string;
  declinePrompt: string;
  confirmMultiShuffle: string;
  confirmIppolitoShuffle: string;
  dragCardUpHint: string;
  swipeUpToPlay: string;
  openingRollTitle: string;
  openingRollRule: string;
  openingRollRolling: string;
  openingRollYouWon: string;
  openingRollGoFirst: string;
  openingRollGoSecond: string;
  openingRollAiChoseFirst: string;
  close: string;
  aiThinking: string;
  aiCallouts: {
    rolledDice: (red: number, blue: number) => string;
    invokedHero: (name: string, level: number | null, col: number) => string;
    repairedColumn: (name: string, col: number) => string;
    declaredAttack: (attacker: string, target: string) => string;
    activatedPowerArea: (name: string, slot: number) => string;
    activatedHeroSkill: (name: string) => string;
    activatedMapPath: (pathTitle: string) => string;
    discardedCards: (count: number) => string;
    resolvedPrompt: (cardName?: string) => string;
  };
  yourTurn: string;
  opponentTurn: string;
  priorityYours: string;
  priorityOpponent: string;
  sequenceTitle: string;
  sequenceEmpty: string;
  matchLogTitle: string;
  inspectorPlaceholder: string;
  rotateTitle: string;
  rotateHint: string;
  continuePortrait: string;
  victory: string;
  defeat: string;
  draw: string;
  phases: Record<TurnPhase, string>;
  phaseShortLabels: Record<TurnPhase, string>;
  priorityKinds: Record<PriorityWindowKind, string>;
  mapPaths: Record<MapPathId, { title: string; desc: string }>;
  heroMapTitle: string;
  aiHeroMapTitle: string;
  heroMapDescription: string;
  mapHemisphereArk: string;
  mapHemisphereDeck: string;
  mapUsedLabel: string;
  mapReadyLabel: string;
  mapEmptyLabel: string;
  mapLockedLabel: string;
  mapDoubleTurnBadge: string;
  mapAiReadOnlyHint: string;
  prompts: {
    selectColumnInvoke: string;
    selectColumnRepair: string;
    selectPowerSlot: string;
    selectAttackTarget: string;
    selectEffectTarget: string;
    selectFromDeck: string;
    selectFromArk: string;
    selectDiscardCard: string;
    selectArenaTarget: string;
    selectSecondaryOption: string;
    chooseAction: string;
    selectMultiShuffle: string;
    selectIppolitoShuffle: string;
    discardExcess: (count: number) => string;
    eligibleCards: (count: number) => string;
    tapCardToInspect: string;
    searchCardNamePlaceholder: string;
    optionalRerollTitle: (card: string, remaining: number) => string;
    optionalRerollSubtitleOwn: (red: number, blue: number) => string;
    optionalRerollSubtitleOpp: (red: number, blue: number) => string;
    rerollNowBtn: string;
    keepDiceBtn: string;
    reorderTopDeckTitle: (card: string, position: number, total: number) => string;
    reorderTopDeckSubtitle: string;
    addFromArkTitle: (card: string, remaining: number) => string;
    shuffleFromArkTitle: (card: string, remaining: number) => string;
    selectShuffleFromArk: string;
    optionalDrawTitle: (card: string) => string;
    optionalDrawBtn: (count: number) => string;
  };
  winReasons: Record<string, string>;
  arena: {
    colShort: string;
    powerSlot: (slot: number) => string;
    powerSlotInspector: (slot: number) => string;
    deckLabel: (count: number) => string;
    yourDeck: (count: number) => string;
    aiDeck: (count: number) => string;
    arkLabel: (count: number) => string;
    arkCount: (count: number) => string;
    yourArkTitle: (count: number) => string;
    aiArkTitle: (count: number) => string;
    yourMap: (remaining: number) => string;
    aiMap: (remaining: number) => string;
    aiHand: string;
    tapDiceToRoll: string;
    invocationsLeft: (count: number) => string;
    waitingForDiceRoll: string;
    blueDieTooltip: string;
    redDieTooltip: string;
  };
  unplayableReasons: {
    notYourPriority: string;
    rollDiceFirst: string;
    heroWrongPhase: string;
    noInvocationsLeft: string;
    cannotInvokeThisTurn: string;
    redDieLimit: (level: number, red: number) => string;
    heroColumnRule: (prev: number) => string;
    heroLv1ColumnRule: string;
    alignerWindow: string;
    powerUpCondition: string;
    heroAlreadyAttacked: string;
    heroCannotAttack: string;
    arenaCardCondition: string;
    generic: string;
  };
}

export type RawLocaleJson = typeof enJson;

export const RAW_LOCALES: Record<LocaleCode, RawLocaleJson> = {
  en: enJson,
  es: esJson,
  it: itJson
};

function interpolate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_m, key: string) =>
    key in vars ? String(vars[key]) : `{${key}}`
  );
}

function buildMessages(raw: RawLocaleJson): LocaleMessages {
  const callouts = raw.aiCallouts ?? enJson.aiCallouts;
  const prompts = raw.prompts ?? enJson.prompts;
  const arena = raw.arena ?? enJson.arena;
  const unplayable = raw.unplayableReasons ?? enJson.unplayableReasons;
  return {
    ...enJson,
    ...raw,
    tutorialProgress: (done: number, total: number) =>
      interpolate(raw.tutorialProgress ?? enJson.tutorialProgress, { done, total }),
    deckBuilderErrTooFew: (detail: string) =>
      interpolate(raw.deckBuilderErrTooFew ?? enJson.deckBuilderErrTooFew, { detail }),
    deckBuilderErrTooMany: (detail: string) =>
      interpolate(raw.deckBuilderErrTooMany ?? enJson.deckBuilderErrTooMany, { detail }),
    deckBuilderErrTooManyCopies: (detail: string) =>
      interpolate(raw.deckBuilderErrTooManyCopies ?? enJson.deckBuilderErrTooManyCopies, { detail }),
    deckBuilderErrNotOwned: (detail: string) =>
      interpolate(raw.deckBuilderErrNotOwned ?? enJson.deckBuilderErrNotOwned, { detail }),
    deckBuilderWarnMissingLevels: (detail: string) =>
      interpolate(raw.deckBuilderWarnMissingLevels ?? enJson.deckBuilderWarnMissingLevels, { detail }),
    deckBuilderWarnLowLv1: (detail: string) =>
      interpolate(raw.deckBuilderWarnLowLv1 ?? enJson.deckBuilderWarnLowLv1, { detail }),
    marketChampionGateHint: (xp: number) =>
      interpolate(raw.marketChampionGateHint ?? enJson.marketChampionGateHint, { xp }),
    marketDuplicateBadge: (essence: number) =>
      interpolate(raw.marketDuplicateBadge ?? enJson.marketDuplicateBadge, { essence }),
    deckFilterLevelOption: (level: number) =>
      interpolate(raw.deckFilterLevelOption ?? enJson.deckFilterLevelOption, { level }),
    civilizations: { ...enJson.civilizations, ...raw.civilizations },
    aiPacingOptions: { ...enJson.aiPacingOptions, ...raw.aiPacingOptions },
    aiDifficultyOptions: { ...enJson.aiDifficultyOptions, ...raw.aiDifficultyOptions },
    aiDifficultyDescriptions: {
      ...enJson.aiDifficultyDescriptions,
      ...raw.aiDifficultyDescriptions
    },
    phases: { ...enJson.phases, ...raw.phases },
    phaseShortLabels: { ...enJson.phaseShortLabels, ...raw.phaseShortLabels },
    priorityKinds: { ...enJson.priorityKinds, ...raw.priorityKinds },
    mapPaths: { ...enJson.mapPaths, ...raw.mapPaths },
    winReasons: { ...enJson.winReasons, ...raw.winReasons },
    aiCallouts: {
      rolledDice: (red: number, blue: number) => interpolate(callouts.rolledDice, { red, blue }),
      invokedHero: (name: string, level: number | null, col: number) =>
        level !== null
          ? interpolate(callouts.invokedHero, { name, level, col })
          : interpolate(callouts.invokedHeroNoLevel, { name, col }),
      repairedColumn: (name: string, col: number) =>
        interpolate(callouts.repairedColumn, { name, col }),
      declaredAttack: (attacker: string, target: string) =>
        interpolate(callouts.declaredAttack, { attacker, target }),
      activatedPowerArea: (name: string, slot: number) =>
        interpolate(callouts.activatedPowerArea, { name, slot }),
      activatedHeroSkill: (name: string) => interpolate(callouts.activatedHeroSkill, { name }),
      activatedMapPath: (pathTitle: string) =>
        interpolate(callouts.activatedMapPath, { pathTitle }),
      discardedCards: (count: number) => interpolate(callouts.discardedCards, { count }),
      resolvedPrompt: (cardName?: string) =>
        cardName
          ? interpolate(callouts.resolvedPromptCard, { cardName })
          : callouts.resolvedPromptGeneric
    },
    prompts: {
      ...enJson.prompts,
      ...prompts,
      discardExcess: (count: number) => interpolate(prompts.discardExcess, { count }),
      eligibleCards: (count: number) =>
        interpolate(prompts.eligibleCards ?? enJson.prompts.eligibleCards, { count }),
      tapCardToInspect: prompts.tapCardToInspect ?? enJson.prompts.tapCardToInspect,
      searchCardNamePlaceholder:
        prompts.searchCardNamePlaceholder ?? enJson.prompts.searchCardNamePlaceholder,
      optionalRerollTitle: (card: string, remaining: number) =>
        interpolate(prompts.optionalRerollTitle ?? enJson.prompts.optionalRerollTitle, {
          card,
          remaining
        }),
      optionalRerollSubtitleOwn: (red: number, blue: number) =>
        interpolate(prompts.optionalRerollSubtitleOwn ?? enJson.prompts.optionalRerollSubtitleOwn, {
          red,
          blue
        }),
      optionalRerollSubtitleOpp: (red: number, blue: number) =>
        interpolate(prompts.optionalRerollSubtitleOpp ?? enJson.prompts.optionalRerollSubtitleOpp, {
          red,
          blue
        }),
      rerollNowBtn: prompts.rerollNowBtn ?? enJson.prompts.rerollNowBtn,
      keepDiceBtn: prompts.keepDiceBtn ?? enJson.prompts.keepDiceBtn,
      reorderTopDeckTitle: (card: string, position: number, total: number) =>
        interpolate(prompts.reorderTopDeckTitle ?? enJson.prompts.reorderTopDeckTitle, {
          card,
          position,
          total
        }),
      reorderTopDeckSubtitle: prompts.reorderTopDeckSubtitle ?? enJson.prompts.reorderTopDeckSubtitle,
      addFromArkTitle: (card: string, remaining: number) =>
        interpolate(prompts.addFromArkTitle ?? enJson.prompts.addFromArkTitle, { card, remaining }),
      shuffleFromArkTitle: (card: string, remaining: number) =>
        interpolate(prompts.shuffleFromArkTitle ?? enJson.prompts.shuffleFromArkTitle, {
          card,
          remaining
        }),
      selectShuffleFromArk: prompts.selectShuffleFromArk ?? enJson.prompts.selectShuffleFromArk,
      optionalDrawTitle: (card: string) =>
        interpolate(prompts.optionalDrawTitle ?? enJson.prompts.optionalDrawTitle, { card }),
      optionalDrawBtn: (count: number) =>
        interpolate(prompts.optionalDrawBtn ?? enJson.prompts.optionalDrawBtn, { count })
    },
    arena: {
      colShort: arena.colShort ?? enJson.arena.colShort,
      powerSlot: (slot: number) => interpolate(arena.powerSlot ?? enJson.arena.powerSlot, { slot }),
      powerSlotInspector: (slot: number) =>
        interpolate(arena.powerSlotInspector ?? enJson.arena.powerSlotInspector, { slot }),
      deckLabel: (count: number) => interpolate(arena.deckLabel ?? enJson.arena.deckLabel, { count }),
      yourDeck: (count: number) => interpolate(arena.yourDeck ?? enJson.arena.yourDeck, { count }),
      aiDeck: (count: number) => interpolate(arena.aiDeck ?? enJson.arena.aiDeck, { count }),
      arkLabel: (count: number) => interpolate(arena.arkLabel ?? enJson.arena.arkLabel, { count }),
      arkCount: (count: number) => interpolate(arena.arkCount ?? enJson.arena.arkCount, { count }),
      yourArkTitle: (count: number) =>
        interpolate(arena.yourArkTitle ?? enJson.arena.yourArkTitle, { count }),
      aiArkTitle: (count: number) =>
        interpolate(arena.aiArkTitle ?? enJson.arena.aiArkTitle, { count }),
      yourMap: (remaining: number) =>
        interpolate(arena.yourMap ?? enJson.arena.yourMap, { remaining }),
      aiMap: (remaining: number) => interpolate(arena.aiMap ?? enJson.arena.aiMap, { remaining }),
      aiHand: arena.aiHand ?? enJson.arena.aiHand,
      tapDiceToRoll: arena.tapDiceToRoll ?? enJson.arena.tapDiceToRoll,
      invocationsLeft: (count: number) =>
        interpolate(arena.invocationsLeft ?? enJson.arena.invocationsLeft, { count }),
      waitingForDiceRoll: arena.waitingForDiceRoll ?? enJson.arena.waitingForDiceRoll,
      blueDieTooltip: arena.blueDieTooltip ?? enJson.arena.blueDieTooltip,
      redDieTooltip: arena.redDieTooltip ?? enJson.arena.redDieTooltip
    },
    unplayableReasons: {
      notYourPriority: unplayable.notYourPriority ?? enJson.unplayableReasons.notYourPriority,
      rollDiceFirst: unplayable.rollDiceFirst ?? enJson.unplayableReasons.rollDiceFirst,
      heroWrongPhase: unplayable.heroWrongPhase ?? enJson.unplayableReasons.heroWrongPhase,
      noInvocationsLeft: unplayable.noInvocationsLeft ?? enJson.unplayableReasons.noInvocationsLeft,
      cannotInvokeThisTurn: unplayable.cannotInvokeThisTurn ?? enJson.unplayableReasons.cannotInvokeThisTurn,
      redDieLimit: (level: number, red: number) =>
        interpolate(unplayable.redDieLimit ?? enJson.unplayableReasons.redDieLimit, { level, red }),
      heroColumnRule: (prev: number) =>
        interpolate(unplayable.heroColumnRule ?? enJson.unplayableReasons.heroColumnRule, { prev }),
      heroLv1ColumnRule: unplayable.heroLv1ColumnRule ?? enJson.unplayableReasons.heroLv1ColumnRule,
      alignerWindow: unplayable.alignerWindow ?? enJson.unplayableReasons.alignerWindow,
      powerUpCondition: unplayable.powerUpCondition ?? enJson.unplayableReasons.powerUpCondition,
      heroAlreadyAttacked: unplayable.heroAlreadyAttacked ?? enJson.unplayableReasons.heroAlreadyAttacked,
      heroCannotAttack: unplayable.heroCannotAttack ?? enJson.unplayableReasons.heroCannotAttack,
      arenaCardCondition: unplayable.arenaCardCondition ?? enJson.unplayableReasons.arenaCardCondition,
      generic: unplayable.generic ?? enJson.unplayableReasons.generic
    }
  };
}

const MESSAGES_CACHE: Record<LocaleCode, LocaleMessages> = {
  en: buildMessages(enJson),
  es: buildMessages(esJson),
  it: buildMessages(itJson)
};

let activeLocale: LocaleCode = 'en';

export function isValidLocale(value: unknown): value is LocaleCode {
  return value === 'en' || value === 'es' || value === 'it';
}

export function getActiveLocale(): LocaleCode {
  return activeLocale;
}

export function setActiveLocale(locale: LocaleCode): void {
  activeLocale = isValidLocale(locale) ? locale : 'en';
}

export function getMessages(locale?: LocaleCode): LocaleMessages {
  const key = locale && isValidLocale(locale) ? locale : activeLocale;
  return MESSAGES_CACHE[key];
}

export type CardTranslationEntry = { name: string; text: string };
export type CardLocaleMap = Record<string, CardTranslationEntry>;

export const RAW_CARD_LOCALES: Record<LocaleCode, CardLocaleMap> = {
  en: enCardsJson,
  es: esCardsJson,
  it: itCardsJson
};

export function getLocalizedCard(code: string, locale?: LocaleCode): CardTranslationEntry {
  const def = getCardDefinition(code);
  const key = locale && isValidLocale(locale) ? locale : activeLocale;
  if (key === 'en') {
    return { name: def.name, text: def.text };
  }
  const entry = RAW_CARD_LOCALES[key]?.[code];
  return {
    name: entry?.name || def.name,
    text: entry?.text || def.text
  };
}
