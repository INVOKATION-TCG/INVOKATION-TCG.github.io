import { getCardDefinition, type CardInstance, type PlayerView } from '@invokation/engine';
import { getCardArtworkUrl, getUiAssetUrl } from '../arena/assets.js';
import { getLocalizedCard, type LocaleCode } from '../i18n/index.js';

interface CardFaceProps {
  instance: CardInstance;
  view: PlayerView;
  compact?: boolean;
  locale?: LocaleCode;
  className?: string;
}

export function computeEffectiveForce(view: PlayerView, cardInstanceId: string): number {
  const inst = view.visibleCards[cardInstanceId] ?? view.searchableDeckCards[cardInstanceId];
  if (!inst) return 0;
  const def = getCardDefinition(inst.definitionCode);
  let force = def.force ?? 0;
  for (const m of inst.forceModifiers) if (m.kind === 'ADD') force += m.value;
  for (const m of inst.forceModifiers) if (m.kind === 'MULTIPLY') force = Math.floor(force * m.value);
  for (const m of inst.forceModifiers) if (m.kind === 'SET') force = m.value;
  return Math.max(0, force);
}

const AVAILABLE_TYPE_ICONS = new Set(['bst', 'fry', 'hra', 'mag', 'war']);
const AVAILABLE_CIV_ICONS = new Set(['arc', 'atl', 'celt', 'rom']);

export function CardFace({ instance, view, compact = false, locale, className = '' }: CardFaceProps) {
  const def = getCardDefinition(instance.definitionCode);
  const localized = getLocalizedCard(def.code, locale);
  const effForce = def.category === 'HERO' ? computeEffectiveForce(view, instance.instanceId) : null;
  const forceModified = effForce !== null && effForce !== def.force;

  const categoryIcon =
    def.category === 'HERO'
      ? 'cat-hero.webp'
      : def.category === 'POWER_UP'
        ? 'cat-powerup.webp'
        : 'cat-aligner.webp';

  const typeKey = def.heroType ? def.heroType.toLowerCase() : null;
  const civKey = def.civilization ? def.civilization.toLowerCase() : null;
  const typeIcon = typeKey && AVAILABLE_TYPE_ICONS.has(typeKey) ? `type-${typeKey}.webp` : null;
  const civIcon = civKey && AVAILABLE_CIV_ICONS.has(civKey) ? `civ-${civKey}.webp` : null;

  const len = localized.text.length;
  const lengthClass = len > 115 ? 'is-long' : len > 72 ? 'is-medium' : '';

  return (
    <div class={`composed-card ${compact ? 'is-compact' : ''} ${className}`}>
      <img
        src={getCardArtworkUrl(def.artworkFile)}
        alt={localized.name}
        class="composed-card-base"
        decoding="async"
      />

      {/* Top parchment: Card Name */}
      <div class="composed-card-title">{localized.name}</div>

      {/* Right edge of illustration: Attribute Tabs matching example.png */}
      <div class="composed-card-tabs">
        <div class="card-tab">
          <img src={getUiAssetUrl('tab-hero-blue.webp')} alt="" class="tab-bg" decoding="async" />
          <img src={getUiAssetUrl(categoryIcon)} alt={def.category} class="tab-medallion" decoding="async" />
        </div>

        {def.category === 'HERO' && def.level !== null && (
          <div class="card-tab">
            <img src={getUiAssetUrl('tab-level-orange.webp')} alt="" class="tab-bg" decoding="async" />
            <span class="tab-label">Lv{def.level}</span>
          </div>
        )}

        {def.category === 'HERO' && effForce !== null && (
          <div class="card-tab">
            <img src={getUiAssetUrl('tab-force-swords.webp')} alt="" class="tab-bg" decoding="async" />
            <span class={`tab-label tab-force-val ${forceModified ? 'is-buffed' : ''}`}>
              {effForce}
            </span>
          </div>
        )}

        {def.category === 'HERO' && def.heroType && (
          <div class="card-tab">
            <img src={getUiAssetUrl('tab-type-green.webp')} alt="" class="tab-bg" decoding="async" />
            {typeIcon && <img src={getUiAssetUrl(typeIcon)} alt="" class="tab-medallion is-bg" decoding="async" />}
            <span class="tab-label tab-code">{def.heroType}</span>
          </div>
        )}

        {def.category === 'HERO' && def.civilization && (
          <div class="card-tab">
            <img src={getUiAssetUrl('tab-civ-navy.webp')} alt="" class="tab-bg" decoding="async" />
            {civIcon && <img src={getUiAssetUrl(civIcon)} alt="" class="tab-medallion is-bg" decoding="async" />}
            <span class="tab-label tab-code">{def.civilization}</span>
          </div>
        )}

        {def.category === 'POWER_UP' && def.isPermanent && (
          <div class="card-tab">
            <img src={getUiAssetUrl('tab-permanent.webp')} alt="Permanent" class="tab-bg" decoding="async" />
          </div>
        )}
      </div>

      {!compact && (
        <>
          {/* Bottom parchment: Card Text + Code + Copyright */}
          <div
            class={`composed-card-text ${!def.hasSkill && def.category === 'HERO' ? 'is-flavor' : ''} ${lengthClass}`}
          >
            {localized.text}
          </div>
          <div class="composed-card-footer">
            <span>{def.code}</span>
            <span>© 2026 JUAN MANUEL RIOS</span>
          </div>
        </>
      )}
    </div>
  );
}
