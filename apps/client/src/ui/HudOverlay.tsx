import { getCardDefinition, type TurnPhase } from '@invokation/engine';
import { useEffect, useRef, useState } from 'preact/hooks';
import { soundManager } from '../audio/sound-manager.js';
import { EN_MESSAGES } from '../i18n/en.js';
import type { ClientSnapshot, MatchController } from '../state/types.js';
import type { AiPacingSpeed } from '../state/user-preferences.js';
import { HoldToConfirmButton } from './HoldToConfirmButton.js';
import { SwipeUpHint } from './SwipeUpHint.js';

const PHASE_RAIL_ORDER: Array<{ id: TurnPhase; shortLabel: string }> = [
  { id: 'DICE', shortLabel: 'Dice' },
  { id: 'INVOCATION', shortLabel: 'Invocation' },
  { id: 'BATTLE', shortLabel: 'Battle' },
  { id: 'RESPITE', shortLabel: 'Respite' },
  { id: 'END_OF_TURN', shortLabel: 'End of Turn' }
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

    const tone = view.turnPlayer === 'p1' ? 'human' : 'ai';
    const turnLabel = view.turnPlayer === 'p1' ? EN_MESSAGES.yourTurn : EN_MESSAGES.opponentTurn;
    const phaseLabel = EN_MESSAGES.phases[view.phase];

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

  const hideSettingsPopover = () => {
    const el = settingsPopoverRef.current as (HTMLDivElement & { hidePopover?: () => void }) | null;
    el?.hidePopover?.();
  };

  const canRoll = snapshot.humanLegalMoves.some((d) => d.move.type === 'ROLL_DICE');
  const canAdvance = snapshot.humanLegalMoves.some((d) => d.move.type === 'ADVANCE_PHASE');
  const canPass = snapshot.humanLegalMoves.some((d) => d.move.type === 'PASS_PRIORITY');

  const priorityActive = view.priority.kind !== 'NONE';
  const promptBanner = getSelectionBanner(snapshot);
  const nextPhase = NEXT_RAIL_PHASE[view.phase];

  const handSet = new Set(view.self.hand);
  const hasPlayableHandCard = snapshot.humanLegalMoves.some((d) => {
    const m = d.move;
    return (
      (m.type === 'INVOKE_HERO' ||
        m.type === 'REPAIR_COLUMN' ||
        m.type === 'ACTIVATE_HERO_SKILL' ||
        m.type === 'ACTIVATE_POWER_AREA_CARD') &&
      handSet.has(m.cardInstanceId)
    );
  });
  const showHandDragHint =
    !snapshot.hasUsedDragPlay &&
    snapshot.selection.kind === 'IDLE' &&
    !snapshot.inspectedCardId &&
    !snapshot.inspectedMap &&
    !snapshot.aiThinking &&
    hasPlayableHandCard;

  return (
    <>
      <header class="hud-top-bar">
        <div class="hud-left-cluster">
          <div class="hud-pill turn-pill">
            <strong>T{view.turnNumber}</strong>
            <span>{view.turnPlayer === 'p1' ? EN_MESSAGES.yourTurn : EN_MESSAGES.opponentTurn}</span>
            <span class="phase-tag">{EN_MESSAGES.phases[view.phase]}</span>
          </div>

          <div class={`hud-pill priority-pill ${view.priority.holder === 'p1' ? 'is-human' : 'is-ai'}`}>
            {snapshot.aiThinking
              ? EN_MESSAGES.aiThinking
              : priorityActive
                ? `${view.priority.holder === 'p1' ? EN_MESSAGES.priorityYours : EN_MESSAGES.priorityOpponent}: ${EN_MESSAGES.priorityKinds[view.priority.kind]}`
                : EN_MESSAGES.yourTurn}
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
            aria-label={EN_MESSAGES.optionsTitle}
            title={EN_MESSAGES.optionsTitle}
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
            aria-label={EN_MESSAGES.optionsTitle}
          >
            <div class="settings-popover-header">
              <strong>{EN_MESSAGES.optionsTitle}</strong>
            </div>

            <label class="settings-switch-row">
              <span class="settings-switch-copy">
                <strong>{EN_MESSAGES.accessibilityLabel}</strong>
                <small>{EN_MESSAGES.accessibilityHint}</small>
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
                <strong>{EN_MESSAGES.bluffLabel}</strong>
                <small>{EN_MESSAGES.bluffHint}</small>
              </span>
              <input
                type="checkbox"
                {...({ switch: '' } as Record<string, unknown>)}
                class="ui-switch"
                checked={snapshot.bluffEnabled}
                onChange={() => controller.toggleBluffMode()}
              />
            </label>

            <div class="settings-pacing-row">
              <div class="settings-switch-copy">
                <strong>{EN_MESSAGES.aiPacingLabel}</strong>
                <small>{EN_MESSAGES.aiPacingHint}</small>
              </div>
              <div class="ai-pacing-group" role="group" aria-label={EN_MESSAGES.aiPacingLabel}>
                {(['FAST', 'NORMAL', 'SLOW'] as const).map((speed: AiPacingSpeed) => (
                  <button
                    key={speed}
                    type="button"
                    class={`ai-pacing-btn ${snapshot.aiPacing === speed ? 'is-active' : ''}`}
                    aria-pressed={snapshot.aiPacing === speed}
                    onClick={() => controller.setAiPacing(speed)}
                  >
                    {EN_MESSAGES.aiPacingOptions[speed]}
                  </button>
                ))}
              </div>
            </div>

            <div class="settings-range-group">
              <div class="settings-range-row">
                <div class="settings-range-head">
                  <label for="hud-music-volume">{EN_MESSAGES.musicVolumeLabel}</label>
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
                  <label for="hud-sfx-volume">{EN_MESSAGES.sfxVolumeLabel}</label>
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

            <label class="settings-switch-row">
              <span class="settings-switch-copy">
                <strong>{EN_MESSAGES.devAiHand}</strong>
                <small>{EN_MESSAGES.devAiHandHint}</small>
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
              <span>{EN_MESSAGES.surrenderBtn}</span>
            </HoldToConfirmButton>

            <button
              type="button"
              class="ghost-btn settings-action-btn"
              onClick={() => {
                hideSettingsPopover();
                controller.returnToMenu();
              }}
            >
              {EN_MESSAGES.backToMenu}
            </button>
          </div>
        </div>
      </header>

      <nav class="phase-rail" aria-label="Turn Phases">
        <ol class="phase-rail-list">
          {PHASE_RAIL_ORDER.map((step) => {
            const isCurrent = view.phase === step.id;
            const isNextLegal =
              canAdvance && !snapshot.aiThinking && NEXT_RAIL_PHASE[view.phase] === step.id;
            return (
              <li
                key={step.id}
                class={`phase-rail-item ${isCurrent ? 'is-current' : ''} ${isNextLegal ? 'is-next' : ''}`}
                aria-current={isCurrent ? 'step' : undefined}
              >
                {isNextLegal ? (
                  <HoldToConfirmButton
                    className="phase-rail-btn"
                    holdMs={550}
                    title={`Hold to advance to ${EN_MESSAGES.phases[step.id]}`}
                    ariaLabel={`Hold to advance to ${EN_MESSAGES.phases[step.id]}`}
                    onConfirm={() => controller.advancePhase()}
                  >
                    <span class="phase-dot" aria-hidden="true" />
                    <span>{step.shortLabel}</span>
                    <small aria-hidden="true">›</small>
                  </HoldToConfirmButton>
                ) : (
                  <span class="phase-rail-label">
                    <span class="phase-dot" aria-hidden="true" />
                    <span>{step.shortLabel}</span>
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
              {EN_MESSAGES.cancel}
            </button>
          )}
        </div>
      )}

      {snapshot.errorMessage && (
        <div class="error-toast" role="status">
          <span>{snapshot.errorMessage}</span>
          <button type="button" class="icon-btn" onClick={() => controller.cancelSelection()}>
            ✕
          </button>
        </div>
      )}

      {view.sequence.active && (
        <aside class="sequence-panel" aria-label={EN_MESSAGES.sequenceTitle}>
          <h4>{EN_MESSAGES.sequenceTitle}</h4>
          <ol class="sequence-list">
            {[...view.sequence.entries].reverse().map((entry, idx) => {
              const inst = view.visibleCards[entry.sourceInstanceId];
              const name = inst ? getCardDefinition(inst.definitionCode).name : entry.kind;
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
        <aside class="log-drawer" aria-label={EN_MESSAGES.matchLogTitle}>
          <div class="drawer-header">
            <h4>{EN_MESSAGES.matchLogTitle}</h4>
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
          <button type="button" class="primary-btn" onClick={() => controller.rollDice()}>
            {EN_MESSAGES.rollDice}
          </button>
        )}
        {canPass && (
          <button type="button" class="accent-btn" onClick={() => controller.passPriority()}>
            {EN_MESSAGES.passPriority}
          </button>
        )}
        {canAdvance && (
          <HoldToConfirmButton
            className="primary-btn dock-hold-btn"
            holdMs={550}
            ariaLabel={`Hold to advance to ${EN_MESSAGES.phases[nextPhase]}`}
            onConfirm={() => controller.advancePhase()}
          >
            <span>{EN_MESSAGES.advancePhase}</span>
          </HoldToConfirmButton>
        )}
      </div>

      {showHandDragHint && (
        <SwipeUpHint variant="hand" label={EN_MESSAGES.dragCardUpHint} />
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
              {EN_MESSAGES.openingRollTitle} · {EN_MESSAGES.openingRollRule}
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
                  ? EN_MESSAGES.openingRollYouWon
                  : EN_MESSAGES.openingRollAiChoseFirst
                : EN_MESSAGES.openingRollRolling}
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
                    {EN_MESSAGES.openingRollGoFirst}
                  </button>
                  <button
                    type="button"
                    class="secondary-btn"
                    onClick={() => controller.chooseFirstPlayer('p2')}
                  >
                    {EN_MESSAGES.openingRollGoSecond}
                  </button>
                </div>
              )}
          </div>
        </div>
      )}

      {!snapshot.openingIntroActive && snapshot.aiCallout && (
        <div
          key={snapshot.aiCallout.seq}
          class={`ai-callout-banner is-${snapshot.aiCallout.kind}`}
          role="status"
          aria-live="polite"
        >
          <span class="ai-callout-dot" aria-hidden="true" />
          <span class="ai-callout-text">{snapshot.aiCallout.text}</span>
        </div>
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

function getSelectionBanner(snapshot: ClientSnapshot): string | null {
  switch (snapshot.selection.kind) {
    case 'SELECT_COLUMN':
      return snapshot.selection.mode === 'INVOKE'
        ? EN_MESSAGES.prompts.selectColumnInvoke
        : EN_MESSAGES.prompts.selectColumnRepair;
    case 'SELECT_POWER_SLOT':
      return EN_MESSAGES.prompts.selectPowerSlot;
    case 'SELECT_ATTACK_TARGET':
      return EN_MESSAGES.prompts.selectAttackTarget;
    case 'DISCARD_TO_LIMIT':
      return EN_MESSAGES.prompts.discardExcess(snapshot.selection.requiredCount);
    default:
      return null;
  }
}
