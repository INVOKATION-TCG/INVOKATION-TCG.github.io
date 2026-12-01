import { getCardDefinition, type PlayerView } from '@invokation/engine';
import { getCardArtworkUrl } from '../arena/assets.js';
import { EN_MESSAGES } from '../i18n/en.js';

interface CardInspectorProps {
  view: PlayerView;
  cardInstanceId: string | null;
  onClose: () => void;
}

function computeEffectiveForce(view: PlayerView, cardInstanceId: string): number {
  const inst = view.visibleCards[cardInstanceId];
  if (!inst) return 0;
  const def = getCardDefinition(inst.definitionCode);
  let force = def.force ?? 0;
  for (const m of inst.forceModifiers) if (m.kind === 'ADD') force += m.value;
  for (const m of inst.forceModifiers) if (m.kind === 'MULTIPLY') force = Math.floor(force * m.value);
  for (const m of inst.forceModifiers) if (m.kind === 'SET') force = m.value;
  return Math.max(0, force);
}

export function CardInspector({ view, cardInstanceId, onClose }: CardInspectorProps) {
  if (!cardInstanceId) return null;
  const inst = view.visibleCards[cardInstanceId];
  if (!inst) return null;
  const def = getCardDefinition(inst.definitionCode);
  const effForce = def.category === 'HERO' ? computeEffectiveForce(view, cardInstanceId) : null;

  return (
    <aside class="inspector-panel" aria-label="Card Inspector">
      <div class="inspector-header">
        <div>
          <h3>{def.name}</h3>
          <span class="inspector-sub">
            {def.category}
            {def.level !== null ? ` · Lv${def.level}` : ''}
            {def.heroType ? ` · ${def.heroType}` : ''}
            {def.civilization ? ` · ${def.civilization}` : ''}
            {def.isPermanent ? ' · Permanent' : ''}
          </span>
        </div>
        <button type="button" class="icon-btn" onClick={onClose} aria-label={EN_MESSAGES.close}>
          ✕
        </button>
      </div>

      <div class="inspector-body">
        <img
          src={getCardArtworkUrl(def.artworkFile)}
          alt={def.name}
          class="inspector-art"
        />
        <div class="inspector-stats">
          {effForce !== null && (
            <div class="force-line">
              <strong>Force:</strong> {effForce}
              {effForce !== def.force && <span class="base-note"> (Base {def.force})</span>}
            </div>
          )}
          <p class="card-rules-text">{def.text || EN_MESSAGES.inspectorPlaceholder}</p>
          <div class="ownership-note">
            Owner: {inst.ownerId === 'p1' ? 'You' : 'AI'} · Command:{' '}
            {inst.commanderId === 'p1' ? 'You' : 'AI'}
          </div>
        </div>
      </div>
    </aside>
  );
}
