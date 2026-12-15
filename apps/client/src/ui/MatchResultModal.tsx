import { useEffect, useRef, useState } from 'preact/hooks';
import { getMessages } from '../i18n/index.js';
import type { ClientSnapshot, MatchController } from '../state/types.js';

interface MatchResultModalProps {
  snapshot: ClientSnapshot;
  controller: MatchController;
}

export function MatchResultModal({ snapshot, controller }: MatchResultModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [replayCopied, setReplayCopied] = useState(false);
  const view = snapshot.humanView;
  const winner = view?.winner ?? null;
  const shouldShowModal = winner !== null && !snapshot.activeDialogue;

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (shouldShowModal && !el.open) {
      el.showModal();
    } else if (!shouldShowModal && el.open) {
      el.close();
    }
  }, [shouldShowModal]);

  if (!view || !shouldShowModal) {
    return <dialog ref={dialogRef} class="game-dialog" />;
  }

  const t = getMessages(snapshot.locale);
  const title =
    winner === 'p1'
      ? t.victory
      : winner === 'p2'
        ? t.defeat
        : t.draw;

  const reason = (view.winReason && t.winReasons[view.winReason]) ?? view.winReason ?? '';

  return (
    <dialog
      ref={dialogRef}
      class="game-dialog result-dialog"
      aria-labelledby="result-title"
      {...({ closedby: 'none' } as Record<string, unknown>)}
    >
      <div class="dialog-content">
        <h1 id="result-title">{title}</h1>
        <p class="dialog-sub">{reason}</p>
        {snapshot.lastMatchRewards && (
          <div class="match-rewards-strip">
            <span class="reward-chip is-xp">+{snapshot.lastMatchRewards.xpGained} XP</span>
            <span class="reward-chip is-aureas">+{snapshot.lastMatchRewards.aureasGained} {t.gardenAureasLabel}</span>
          </div>
        )}
        {snapshot.lastCampaignRewardLabel && (
          <p class="campaign-reward-pill is-unlocked">
            ★ {t.campaignUnlockedNotice}: {snapshot.lastCampaignRewardLabel}
          </p>
        )}
        <div class="dialog-actions">
          <button
            type="button"
            class="primary-btn"
            autofocus
            onClick={() =>
              snapshot.activeMirrorChallengeId
                ? controller.startMirrorChallenge(snapshot.activeMirrorChallengeId)
                : snapshot.activeCampaignEncounterId
                  ? controller.startCampaignEncounter(snapshot.activeCampaignEncounterId)
                  : controller.startMatch()
            }
          >
            {t.rematch}
          </button>
          <button type="button" class="ghost-btn" onClick={() => controller.returnToMenu()}>
            {t.backToMenu}
          </button>
          <button
            type="button"
            class="ghost-btn"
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
        </div>
      </div>
    </dialog>
  );
}
