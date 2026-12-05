import { getCardDefinition, type TurnPhase } from '@invokation/engine';
import { useState } from 'preact/hooks';
import { soundManager } from '../audio/sound-manager.js';
import { EN_MESSAGES } from '../i18n/en.js';
import type { ClientSnapshot, MatchController } from '../state/types.js';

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

export function HudOverlay({ snapshot, controller }: HudOverlayProps) {
  const [logOpen, setLogOpen] = useState(false);
  const [muted, setMuted] = useState(() => soundManager.isMuted());
  const view = snapshot.humanView;
  if (!view) return null;

  const canRoll = snapshot.humanLegalMoves.some((d) => d.move.type === 'ROLL_DICE');
  const canAdvance = snapshot.humanLegalMoves.some((d) => d.move.type === 'ADVANCE_PHASE');
  const canPass = snapshot.humanLegalMoves.some((d) => d.move.type === 'PASS_PRIORITY');

  const priorityActive = view.priority.kind !== 'NONE';
  const promptBanner = getSelectionBanner(snapshot);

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
          <label class="bluff-switch" title="Toggle explicit empty priority pauses (Bluff Mode)">
            <input
              type="checkbox"
              {...({ switch: '' } as Record<string, unknown>)}
              checked={snapshot.bluffEnabled}
              onChange={() => controller.toggleBluffMode()}
            />
            <span>
              {EN_MESSAGES.bluffLabel}: {snapshot.bluffEnabled ? EN_MESSAGES.bluffOn : EN_MESSAGES.bluffOff}
            </span>
          </label>

          <button
            type="button"
            class="ghost-btn"
            onClick={() => setMuted(soundManager.toggleMute())}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          >
            {muted ? '🔇' : '🔊'}
          </button>

          <button type="button" class="ghost-btn" onClick={() => controller.toggleDevRevealAiHand()}>
            {EN_MESSAGES.devAiHand}: {snapshot.devRevealAiHand ? 'ON' : 'OFF'}
          </button>

          {snapshot.devRevealAiHand && (
            <button type="button" class="ghost-btn" onClick={() => controller.openDevAiHandModal()}>
              AI Cards ({snapshot.devAiHandIds.length})
            </button>
          )}

          <button type="button" class="ghost-btn" onClick={() => setLogOpen((v) => !v)}>
            Log ({snapshot.log.length})
          </button>

          <button type="button" class="ghost-btn" onClick={() => controller.returnToMenu()}>
            {EN_MESSAGES.backToMenu}
          </button>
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
                  <button
                    type="button"
                    class="phase-rail-btn"
                    title={`Advance to ${EN_MESSAGES.phases[step.id]}`}
                    onClick={() => controller.requestPhaseAdvance()}
                  >
                    <span class="phase-dot" aria-hidden="true" />
                    <span>{step.shortLabel}</span>
                    <small>Next ›</small>
                  </button>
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
          <button type="button" class="primary-btn" onClick={() => controller.requestPhaseAdvance()}>
            {EN_MESSAGES.advancePhase}
          </button>
        )}
      </div>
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
