import { getCardDefinition } from '@invokation/engine';
import { useEffect, useRef, useState } from 'preact/hooks';
import { getCardArtworkUrl } from '../arena/assets.js';
import { getLocalizedCard, getMessages } from '../i18n/index.js';
import type { ClientSnapshot, MatchController } from '../state/types.js';
import { CardFace } from './CardFace.js';

interface SelectionModalsProps {
  snapshot: ClientSnapshot;
  controller: MatchController;
}

export function SelectionModals({ snapshot, controller }: SelectionModalsProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const armedRef = useRef(false);
  const wasOpenRef = useRef(false);
  const [searchQuery, setSearchQuery] = useState('');
  const sel = snapshot.selection;
  const view = snapshot.humanView;

  useEffect(() => {
    setSearchQuery('');
  }, [sel]);

  const isModalOpen =
    sel.kind === 'CHOOSE_CARD_ACTION' ||
    sel.kind === 'SELECT_CARD_POOL' ||
    sel.kind === 'SELECT_MULTI_CARDS' ||
    sel.kind === 'SELECT_EFFECT_TARGET' ||
    sel.kind === 'DISCARD_TO_LIMIT' ||
    sel.kind === 'INSPECT_ZONE' ||
    sel.kind === 'DEV_AI_HAND';

  if (isModalOpen && !wasOpenRef.current) {
    armedRef.current = false;
  }
  wasOpenRef.current = isModalOpen;

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (isModalOpen && !el.open) {
      el.showModal();
    } else if (!isModalOpen && el.open) {
      el.close();
    }
  }, [isModalOpen]);

  if (!view || !isModalOpen) {
    return <dialog ref={dialogRef} class="game-dialog" />;
  }

  const t = getMessages(snapshot.locale);

  const isBlocking =
    sel.kind === 'DISCARD_TO_LIMIT' ||
    ((sel.kind === 'SELECT_CARD_POOL' || sel.kind === 'SELECT_EFFECT_TARGET') &&
      sel.promptDeclineAllowed === false);
  const dialogClass =
    sel.kind === 'SELECT_CARD_POOL' || sel.kind === 'SELECT_MULTI_CARDS' || sel.kind === 'DEV_AI_HAND'
      ? 'game-dialog is-card-picker'
      : 'game-dialog';

  return (
    <dialog
      ref={dialogRef}
      class={dialogClass}
      aria-labelledby="modal-title"
      {...({ closedby: isBlocking ? 'none' : 'any' } as Record<string, unknown>)}
      onPointerDownCapture={() => {
        armedRef.current = true;
      }}
      onClickCapture={(e) => {
        if (!armedRef.current && e.detail !== 0) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
      onCancel={(e) => {
        if (isBlocking) {
          e.preventDefault();
        } else {
          controller.cancelSelection();
        }
      }}
    >
      {sel.kind === 'CHOOSE_CARD_ACTION' && (
        <div class="dialog-content">
          <h1 id="modal-title">{t.prompts.chooseAction}</h1>
          {snapshot.errorMessage && <p class="dialog-error">{snapshot.errorMessage}</p>}
          <div class="dialog-options">
            {sel.actionKinds && sel.actionKinds.length > 0
              ? sel.actionKinds.map((ak) => (
                  <button
                    key={ak.kind}
                    type="button"
                    class="primary-btn"
                    onClick={() => controller.selectCardActionKind(sel.cardInstanceId, ak.kind)}
                  >
                    {ak.label}
                  </button>
                ))
              : sel.options.map((opt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    class="primary-btn"
                    onClick={() => controller.chooseEffectOption(opt)}
                  >
                    {opt.label}
                  </button>
                ))}
          </div>
          <div class="dialog-actions">
            <button
              type="button"
              class="ghost-btn"
              autofocus
              onClick={() => controller.cancelSelection()}
            >
              {t.cancel}
            </button>
          </div>
        </div>
      )}

      {sel.kind === 'SELECT_CARD_POOL' && (() => {
        const previewInst = sel.previewCardId
          ? (view.visibleCards[sel.previewCardId] ?? view.searchableDeckCards[sel.previewCardId])
          : undefined;
        const previewDef = previewInst ? getCardDefinition(previewInst.definitionCode) : null;
        const previewOpts = sel.previewCardId ? (sel.optionsByCardId[sel.previewCardId] ?? []) : [];

        return (
          <div class="dialog-content">
            <div class="dialog-header-row">
              <div>
                <h1 id="modal-title">{sel.title}</h1>
                <p class="dialog-sub">
                  {sel.subtitle} · <strong>{t.prompts.eligibleCards(sel.cardInstanceIds.length)}</strong>
                </p>
              </div>
              <span class="zone-badge">{sel.sourceZone}</span>
            </div>
            {snapshot.errorMessage && <p class="dialog-error">{snapshot.errorMessage}</p>}

            <div class="pool-split-layout">
              <div class="card-pool-grid">
                {sel.cardInstanceIds.map((id) => {
                  const inst = view.visibleCards[id] ?? view.searchableDeckCards[id];
                  if (!inst) return null;
                  const def = getCardDefinition(inst.definitionCode);
                  const localized = getLocalizedCard(def.code, snapshot.locale);
                  const isPicked = sel.previewCardId === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      data-pool-card-id={id}
                      aria-pressed={isPicked}
                      class={`card-pool-tile ${isPicked ? 'is-picked' : ''}`}
                      onClick={() => controller.previewPoolCard(id)}
                      onDblClick={() => controller.pickCardFromPool(id)}
                      aria-label={`${localized.name}${def.level !== null ? `, Level ${def.level}` : ''}${def.force !== null ? `, Force ${def.force}` : ''}`}
                    >
                      <div class="card-pool-face">
                        <CardFace instance={inst} view={view} compact locale={snapshot.locale} />
                      </div>
                      <span class="card-pool-caption">
                        {localized.name}
                        {def.level !== null ? ` · Lv${def.level}` : ''}
                      </span>
                    </button>
                  );
                })}
              </div>

              <aside class="pool-split-preview-pane" aria-live="polite">
                {previewInst && previewDef ? (
                  <div key={sel.previewCardId} class="pool-preview-active">
                    <div class="pool-preview-card-wrap">
                      <CardFace instance={previewInst} view={view} locale={snapshot.locale} />
                    </div>
                    <button
                      type="button"
                      class="primary-btn pool-confirm-btn"
                      onClick={() => controller.confirmPoolCardPreview()}
                    >
                      {previewOpts.length > 1 ? t.chooseOptions : t.confirmSelection}
                    </button>
                  </div>
                ) : (
                  <p class="pool-preview-empty">{t.prompts.tapCardToInspect}</p>
                )}
              </aside>
            </div>

            <div class="dialog-actions">
              {sel.stepBackState && (
                <button
                  type="button"
                  class="ghost-btn"
                  onClick={() => controller.stepBackSelection()}
                >
                  {t.back}
                </button>
              )}
              {sel.promptDeclineAllowed && (
                <button
                  type="button"
                  class="ghost-btn"
                  onClick={() => controller.passPriority()}
                >
                  {t.declinePrompt}
                </button>
              )}
              {!isBlocking && !sel.promptDeclineAllowed && (
                <button
                  type="button"
                  class="ghost-btn"
                  autofocus
                  onClick={() => controller.cancelSelection()}
                >
                  {t.cancel}
                </button>
              )}
            </div>
          </div>
        );
      })()}

      {sel.kind === 'SELECT_MULTI_CARDS' && (
        <div class="dialog-content">
          <h1 id="modal-title">{sel.title}</h1>
          <p class="dialog-sub">
            {sel.subtitle} · Selected <strong>{sel.selectedIds.length}</strong> / {sel.maxCount}
          </p>
          <div class="card-pool-grid">
            {sel.candidateIds.map((id) => {
              const inst = view.visibleCards[id];
              if (!inst) return null;
              const def = getCardDefinition(inst.definitionCode);
              const localized = getLocalizedCard(def.code, snapshot.locale);
              const picked = sel.selectedIds.includes(id);
              return (
                <button
                  key={id}
                  type="button"
                  class={`card-pool-tile ${picked ? 'is-picked' : ''}`}
                  onClick={() => controller.toggleMultiCard(id)}
                >
                  <div class="card-pool-face">
                    <CardFace instance={inst} view={view} compact locale={snapshot.locale} />
                  </div>
                  <span class="card-pool-caption">{localized.name}</span>
                </button>
              );
            })}
          </div>
          <div class="dialog-actions">
            <button
              type="button"
              class="ghost-btn"
              onClick={() => controller.cancelSelection()}
            >
              {t.cancel}
            </button>
            <button
              type="button"
              class="primary-btn"
              disabled={sel.selectedIds.length < sel.minCount || sel.selectedIds.length > sel.maxCount}
              onClick={() => controller.confirmMultiCards()}
            >
              {sel.confirmLabel ?? t.confirmMultiShuffle} ({sel.selectedIds.length})
            </button>
          </div>
        </div>
      )}

      {sel.kind === 'SELECT_EFFECT_TARGET' && (() => {
        const isDeclaredCardSearch =
          sel.options.length > 8 &&
          sel.options.every(
            (o) =>
              o.move.type === 'ACTIVATE_HERO_SKILL' &&
              Boolean(o.move.targets?.declaredCardCode)
          );
        const normQuery = searchQuery.trim().toLowerCase();
        const filteredOptions = isDeclaredCardSearch
          ? sel.options
              .filter((o) => {
                if (!normQuery) return true;
                const code =
                  o.move.type === 'ACTIVATE_HERO_SKILL'
                    ? o.move.targets?.declaredCardCode
                    : undefined;
                const locName = code
                  ? getLocalizedCard(code, snapshot.locale).name.toLowerCase()
                  : '';
                return (
                  locName.includes(normQuery) ||
                  o.label.toLowerCase().includes(normQuery)
                );
              })
              .slice(0, 40)
          : sel.options;

        return (
          <div class="dialog-content">
            <h1 id="modal-title">{sel.title ?? t.prompts.selectEffectTarget}</h1>
            {sel.subtitle && <p class="dialog-sub">{sel.subtitle}</p>}
            {snapshot.errorMessage && <p class="dialog-error">{snapshot.errorMessage}</p>}
            {isDeclaredCardSearch && (
              <input
                type="search"
                class="dialog-search-input"
                placeholder={t.prompts.searchCardNamePlaceholder}
                aria-label={t.prompts.searchCardNamePlaceholder}
                value={searchQuery}
                onInput={(e) => setSearchQuery((e.target as HTMLInputElement).value)}
              />
            )}
            <div class={`dialog-options ${isDeclaredCardSearch ? 'is-scrollable' : ''}`}>
              {filteredOptions.map((opt, idx) => {
                const code =
                  opt.move.type === 'ACTIVATE_HERO_SKILL'
                    ? opt.move.targets?.declaredCardCode
                    : undefined;
                const displayLabel =
                  isDeclaredCardSearch && code
                    ? getLocalizedCard(code, snapshot.locale).name
                    : opt.label;
                return (
                  <button
                    key={code ?? idx}
                    type="button"
                    class="primary-btn"
                    onClick={() => controller.chooseEffectOption(opt)}
                  >
                    {displayLabel}
                  </button>
                );
              })}
            </div>
            <div class="dialog-actions">
              {sel.stepBackState && (
                <button
                  type="button"
                  class="ghost-btn"
                  onClick={() => controller.stepBackSelection()}
                >
                  {t.back}
                </button>
              )}
              {!isBlocking && !sel.options.some((o) => o.move.type === 'PASS_PRIORITY') && (
                <button
                  type="button"
                  class="ghost-btn"
                  autofocus={!isDeclaredCardSearch}
                  onClick={() => controller.cancelSelection()}
                >
                  {t.cancel}
                </button>
              )}
            </div>
          </div>
        );
      })()}

      {sel.kind === 'DISCARD_TO_LIMIT' && (
        <div class="dialog-content">
          <h1 id="modal-title">{t.prompts.discardExcess(sel.requiredCount)}</h1>
          <p class="dialog-sub">
            Selected {sel.selectedIds.length} / {sel.requiredCount}
          </p>
          <div class="zone-card-grid">
            {view.self.hand.map((id) => {
              const inst = view.visibleCards[id];
              if (!inst) return null;
              const def = getCardDefinition(inst.definitionCode);
              const localized = getLocalizedCard(def.code, snapshot.locale);
              const picked = sel.selectedIds.includes(id);
              return (
                <button
                  key={id}
                  type="button"
                  class={`zone-card-tile ${picked ? 'is-picked' : ''}`}
                  onClick={() => controller.toggleDiscardCard(id)}
                >
                  <img src={getCardArtworkUrl(def.artworkFile)} alt={localized.name} />
                  <span>{localized.name}</span>
                </button>
              );
            })}
          </div>
          <div class="dialog-actions">
            <button
              type="button"
              class="primary-btn"
              disabled={sel.selectedIds.length !== sel.requiredCount}
              onClick={() => controller.confirmDiscard()}
            >
              {t.confirmDiscard}
            </button>
          </div>
        </div>
      )}

      {sel.kind === 'INSPECT_ZONE' && (
        <div class="dialog-content">
          <h1 id="modal-title">{sel.title}</h1>
          <div class="zone-card-grid">
            {[...sel.cardInstanceIds].reverse().map((id) => {
              const inst = view.visibleCards[id];
              if (!inst) return null;
              const def = getCardDefinition(inst.definitionCode);
              const localized = getLocalizedCard(def.code, snapshot.locale);
              return (
                <button
                  key={id}
                  type="button"
                  class="zone-card-tile"
                  onClick={(e) => {
                    const imgEl = e.currentTarget.querySelector('img') ?? e.currentTarget;
                    const rect = imgEl.getBoundingClientRect();
                    controller.inspectCard(id, {
                      x: rect.left + rect.width / 2,
                      y: rect.top + rect.height / 2,
                      width: rect.width,
                      height: rect.height
                    });
                    controller.cancelSelection();
                  }}
                >
                  <img src={getCardArtworkUrl(def.artworkFile)} alt={localized.name} />
                  <span>
                    {localized.name}
                    {def.level !== null ? ` (Lv${def.level})` : ''}
                  </span>
                </button>
              );
            })}
          </div>
          <div class="dialog-actions">
            <button
              type="button"
              class="ghost-btn"
              autofocus
              onClick={() => controller.cancelSelection()}
            >
              {t.close}
            </button>
          </div>
        </div>
      )}

      {sel.kind === 'DEV_AI_HAND' && (() => {
        const devView = {
          ...view,
          visibleCards: { ...view.visibleCards, ...snapshot.devAiCards }
        };
        return (
          <div class="dialog-content">
            <div class="dialog-header-row">
              <div>
                <h1 id="modal-title">{t.devAiHand} ({snapshot.devAiHandIds.length})</h1>
                <p class="dialog-sub">Developer local debug view — hidden in normal PvP/play</p>
              </div>
              <span class="zone-badge">DEV</span>
            </div>
            <div class="card-pool-grid">
              {snapshot.devAiHandIds.map((id) => {
                const inst = snapshot.devAiCards[id];
                if (!inst) return null;
                const def = getCardDefinition(inst.definitionCode);
                const localized = getLocalizedCard(def.code, snapshot.locale);
                return (
                  <button
                    key={id}
                    type="button"
                    class="card-pool-tile"
                    onClick={(e) => {
                      const faceEl = e.currentTarget.querySelector('.card-pool-face') ?? e.currentTarget;
                      const rect = faceEl.getBoundingClientRect();
                      controller.inspectCard(id, {
                        x: rect.left + rect.width / 2,
                        y: rect.top + rect.height / 2,
                        width: rect.width,
                        height: rect.height
                      });
                      controller.cancelSelection();
                    }}
                  >
                    <div class="card-pool-face">
                      <CardFace instance={inst} view={devView} compact locale={snapshot.locale} />
                    </div>
                    <span class="card-pool-caption">{localized.name}</span>
                  </button>
                );
              })}
            </div>
            <div class="dialog-actions">
              <button
                type="button"
                class="ghost-btn"
                autofocus
                onClick={() => controller.cancelSelection()}
              >
                {t.close}
              </button>
            </div>
          </div>
        );
      })()}
    </dialog>
  );
}
