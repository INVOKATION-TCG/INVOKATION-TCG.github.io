import type { MapPathId, PriorityWindowKind, TurnPhase } from '@invokation/engine';
import type { AiPacingSpeed } from '../state/user-preferences.js';

export interface LocaleMessages {
  appTitle: string;
  subtitle: string;
  chooseDeck: string;
  aiDeckLabel: string;
  startMatch: string;
  resumeMatch: string;
  newMatch: string;
  surrenderBtn: string;
  rematch: string;
  backToMenu: string;
  optionsTitle: string;
  accessibilityLabel: string;
  accessibilityHint: string;
  bluffLabel: string;
  bluffHint: string;
  aiPacingLabel: string;
  aiPacingHint: string;
  aiPacingOptions: Record<AiPacingSpeed, string>;
  musicVolumeLabel: string;
  sfxVolumeLabel: string;
  holdToAdvanceHint: string;
  rollDice: string;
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
  };
  winReasons: Record<string, string>;
}

export const EN_MESSAGES: LocaleMessages = {
  appTitle: 'INVOKATION™ TCG',
  subtitle: 'Alpha Prototype — Core Rules & 2.5D Arena',
  chooseDeck: 'Choose Your Deck',
  aiDeckLabel: 'AI Opponent Deck',
  startMatch: 'Enter the Arena',
  resumeMatch: 'Resume Match',
  newMatch: 'New Match',
  surrenderBtn: 'Surrender',
  rematch: 'Rematch',
  backToMenu: 'Deck Menu',
  optionsTitle: 'Options',
  accessibilityLabel: 'Accessibility',
  accessibilityHint: 'Highlight playable cards with a distinct glow',
  bluffLabel: 'Bluff Mode',
  bluffHint: 'Pause at empty priority windows',
  aiPacingLabel: 'AI Speed',
  aiPacingHint: 'Pause between consecutive AI actions',
  aiPacingOptions: {
    FAST: 'Fast',
    NORMAL: 'Normal',
    SLOW: 'Slow'
  },
  musicVolumeLabel: 'Music',
  sfxVolumeLabel: 'Sound Effects',
  holdToAdvanceHint: 'Hold to confirm',
  rollDice: 'Roll Dice',
  advancePhase: 'Next Phase',
  passPriority: 'Pass Priority',
  cancel: 'Cancel',
  back: 'Back',
  confirmDiscard: 'Confirm Discard',
  confirmSelection: 'Confirm Selection',
  chooseOptions: 'Choose Options →',
  backToPool: '← Back to Cards',
  viewDeckCards: 'View Deck Cards',
  viewColumnStack: 'View Column Stack',
  devAiHand: 'Dev: AI Hand',
  devAiHandHint: 'Reveal AI hand locally',
  declinePrompt: 'Decline / Skip',
  confirmMultiShuffle: 'Shuffle Selected & Draw',
  confirmIppolitoShuffle: 'Shuffle 2 & Draw 3',
  dragCardUpHint: 'Drag card up to play',
  swipeUpToPlay: 'or drag card up',
  openingRollTitle: 'Opening Roll',
  openingRollRule: 'Lowest total chooses who starts',
  openingRollRolling: 'Rolling dice to decide who starts…',
  openingRollYouWon: 'Lowest sum! Choose who starts:',
  openingRollGoFirst: 'Go First',
  openingRollGoSecond: 'Go Second',
  openingRollAiChoseFirst: 'AI got the lowest total and goes first!',
  close: 'Close',
  aiThinking: 'AI thinking…',
  aiCallouts: {
    rolledDice: (red: number, blue: number) => `AI rolled Red ${red} · Blue ${blue}`,
    invokedHero: (name: string, level: number | null, col: number) =>
      `AI invoked ${name}${level !== null ? ` (Lv${level})` : ''} → Col ${col}`,
    repairedColumn: (name: string, col: number) => `AI repaired Col ${col} with ${name}`,
    declaredAttack: (attacker: string, target: string) => `AI attacks: ${attacker} → ${target}`,
    activatedPowerArea: (name: string, slot: number) => `AI activated ${name} (Slot ${slot})`,
    activatedHeroSkill: (name: string) => `AI activated ${name}'s Skill`,
    activatedMapPath: (pathTitle: string) => `AI used Hero's Map: ${pathTitle}`,
    discardedCards: (count: number) => `AI discarded ${count} card(s)`,
    resolvedPrompt: (cardName?: string) =>
      cardName ? `AI selected ${cardName}` : 'AI resolved trigger'
  },
  yourTurn: 'Your Turn',
  opponentTurn: 'AI Turn',
  priorityYours: 'Your Priority',
  priorityOpponent: 'AI Priority',
  sequenceTitle: 'Activation Sequence (LIFO)',
  sequenceEmpty: 'No active sequence',
  matchLogTitle: 'Match Log',
  inspectorPlaceholder: 'Tap any visible card to inspect its artwork, Force, and English rules text.',
  rotateTitle: 'Rotate to Landscape',
  rotateHint: 'INVOKATION™ Arena is designed for horizontal mobile screens.',
  continuePortrait: 'Continue anyway',
  victory: 'Victory!',
  defeat: 'Defeat',
  draw: 'Draw',
  phases: {
    TURN_0: 'Turn 0 Setup',
    DICE: 'Dice Phase',
    INVOCATION: 'Invocation Phase',
    BATTLE: 'Battle Phase',
    RESPITE: 'Respite Phase',
    END_OF_TURN: 'End of Turn'
  },
  priorityKinds: {
    NONE: 'Open Action',
    PRE_ROLL: 'Pre-Roll Window',
    PHASE_TRANSITION: 'Phase Transition',
    POST_ACTION: 'Response Window',
    PRE_ATTACK: 'Before Attack',
    POST_FALL: 'After Battle Fall',
    TRIGGER_WINDOW: 'Trigger Window',
    DISCARD_TO_LIMIT: 'Hand Limit (>11)'
  },
  mapPaths: {
    WARRIOR: { title: "Warrior's Path", desc: 'Add Lv4 or lower Hero from Deck to Hand' },
    MERCHANT: { title: 'Merchant Path', desc: 'Add Power-up or Aligner from Deck to Hand' },
    HERALD: { title: 'Herald Path', desc: 'Add Hero from Ark to Hand' },
    MAGE: { title: 'Mage Path', desc: 'Add any card from Ark to Hand' }
  },
  heroMapTitle: "The Hero's Map",
  aiHeroMapTitle: "AI Hero's Map",
  heroMapDescription:
    "Warrior's Path: Add a Lv4 or lower Hero from your deck to your hand.\nMerchant Path: Add a Power-up or Aligner card from your deck to your hand.\nHerald Path: Add a Hero from your Ark to your hand.\nMage Path: Add a card from your Ark to your hand.",
  mapHemisphereArk: 'ARK · RECOVERY',
  mapHemisphereDeck: 'DECK · SEARCH',
  mapUsedLabel: 'Sealed',
  mapReadyLabel: 'Ready',
  mapEmptyLabel: 'No targets',
  mapLockedLabel: 'Invocation / Respite only',
  mapDoubleTurnBadge: '0 Columns · 2 Paths this turn',
  mapAiReadOnlyHint: 'Opponent relic status (1 use per path per match)',
  prompts: {
    selectColumnInvoke: 'Tap a highlighted Column to invoke this Hero',
    selectColumnRepair: 'Tap a highlighted Discontinuous Column to repair',
    selectPowerSlot: 'Tap Power Area Slot 1 or Slot 2',
    selectAttackTarget: 'Tap a highlighted Alpha Hero to attack',
    selectEffectTarget: 'Select Target / Option',
    selectFromDeck: 'Choose an eligible card from your Deck',
    selectFromArk: 'Choose an eligible card from the Ark',
    selectDiscardCard: 'Choose a card from your hand to discard',
    selectArenaTarget: 'Choose a target card on the Arena',
    selectSecondaryOption: 'Choose how to apply this effect',
    chooseAction: 'Choose Card Action',
    selectMultiShuffle: 'Select 1 or more cards from your hand to shuffle into your Deck and draw the same amount',
    selectIppolitoShuffle: 'Select 2 "Gladiator" cards from your hand (including Magnus Ippolito) to shuffle into your Deck and draw 3',
    discardExcess: (count: number) => `End of Turn Hand Limit: Discard ${count} card(s) down to 11`
  },
  winReasons: {
    LV8_COLUMN: 'Completed a continuous Lv1 → Lv8 Column of Invocation!',
    DECK_OUT: 'A Challenger could not draw from an empty Deck.',
    SIMULTANEOUS_DRAW: 'Both Challengers satisfied a decisive condition simultaneously.',
    SURRENDER: 'A Challenger surrendered the match.'
  }
};
