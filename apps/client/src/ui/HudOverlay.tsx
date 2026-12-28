import { type AiDifficultyProfile, type TurnPhase } from '@invokation/engine';
import { useEffect, useRef, useState } from 'preact/hooks';
import { getAvatarAssetUrl } from '../arena/assets.js';
import { soundManager } from '../audio/sound-manager.js';
import { getAiAvatarForDeck, getAvatarById } from '../config/avatars.js';
import { getAiSpeechQuip } from '../config/ai-speech.js';
import {
  getMirrorChallengeById,
  getNextMirrorChallengeId
} from '../config/mirror-challenges.js';
import {
  getNextTutorialScenarioId,
  getTutorialAssistStep,
  getTutorialScenarioById
} from '../config/tutorial-scenarios.js';
import {
  LOCALE_LABELS,
  SUPPORTED_LOCALES,
  getLocalizedCard,
  getMessages,
  type LocaleMessages
} from '../i18n/index.js';
import type { ClientSnapshot, MatchController } from '../state/types.js';
import type { AiPacingSpeed } from '../state/user-preferences.js';
import { HoldToConfirmButton } from './HoldToConfirmButton.js';
import { SwipeUpHint } from './SwipeUpHint.js';

const PHASE_RAIL_ORDER: TurnPhase[] = [
  'DICE',
  'INVOCATION',
  'BATTLE',
  'RESPITE',
  'END_OF_TURN'
];

const NEXT_RAIL_PHASE: Record<TurnPhase, TurnPhase> = {
  TURN_0: 'DICE',
  DICE: 'INVOCATION',
  INVOCATION: 'BATTLE',
  BATTLE: 'RESPITE',
  RESPITE: 'END_OF_TURN',
  END_OF_TURN: 'DICE'
};

interface HudOverlayProps {
  snapshot: ClientSnapshot;
  controller: MatchController;
}

interface StingerState {
  id: number;
  kind: 'turn' | 'phase';
  tone: 'human' | 'ai';
  kicker: string;
  title: string;
  subtitle: string;
}

export function HudOverlay({ snapshot, controller }: HudOverlayProps) {
  const [logOpen, setLogOpen] = useState(false);
  const [mirrorHintOpen, setMirrorHintOpen] = useState(false);
  const [replayCopied, setReplayCopied] = useState(false);
  const [musicVolume, setMusicVolume] = useState(() => Math.round(soundManager.getMusicVolume() * 100));
  const [sfxVolume, setSfxVolume] = useState(() => Math.round(soundManager.getSfxVolume() * 100));
  const [stinger, setStinger] = useState<StingerState | null>(null);
  const [openingRollSettled, setOpeningRollSettled] = useState(false);
  const [tumbleVals, setTumbleVals] = useState<{ p1: [number, number]; p2: [number, number] }>({
    p1: [2, 5],
    p2: [4, 1]
  });
  const settingsPopoverRef = useRef<HTMLDivElement>(null);
  const prevTurnPhaseRef = useRef<{ turn: number; player: string; phase: TurnPhase } | null>(null);
  const stingerSeqRef = useRef(0);
  const view = snapshot.humanView;

  useEffect(() => {
    if (!snapshot.errorMessage) return;
    const clearTimer = window.setTimeout(() => {
      controller.clearError();
    }, 2000);
    return () => {
      window.clearTimeout(clearTimer);
    };
  }, [snapshot.errorMessage, controller]);

  useEffect(() => {
    if (!snapshot.openingIntroActive || !view?.openingRoll) {
      const prefersReduced =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    if (prefersReduced) {
      setOpeningRollSettled(true);
      return;
    }
    setOpeningRollSettled(false);
      return;
    }
    const prefersReduced =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    if (prefersReduced) {
      setOpeningRollSettled(true);
      return;
    }
    setOpeningRollSettled(false);
    soundManager.play('sfx-dice-roll');
    let step = 0;
    const iv = window.setInterval(() => {
      step++;
      setTumbleVals({
        p1: [((step * 3 + 1) % 6) + 1, ((step * 5 + 2) % 6) + 1],
        p2: [((step * 2 + 4) % 6) + 1, ((step * 7 + 3) % 6) + 1]
      });
    }, 85);
    const settleTimer = window.setTimeout(() => {
      window.clearInterval(iv);
      setOpeningRollSettled(true);
    }, 1250);
    return () => {
      window.clearInterval(iv);
      window.clearTimeout(settleTimer);
    };
  }, [snapshot.openingIntroActive, snapshot.matchSessionId, Boolean(view?.openingRoll)]);

  useEffect(() => {
    if (!view) {
      prevTurnPhaseRef.current = null;
      setStinger(null);
      return;
    }

    const prev = prevTurnPhaseRef.current;
    const turnChanged =
      !prev || prev.turn !== view.turnNumber || prev.player !== view.turnPlayer;
    const phaseChanged = !prev || prev.phase !== view.phase;

    prevTurnPhaseRef.current = {
      turn: view.turnNumber,
      player: view.turnPlayer,
      phase: view.phase
    };

    if (snapshot.openingIntroActive) {
      setStinger(null);
      return;
    }

    if (!turnChanged && !phaseChanged) return;

    const t = getMessages(snapshot.locale);
    const tone = view.turnPlayer === 'p1' ? 'human' : 'ai';
    const turnLabel = view.turnPlayer === 'p1' ? t.yourTurn : t.opponentTurn;
    const phaseLabel = t.phases[view.phase];

    const nextStinger: StingerState = turnChanged
      ? {
          id: ++stingerSeqRef.current,
          kind: 'turn',
          tone,
          kicker: `TURN ${view.turnNumber}`,
          title: turnLabel.toUpperCase(),
          subtitle: phaseLabel
        }
      : {
          id: ++stingerSeqRef.current,
          kind: 'phase',
          tone,
          kicker: `TURN ${view.turnNumber} · ${turnLabel.toUpperCase()}`,
          title: phaseLabel.toUpperCase(),
          subtitle: ''
        };

    setStinger(nextStinger);
    const timer = window.setTimeout(() => {
      setStinger((curr) => (curr?.id === nextStinger.id ? null : curr));
    }, 1250);

    return () => window.clearTimeout(timer);
  }, [view?.turnNumber, view?.turnPlayer, view?.phase]);

  if (!view) return null;

  const t = getMessages(snapshot.locale);
  const hideSettingsPopover = () => {
    const el = settingsPopoverRef.current as (HTMLDivElement & { hidePopover?: () => void }) | null;
    el?.hidePopover?.();
  };

  const canRoll = snapshot.humanLegalMoves.some((d) => d.move.type === 'ROLL_DICE');
  const canAdvance = snapshot.humanLegalMoves.some((d) => d.move.type === 'ADVANCE_PHASE');
  const canPass = snapshot.humanLegalMoves.some((d) => d.move.type === 'PASS_PRIORITY');

  const priorityActive = view.priority.kind !== 'NONE';
  const promptBanner = getSelectionBanner(snapshot, t);
  const nextPhase = NEXT_RAIL_PHASE[view.phase];

  const handSet = new Set(view.self.hand);
  const playableHandCardIds = new Set<string>();
  for (const d of snapshot.humanLegalMoves) {
    const m = d.move;
    if (
      (m.type === 'INVOKE_HERO' ||
        m.type === 'REPAIR_COLUMN' ||
        m.type === 'ACTIVATE_HERO_SKILL' ||
        m.type === 'ACTIVATE_POWER_AREA_CARD') &&
      handSet.has(m.cardInstanceId)
    ) {
      playableHandCardIds.add(m.cardInstanceId);
    }
  }
  const activeHandOrSelectedCardId =
    snapshot.inspectedCardId ??
    snapshot.hoveredCardId ??
    (snapshot.selection.kind === 'CHOOSE_CARD_ACTION' ||
    snapshot.selection.kind === 'SELECT_COLUMN' ||
    snapshot.selection.kind === 'SELECT_POWER_SLOT' ||
    snapshot.selection.kind === 'SELECT_MULTI_CARDS' ||
    snapshot.selection.kind === 'SELECT_EFFECT_TARGET'
      ? snapshot.selection.cardInstanceId
      : snapshot.selection.kind === 'SELECT_ATTACK_TARGET'
        ? snapshot.selection.attackerInstanceId
        : null);
  const showHandDragHint =
    !snapshot.hasUsedDragPlay &&
    !snapshot.inspectedMap &&
    !snapshot.aiThinking &&
    Boolean(activeHandOrSelectedCardId && playableHandCardIds.has(activeHandOrSelectedCardId));

  const playerAvatar = getAvatarById(snapshot.selectedPlayerAvatarId);
  const activeTutorial = snapshot.activeTutorialId
    ? getTutorialScenarioById(snapshot.activeTutorialId)
    : null;
  const activeMirror = snapshot.activeMirrorChallengeId
    ? getMirrorChallengeById(snapshot.activeMirrorChallengeId)
    : null;
  const aiAvatar = activeTutorial
    ? getAvatarById('tree_guardian')
    : activeMirror
      ? getAvatarById('demian')
      : getAiAvatarForDeck(snapshot.selectedAiDeckId);
  const nextTutorialId = activeTutorial
    ? getNextTutorialScenarioId(activeTutorial.id)
    : null;
  const nextMirrorId = activeMirror ? getNextMirrorChallengeId(activeMirror.id) : null;
  const isQuickMatchDuel =
    !snapshot.activeTutorialId &&
    !snapshot.activeCampaignEncounterId &&
    !snapshot.activeMirrorChallengeId &&
    !snapshot.activeRoguelikeNodeId;
  const tutorialAssist =
    activeTutorial && !snapshot.activeTutorialCompleted
      ? getTutorialAssistStep(
          activeTutorial.id,
          view,
          snapshot.humanLegalMoves,
          snapshot.selection,
          snapshot.locale
        )
      : null;
  const activeSpotlightKind =
    snapshot.tutorialHintOpen && tutorialAssist?.spotlight
      ? tutorialAssist.spotlight.kind
      : null;

  return (
    <>
      <header class="hud-top-bar">
        <div class="hud-left-cluster">
          <div
            class={`hud-avatar-medallion is-human ${view.turnPlayer === 'p1' ? 'is-active-turn' : ''}`}
            title={playerAvatar.name[snapshot.locale]}
          >
            <img
              src={getAvatarAssetUrl(playerAvatar.squareFile)}
              alt={playerAvatar.name[snapshot.locale]}
            />
          </div>

          <div class="hud-pill turn-pill">
            <strong>T{view.turnNumber}</strong>
            <span>{view.turnPlayer === 'p1' ? t.yourTurn : t.opponentTurn}</span>
            <span class="phase-tag">{t.phases[view.phase]}</span>
          </div>

          {snapshot.playMode === 'DEV' && (
            <span class="dev-sandbox-badge">{t.playModeBadgeDev}</span>
          )}

          <div class={`hud-pill priority-pill ${view.priority.holder === 'p1' ? 'is-human' : 'is-ai'}`}>
            {snapshot.aiThinking
              ? t.aiThinking
              : priorityActive
                ? `${view.priority.holder === 'p1' ? t.priorityYours : t.priorityOpponent}: ${t.priorityKinds[view.priority.kind]}`
                : t.yourTurn}
          </div>

          <div class="hud-ai-avatar-anchor">
            <div
              class={`hud-avatar-medallion is-ai ${view.turnPlayer === 'p2' ? 'is-active-turn' : ''}`}
              title={
                isQuickMatchDuel
                  ? `${aiAvatar.name[snapshot.locale]} · ${t.aiDifficultyOptions[snapshot.aiDifficulty]}`
                  : aiAvatar.name[snapshot.locale]
              }
            >
              <img
                src={getAvatarAssetUrl(aiAvatar.squareFile)}
                alt={aiAvatar.name[snapshot.locale]}
              />
            </div>

            {!snapshot.openingIntroActive && snapshot.aiCallout && (
              <div
                key={snapshot.aiCallout.seq}
                class={`ai-speech-bubble is-${snapshot.aiCallout.kind}`}
                role="status"
                aria-live="polite"
              >
                <span class="ai-speech-bubble-quip">
                  “{getAiSpeechQuip(aiAvatar.id, snapshot.aiCallout.kind, snapshot.locale)}”
                </span>
                <span class="ai-speech-bubble-detail">{snapshot.aiCallout.text}</span>
              </div>
            )}
          </div>
        </div>

        <div class="hud-controls">
          <button type="button" class="ghost-btn" onClick={() => setLogOpen((v) => !v)}>
            Log ({snapshot.log.length})
          </button>

          <button
            type="button"
            class="icon-btn settings-gear-btn"
            {...({ popovertarget: 'hud-settings-panel' } as Record<string, unknown>)}
            aria-label={t.optionsTitle}
            title={t.optionsTitle}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
          </button>

          <div
            ref={settingsPopoverRef}
            id="hud-settings-panel"
            {...({ popover: 'auto' } as Record<string, unknown>)}
            class="settings-popover"
            aria-label={t.optionsTitle}
          >
            <div class="settings-popover-header">
              <strong>{t.optionsTitle}</strong>
            </div>

            <div class="settings-pacing-row">
              <div class="settings-switch-copy">
                <strong>{t.languageLabel}</strong>
                <small>{t.languageHint}</small>
              </div>
              <div class="ai-pacing-group" role="group" aria-label={t.languageLabel}>
                {SUPPORTED_LOCALES.map((loc) => (
                  <button
                    key={loc}
                    type="button"
                    class={`ai-pacing-btn ${snapshot.locale === loc ? 'is-active' : ''}`}
                    aria-pressed={snapshot.locale === loc}
                    onClick={() => controller.setLocale(loc)}
                  >
                    {LOCALE_LABELS[loc]}
                  </button>
                ))}
              </div>
            </div>

            <label class="settings-switch-row">
              <span class="settings-switch-copy">
                <strong>{t.accessibilityLabel}</strong>
                <small>{t.accessibilityHint}</small>
              </span>
              <input
                type="checkbox"
                {...({ switch: '' } as Record<string, unknown>)}
                class="ui-switch"
                checked={snapshot.accessibilityEnabled}
                onChange={() => controller.toggleAccessibilityMode()}
              />
            </label>

            <label class="settings-switch-row">
              <span class="settings-switch-copy">
                <strong>{t.animationsLabel}</strong>
                <small>{t.animationsHint}</small>
              </span>
              <input
                type="checkbox"
                {...({ switch: '' } as Record<string, unknown>)}
                class="ui-switch"
                checked={snapshot.animationsEnabled}
                onChange={() => controller.toggleAnimations()}
              />
            </label>

            <label class="settings-switch-row">
              <span class="settings-switch-copy">
                <strong>{t.bluffLabel}</strong>
                <small>{t.bluffHint}</small>
              </span>
              <input
                type="checkbox"
                {...({ switch: '' } as Record<string, unknown>)}
                class="ui-switch"
                checked={snapshot.bluffEnabled}
                onChange={() => controller.toggleBluffMode()}
              />
            </label>

            <label class="settings-switch-row">
              <span class="settings-switch-copy">
                <strong>{t.dialogueSkipSeen}</strong>
                <small>{t.dialogueSkipSeenHint}</small>
              </span>
              <input
                type="checkbox"
                {...({ switch: '' } as Record<string, unknown>)}
                class="ui-switch"
                checked={snapshot.skipSeenDialogues}
                onChange={(e) => controller.setSkipSeenDialogues(e.currentTarget.checked)}
              />
            </label>

            <div class="settings-pacing-row">
              <div class="settings-switch-copy">
                <strong>{t.aiPacingLabel}</strong>
                <small>{t.aiPacingHint}</small>
              </div>
              <div class="ai-pacing-group" role="group" aria-label={t.aiPacingLabel}>
                {(['FAST', 'NORMAL', 'SLOW'] as const).map((speed: AiPacingSpeed) => (
                  <button
                    key={speed}
                    type="button"
                    class={`ai-pacing-btn ${snapshot.aiPacing === speed ? 'is-active' : ''}`}
                    aria-pressed={snapshot.aiPacing === speed}
                    onClick={() => controller.setAiPacing(speed)}
                  >
                    {t.aiPacingOptions[speed]}
                  </button>
                ))}
              </div>
            </div>

            {isQuickMatchDuel && (
              <div class="settings-pacing-row is-stacked">
                <div class="settings-switch-copy">
                  <strong>{t.aiDifficultyLabel}</strong>
                  <small>{t.aiDifficultyDescriptions[snapshot.aiDifficulty]}</small>
                </div>
                <div class="ai-pacing-group" role="group" aria-label={t.aiDifficultyLabel}>
                  {(['STANDARD', 'VETERAN', 'CHAMPION'] as const).map(
                    (profile: AiDifficultyProfile) => (
                      <button
                        key={profile}
                        type="button"
                        class={`ai-pacing-btn ${
                          snapshot.aiDifficulty === profile ? 'is-active' : ''
                        }`}
                        aria-pressed={snapshot.aiDifficulty === profile}
                        onClick={() => controller.setAiDifficulty(profile)}
                      >
                        {t.aiDifficultyOptions[profile]}
                      </button>
                    )
                  )}
                </div>
              </div>
            )}

            <div class="settings-range-group">
              <div class="settings-range-row">
                <div class="settings-range-head">
                  <label for="hud-music-volume">{t.musicVolumeLabel}</label>
                  <output for="hud-music-volume" class="settings-range-value">{musicVolume}%</output>
                </div>
                <input
                  id="hud-music-volume"
                  type="range"
                  class="ui-range"
                  min={0}
                  max={100}
                  step={1}
                  value={musicVolume}
                  aria-valuetext={`${musicVolume}%`}
                  style={{
                    '--attr-min': '0',
                    '--attr-max': '100',
                    '--control-value': String(musicVolume)
                  } as Record<string, string>}
                  onInput={(event) => {
                    const nextPct = Number((event.currentTarget as HTMLInputElement).value);
                    setMusicVolume(nextPct);
                    soundManager.setMusicVolume(nextPct / 100);
                  }}
                />
              </div>

              <div class="settings-range-row">
                <div class="settings-range-head">
                  <label for="hud-sfx-volume">{t.sfxVolumeLabel}</label>
                  <output for="hud-sfx-volume" class="settings-range-value">{sfxVolume}%</output>
                </div>
                <input
                  id="hud-sfx-volume"
                  type="range"
                  class="ui-range"
                  min={0}
                  max={100}
                  step={1}
                  value={sfxVolume}
                  aria-valuetext={`${sfxVolume}%`}
                  style={{
                    '--attr-min': '0',
                    '--attr-max': '100',
                    '--control-value': String(sfxVolume)
                  } as Record<string, string>}
                  onInput={(event) => {
                    const nextPct = Number((event.currentTarget as HTMLInputElement).value);
                    setSfxVolume(nextPct);
                    soundManager.setSfxVolume(nextPct / 100);
                  }}
                  onChange={() => {
                    if (soundManager.getSfxVolume() > 0) {
                      soundManager.play('sfx-card-tap');
                    }
                  }}
                />
              </div>
            </div>

            {snapshot.playMode === 'DEV' && (
              <>
                <label class="settings-switch-row">
                  <span class="settings-switch-copy">
                    <strong>{t.devAiHand}</strong>
                    <small>{t.devAiHandHint}</small>
                  </span>
                  <input
                    type="checkbox"
                    {...({ switch: '' } as Record<string, unknown>)}
                    class="ui-switch"
                    checked={snapshot.devRevealAiHand}
                    onChange={() => controller.toggleDevRevealAiHand()}
                  />
                </label>

                {snapshot.devRevealAiHand && (
                  <button
                    type="button"
                    class="ghost-btn settings-action-btn"
                    onClick={() => {
                      hideSettingsPopover();
                      controller.openDevAiHandModal();
                    }}
                  >
                    Inspect AI Cards ({snapshot.devAiHandIds.length})
                  </button>
                )}
              </>
            )}

            <button
              type="button"
              class="ghost-btn settings-action-btn"
              onClick={() => {
                const json = controller.exportMatchReplay();
                if (!json) return;
                void navigator.clipboard?.writeText?.(json).catch(() => {});
                try {
                  const blob = new Blob([json], { type: 'application/json' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `invokation-replay-t${view.turnNumber}.json`;
                  a.click();
                  URL.revokeObjectURL(url);
                } catch {
                  // Native shell may not support blob anchor downloads; clipboard still works
                }
                setReplayCopied(true);
                window.setTimeout(() => setReplayCopied(false), 2000);
              }}
            >
              {replayCopied ? t.exportReplayCopied : t.exportReplay}
            </button>

            <hr class="settings-divider" />

            <HoldToConfirmButton
              className="danger-btn settings-action-btn"
              holdMs={650}
              ariaLabel="Hold to surrender the match"
              onConfirm={() => {
                hideSettingsPopover();
                controller.surrender();
              }}
            >
              <span>{t.surrenderBtn}</span>
            </HoldToConfirmButton>

            <button
              type="button"
              class="ghost-btn settings-action-btn"
              onClick={() => {
                hideSettingsPopover();
                controller.returnToMenu();
              }}
            >
              {t.backToMenu}
            </button>
          </div>
        </div>
      </header>

      <nav class="phase-rail" aria-label="Turn Phases">
        <ol class="phase-rail-list">
          {PHASE_RAIL_ORDER.map((phaseId) => {
            const isCurrent = view.phase === phaseId;
            const isNextLegal =
              canAdvance && !snapshot.aiThinking && NEXT_RAIL_PHASE[view.phase] === phaseId;
            const shortLabel = t.phaseShortLabels[phaseId];
            return (
              <li
                key={phaseId}
                class={`phase-rail-item ${isCurrent ? 'is-current' : ''} ${isNextLegal ? 'is-next' : ''}`}
                aria-current={isCurrent ? 'step' : undefined}
              >
                {isNextLegal ? (
                  <HoldToConfirmButton
                    className={`phase-rail-btn ${
                      activeSpotlightKind === 'ADVANCE_PHASE' ? 'is-tutorial-spotlight' : ''
                    }`}
                    holdMs={550}
                    title={`Hold to advance to ${t.phases[phaseId]}`}
                    ariaLabel={`Hold to advance to ${t.phases[phaseId]}`}
                    onConfirm={() => controller.advancePhase()}
                  >
                    <span class="phase-dot" aria-hidden="true" />
                    <span>{shortLabel}</span>
                    <small aria-hidden="true">›</small>
                  </HoldToConfirmButton>
                ) : (
                  <span class="phase-rail-label">
                    <span class="phase-dot" aria-hidden="true" />
                    <span>{shortLabel}</span>
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </nav>

      {promptBanner && (
        <div class="selection-banner">
          <span>{promptBanner}</span>
          {snapshot.selection.kind !== 'DISCARD_TO_LIMIT' && snapshot.selection.kind !== 'IDLE' && (
            <button type="button" class="ghost-btn" onClick={() => controller.cancelSelection()}>
              {t.cancel}
            </button>
          )}
        </div>
      )}

      {snapshot.errorMessage && (
        <div key={snapshot.errorMessage} class="error-toast" role="status">
          <span>{snapshot.errorMessage}</span>
        </div>
      )}

      {view.sequence.active && (
        <aside class="sequence-panel" aria-label={t.sequenceTitle}>
          <h4>{t.sequenceTitle}</h4>
          <ol class="sequence-list">
            {[...view.sequence.entries].reverse().map((entry, idx) => {
              const inst = view.visibleCards[entry.sourceInstanceId];
              const name = inst ? getLocalizedCard(inst.definitionCode, snapshot.locale).name : entry.kind;
              return (
                <li key={entry.id} class={entry.negated ? 'is-negated' : ''}>
                  <span class="seq-order">#{view.sequence.entries.length - idx}</span>
                  <span>{name}</span>
                  <small>{entry.activatingPlayerId === 'p1' ? 'You' : 'AI'}</small>
                </li>
              );
            })}
          </ol>
        </aside>
      )}

      {logOpen && (
        <aside class="log-drawer" aria-label={t.matchLogTitle}>
          <div class="drawer-header">
            <h4>{t.matchLogTitle}</h4>
            <button type="button" class="icon-btn" onClick={() => setLogOpen(false)}>
              ✕
            </button>
          </div>
          <ul class="log-list">
            {[...snapshot.log].reverse().map((entry) => (
              <li key={entry.seq} class={`log-${entry.actor.toLowerCase()}`}>
                <span class="log-turn">T{entry.turn}</span>
                <span>{entry.text}</span>
              </li>
            ))}
          </ul>
        </aside>
      )}

      <div class="hud-action-dock">
        {canRoll && (
          <button
            type="button"
            class={`primary-btn ${activeSpotlightKind === 'ROLL_DICE' ? 'is-tutorial-spotlight' : ''}`}
            onClick={() => controller.rollDice()}
          >
            {view.dice.rerollPending ? t.rerollDice : t.rollDice}
          </button>
        )}
        {canPass && (
          <button
            type="button"
            class={`accent-btn ${activeSpotlightKind === 'PASS_PRIORITY' ? 'is-tutorial-spotlight' : ''}`}
            onClick={() => controller.passPriority()}
          >
            {t.passPriority}
          </button>
        )}
        {canAdvance && (
          <HoldToConfirmButton
            className={`primary-btn dock-hold-btn ${
              activeSpotlightKind === 'ADVANCE_PHASE' ? 'is-tutorial-spotlight' : ''
            }`}
            holdMs={550}
            ariaLabel={`Hold to advance to ${t.phases[nextPhase]}`}
            onConfirm={() => controller.advancePhase()}
          >
            <span>{t.advancePhase}</span>
          </HoldToConfirmButton>
        )}
      </div>

      {showHandDragHint && (
        <SwipeUpHint variant="hand" label={t.dragCardUpHint} />
      )}

      {snapshot.openingIntroActive && view.openingRoll && (
        <div
          class={`opening-roll-overlay ${
            openingRollSettled && view.phase === 'TURN_0' && view.openingRoll.winner === 'p1'
              ? 'is-interactive'
              : ''
          }`}
          role={
            openingRollSettled && view.phase === 'TURN_0' && view.openingRoll.winner === 'p1'
              ? 'dialog'
              : 'status'
          }
          aria-live="polite"
        >
          <div class="opening-roll-card">
            <span class="opening-roll-kicker">
              {t.openingRollTitle} · {t.openingRollRule}
            </span>
            <div class="opening-roll-duel">
              <div
                class={`opening-roll-side is-human ${
                  openingRollSettled && view.openingRoll.winner === 'p1' ? 'is-winner' : ''
                }`}
              >
                <span class="opening-roll-who">YOU</span>
                <div class="opening-dice-pair">
                  <span class={`opening-die is-blue ${openingRollSettled ? 'is-settled' : 'is-rolling'}`}>
                    {openingRollSettled ? view.openingRoll.p1[0] : tumbleVals.p1[0]}
                  </span>
                  <span class={`opening-die is-red ${openingRollSettled ? 'is-settled' : 'is-rolling'}`}>
                    {openingRollSettled ? view.openingRoll.p1[1] : tumbleVals.p1[1]}
                  </span>
                </div>
                <strong class="opening-roll-sum">
                  {openingRollSettled
                    ? `= ${view.openingRoll.p1[0] + view.openingRoll.p1[1]}`
                    : '…'}
                </strong>
              </div>

              <span class="opening-roll-vs" aria-hidden="true">VS</span>

              <div
                class={`opening-roll-side is-ai ${
                  openingRollSettled && view.openingRoll.winner === 'p2' ? 'is-winner' : ''
                }`}
              >
                <span class="opening-roll-who">AI</span>
                <div class="opening-dice-pair">
                  <span class={`opening-die is-blue ${openingRollSettled ? 'is-settled' : 'is-rolling'}`}>
                    {openingRollSettled ? view.openingRoll.p2[0] : tumbleVals.p2[0]}
                  </span>
                  <span class={`opening-die is-red ${openingRollSettled ? 'is-settled' : 'is-rolling'}`}>
                    {openingRollSettled ? view.openingRoll.p2[1] : tumbleVals.p2[1]}
                  </span>
                </div>
                <strong class="opening-roll-sum">
                  {openingRollSettled
                    ? `= ${view.openingRoll.p2[0] + view.openingRoll.p2[1]}`
                    : '…'}
                </strong>
              </div>
            </div>
            <div
              class={`opening-roll-verdict ${
                openingRollSettled
                  ? view.openingRoll.winner === 'p1'
                    ? 'is-human'
                    : 'is-ai'
                  : 'is-pending'
              }`}
            >
              {openingRollSettled
                ? view.openingRoll.winner === 'p1'
                  ? t.openingRollYouWon
                  : t.openingRollAiChoseFirst
                : t.openingRollRolling}
            </div>
            {openingRollSettled &&
              view.phase === 'TURN_0' &&
              view.openingRoll.winner === 'p1' && (
                <div class="opening-roll-actions">
                  <button
                    type="button"
                    class="primary-btn"
                    onClick={() => controller.chooseFirstPlayer('p1')}
                  >
                    {t.openingRollGoFirst}
                  </button>
                  <button
                    type="button"
                    class="secondary-btn"
                    onClick={() => controller.chooseFirstPlayer('p2')}
                  >
                    {t.openingRollGoSecond}
                  </button>
                </div>
              )}
          </div>
        </div>
      )}

      {activeTutorial && !snapshot.activeDialogue && (
        <aside
          class={`tutorial-coach-bar ${snapshot.activeTutorialCompleted ? 'is-complete' : ''} ${
            snapshot.tutorialHintOpen ? 'is-hint-open' : ''
          }`}
          aria-label={t.tutorialObjectiveLabel}
        >
          <div class="tutorial-coach-header">
            <img
              src={getAvatarAssetUrl(aiAvatar.squareFile)}
              alt={aiAvatar.name[snapshot.locale]}
              class="tutorial-coach-avatar"
            />
            <div class="tutorial-coach-titles">
              <small>
                {t.tutorialObjectiveLabel} · {String(activeTutorial.stepNumber).padStart(2, '0')}
                {tutorialAssist
                  ? ` · ${tutorialAssist.stepIndex}/${tutorialAssist.totalSteps}`
                  : ''}
              </small>
              <strong>{activeTutorial.title[snapshot.locale]}</strong>
            </div>
            <div class="tutorial-coach-actions">
              {!snapshot.activeTutorialCompleted && (
                <button
                  type="button"
                  class={`ghost-btn tutorial-hint-btn ${snapshot.tutorialHintOpen ? 'is-active' : ''}`}
                  aria-pressed={snapshot.tutorialHintOpen}
                  onClick={() => controller.toggleTutorialHint()}
                >
                  {t.tutorialHintToggle}
                </button>
              )}
              <button
                type="button"
                class="ghost-btn tutorial-hint-btn"
                onClick={() =>
                  controller.startTutorialScenario(activeTutorial.id, { skipDialogue: true })
                }
              >
                {t.tutorialRetryBtn}
              </button>
            </div>
          </div>

          <p class="tutorial-coach-objective">
            {activeTutorial.objective[snapshot.locale]}
          </p>

          {snapshot.tutorialHintOpen && tutorialAssist && !snapshot.activeTutorialCompleted && (
            <div class="tutorial-assist-callout" role="status" aria-live="polite">
              <span class="tutorial-assist-kicker">
                {t.tutorialStepProgressLabel} ({tutorialAssist.stepIndex}/{tutorialAssist.totalSteps})
              </span>
              <p class="tutorial-assist-step">{tutorialAssist.instruction}</p>
              <p class="tutorial-coach-hint">{activeTutorial.hint[snapshot.locale]}</p>
            </div>
          )}

          {snapshot.activeTutorialCompleted && (
            <div class="tutorial-coach-complete">
              <div class="tutorial-coach-complete-badges">
                <span class="tutorial-done-badge">✓ {t.tutorialCompleteTitle}</span>
                {snapshot.lastMatchRewards && snapshot.lastMatchRewards.xpGained > 0 && (
                  <span class="tutorial-bonus-badge">
                    +{snapshot.lastMatchRewards.xpGained} {t.gardenXpLabel} · +
                    {snapshot.lastMatchRewards.aureasGained} {t.gardenAureasLabel}
                  </span>
                )}
              </div>
              <div class="tutorial-coach-complete-actions">
                {nextTutorialId && (
                  <button
                    type="button"
                    class="primary-btn"
                    onClick={() => controller.startTutorialScenario(nextTutorialId)}
                  >
                    {t.tutorialNextLesson} →
                  </button>
                )}
                <button
                  type="button"
                  class="ghost-btn"
                  onClick={() => controller.returnToMenu()}
                >
                  {t.tutorialBackToHub}
                </button>
              </div>
            </div>
          )}
        </aside>
      )}

      {activeMirror && !snapshot.activeDialogue && (
        <aside
          class={`tutorial-coach-bar is-mirror ${snapshot.activeMirrorChallengeSolved ? 'is-complete' : ''}`}
          aria-label={t.mirrorCoachLabel}
        >
          <div class="tutorial-coach-header">
            <img
              src={getAvatarAssetUrl(aiAvatar.squareFile)}
              alt={aiAvatar.name[snapshot.locale]}
              class="tutorial-coach-avatar"
            />
            <div class="tutorial-coach-titles">
              <small>
                {t.mirrorCoachLabel} · 0{activeMirror.stepNumber}
              </small>
              <strong>{activeMirror.title[snapshot.locale]}</strong>
            </div>
            <button
              type="button"
              class="ghost-btn tutorial-hint-btn"
              onClick={() => controller.startMirrorChallenge(activeMirror.id)}
            >
              {t.mirrorResetBtn}
            </button>
            <button
              type="button"
              class="ghost-btn tutorial-hint-btn"
              onClick={() => setMirrorHintOpen((prev) => !prev)}
            >
              {t.tutorialHintToggle}
            </button>
          </div>

          <p class="tutorial-coach-objective">{activeMirror.objective[snapshot.locale]}</p>

          {mirrorHintOpen && (
            <p class="tutorial-coach-hint">{activeMirror.hint[snapshot.locale]}</p>
          )}

          {snapshot.activeMirrorChallengeSolved && (
            <div class="tutorial-coach-complete">
              <span class="tutorial-done-badge">✓ {t.mirrorSolvedTitle}</span>
              <div class="tutorial-coach-complete-actions">
                {nextMirrorId && (
                  <button
                    type="button"
                    class="primary-btn"
                    onClick={() => {
                      setMirrorHintOpen(false);
                      controller.startMirrorChallenge(nextMirrorId);
                    }}
                  >
                    {t.mirrorNextBtn} →
                  </button>
                )}
                <button
                  type="button"
                  class="ghost-btn"
                  onClick={() => controller.returnToMenu()}
                >
                  {t.backToMenu}
                </button>
              </div>
            </div>
          )}
        </aside>
      )}

      {stinger && (
        <div
          key={stinger.id}
          class={`phase-stinger-overlay is-${stinger.tone} is-${stinger.kind}`}
          role="status"
          aria-live="polite"
        >
          <div class="phase-stinger-ribbon">
            <span class="phase-stinger-kicker">{stinger.kicker}</span>
            <strong class="phase-stinger-title">{stinger.title}</strong>
            {stinger.subtitle && <span class="phase-stinger-sub">{stinger.subtitle}</span>}
          </div>
        </div>
      )}
    </>
  );
}

function getSelectionBanner(snapshot: ClientSnapshot, t: LocaleMessages): string | null {
  switch (snapshot.selection.kind) {
    case 'SELECT_COLUMN':
      return snapshot.selection.mode === 'INVOKE'
        ? t.prompts.selectColumnInvoke
        : t.prompts.selectColumnRepair;
    case 'SELECT_POWER_SLOT':
      return t.prompts.selectPowerSlot;
    case 'SELECT_ATTACK_TARGET':
      return t.prompts.selectAttackTarget;
    case 'DISCARD_TO_LIMIT':
      return t.prompts.discardExcess(snapshot.selection.requiredCount);
    default:
      return null;
  }
}
