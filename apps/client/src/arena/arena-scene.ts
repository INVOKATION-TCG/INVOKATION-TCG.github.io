import {
  getCardDefinition,
  type ColumnIndex,
  type MapPathId,
  type PlayerId,
  type PlayerView,
  type PowerSlotIndex
} from '@invokation/engine';
import { Container, Graphics, Sprite, Text, type Application, type FederatedPointerEvent } from 'pixi.js';
import type { ClientSnapshot, MatchController, ScreenAnchor } from '../state/types.js';
import { soundManager } from '../audio/sound-manager.js';
import { getTutorialAssistStep } from '../config/tutorial-scenarios.js';
import { getMessages } from '../i18n/index.js';
import { getArenaStageForMatch } from '../config/stages.js';
import {
  requestPixiAnimationFrames,
  resolveAnimationFrameSlice,
  type PixiAnimationSequence
} from './animations.js';
import { CARD_REVERSE_FILENAME, HERO_MAP_FILENAME, requestCardTexture, requestStageTexture } from './assets.js';
import { createCardNode, getHeroMapDiscTexture } from './card-sprite.js';
import { createDie25DNode } from './dice-sprite.js';
import {
  computeArenaLayout,
  project25D,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  type ProjectedSlot
} from './projection.js';

function getCardEffectiveForceFromView(view: PlayerView, cardId: string): number {
  const inst = view.visibleCards[cardId];
  if (!inst) return 0;
  const def = getCardDefinition(inst.definitionCode);
  let force = def.force ?? 0;
  for (const m of inst.forceModifiers) if (m.kind === 'ADD') force += m.value;
  for (const m of inst.forceModifiers) if (m.kind === 'MULTIPLY') force = Math.floor(force * m.value);
  for (const m of inst.forceModifiers) if (m.kind === 'SET') force = m.value;
  return Math.max(0, force);
}

interface ActiveHandDrag {
  cardId: string;
  pointerId: number;
  startClientX: number;
  startClientY: number;
  startStageX: number;
  startStageY: number;
  cardOriginX: number;
  cardOriginY: number;
  cardW: number;
  cardH: number;
  anchor: ScreenAnchor;
  isDragging: boolean;
  isArmed: boolean;
  hoveredColumnIndex: ColumnIndex | null;
  hoveredPowerSlotIndex: PowerSlotIndex | null;
  ghostNode: Container | null;
  overlayGfx: Graphics | null;
  sourceNode: Container;
}

interface ActiveDealAnim {
  owner: PlayerId;
  cardId?: string;
  startMs: number;
  durationMs: number;
  fromX: number;
  fromY: number;
  fromScaleX: number;
  fromScaleY: number;
  targetX: number;
  targetY: number;
  startRotation: number;
  arcHeight: number;
  playSound: boolean;
  soundPlayed: boolean;
  launched: boolean;
  container: Container;
  backNode: Container;
  frontNode: Container | null;
}

export class ArenaScene {
  private readonly bgLayer = new Container();
  private readonly root = new Container();
  private readonly boardLayer = new Container();
  private readonly cardsLayer = new Container();
  private readonly diceLayer = new Container();
  private readonly fxLayer = new Container();
  private readonly dealLayer = new Container();
  private readonly dragLayer = new Container();
  private readonly layout = computeArenaLayout();
  private lastSnapshot: ClientSnapshot | null = null;
  private lastRolledSignature = '';
  private diceAnimElapsedMs = 0;
  private diceAnimActive = false;
  private readonly diceAnimDurationMs = 600;
  private lastExplosionSeq = 0;
  private activeExplosion: { startMs: number; points: Array<{ x: number; y: number }> } | null = null;
  private activeHandDrag: ActiveHandDrag | null = null;
  private activeDealAnims: ActiveDealAnim[] = [];
  private lastMatchSessionId = 0;
  private wasInMatch = false;
  private hasDealtInitialHand = false;
  private prevP1HandIds = new Set<string>();
  private prevP1DeckIds = new Set<string>();
  private prevP2HandCount = 0;
  private prevP2DeckCount = 0;
  private p1MapLifelineActive = false;
  private p1MapRadius = 0;
  private tutorialSpotlightActive = false;
  private stageBgSprite: Sprite | null = null;
  private activeStageAnim: PixiAnimationSequence | null = null;
  private stageAnimElapsedMs = 0;
  private stageAnimLastFrameIdx = -1;

  constructor(
    private readonly app: Application,
    private readonly controller: MatchController
  ) {
    this.root.addChild(this.boardLayer);
    this.root.addChild(this.cardsLayer);
    this.root.addChild(this.diceLayer);
    this.root.addChild(this.fxLayer);
    this.root.addChild(this.dealLayer);
    this.root.addChild(this.dragLayer);
    this.app.stage.addChild(this.bgLayer);
    this.app.stage.addChild(this.root);

    this.resize();
    requestCardTexture(CARD_REVERSE_FILENAME);
    this.app.renderer.on('resize', this.handleResize);
    this.app.ticker.add(this.handleTick);
    window.addEventListener('resize', this.handleResize);
  }

  private handleResize = (): void => {
    this.resize();
    this.rerenderLast();
  };

  resize(): void {
    const w = this.app.screen.width || window.innerWidth;
    const h = this.app.screen.height || window.innerHeight;
    const scale = Math.min(w / STAGE_WIDTH, h / STAGE_HEIGHT);
    this.root.scale.set(scale);
    this.root.position.set((w - STAGE_WIDTH * scale) / 2, (h - STAGE_HEIGHT * scale) / 2);
  }

  render(snapshot: ClientSnapshot): void {
    this.lastSnapshot = snapshot;
    this.resize();
    this.bgLayer.removeChildren();
    this.boardLayer.removeChildren();
    this.cardsLayer.removeChildren();

    if (snapshot.pendingExplosion && snapshot.pendingExplosion.seq > this.lastExplosionSeq) {
      this.lastExplosionSeq = snapshot.pendingExplosion.seq;
      const pts = snapshot.pendingExplosion.targets.map((t) => {
        const slot = this.layout.columns[t.playerId][t.columnIndex];
        return { x: slot.x, y: slot.y };
      });
      this.activeExplosion = { startMs: performance.now(), points: pts };
    }

    this.drawPerspectiveArenaMat(snapshot);

    if (snapshot.screen !== 'MATCH' || !snapshot.humanView) {
      this.cancelHandDrag(false);
      this.clearDealAnimations();
      this.wasInMatch = false;
      this.diceLayer.removeChildren();
      this.fxLayer.removeChildren();
      this.activeExplosion = null;
      this.lastExplosionSeq = 0;
      this.lastRolledSignature = '';
      this.diceAnimActive = false;
      this.p1MapLifelineActive = false;
      this.tutorialSpotlightActive = false;
      return;
    }

    this.tutorialSpotlightActive = Boolean(
      snapshot.activeTutorialId && snapshot.tutorialHintOpen && !snapshot.activeTutorialCompleted
    );

    this.syncDealAnimations(snapshot);

    if (
      this.activeHandDrag &&
      (snapshot.selection.kind !== 'IDLE' || !snapshot.humanView.self.hand.includes(this.activeHandDrag.cardId))
    ) {
      this.cancelHandDrag(false);
    }

    const view = snapshot.humanView;
    const rollSig = `${view.turnNumber}-${view.turnPlayer}-${view.dice.rolledThisTurn}`;
    if (view.dice.rolledThisTurn && this.lastRolledSignature !== '' && this.lastRolledSignature !== rollSig) {
      this.diceAnimActive = true;
      this.diceAnimElapsedMs = 0;
    }
    this.lastRolledSignature = rollSig;
    const playableCardIds = this.collectPlayableCardIds(snapshot);
    const a11y = snapshot.accessibilityEnabled;

    // 1. Columns (p2 top, p1 bottom)
    for (const pid of ['p2', 'p1'] as const) {
      const cols = pid === 'p1' ? view.self.columns : view.opponent.columns;
      for (let i = 0; i < 3; i++) {
        const colIdx = i as ColumnIndex;
        const slot = this.layout.columns[pid][colIdx];
        const col = cols[colIdx]!;

        const isSelectableCol =
          pid === 'p1' &&
          snapshot.selection.kind === 'SELECT_COLUMN' &&
          snapshot.selection.validColumns.includes(colIdx);

        this.drawSlotFrame(
          slot,
          `${getMessages(this.lastSnapshot?.locale).arena.colShort} ${colIdx + 1}`,
          isSelectableCol ? 0xfbbf24 : col.lockedForInvocationsThisTurn ? 0xef4444 : 0x334155,
          isSelectableCol ? 0.35 : 0.18,
          () => {
            if (isSelectableCol) {
              this.controller.selectColumn(colIdx);
            } else if (col.cards.length > 0) {
              this.controller.openZoneInspector(
                `${pid === 'p1' ? 'Your' : 'AI'} Column ${colIdx + 1} Stack`,
                col.cards
              );
            }
          }
        );

        // Render stacked Heroes from bottom to top with 2.5D depth offset
        col.cards.forEach((cardId, stackIdx) => {
          const inst = view.visibleCards[cardId];
          if (!inst) return;
          const isAlpha = stackIdx === col.cards.length - 1;
          const isTarget =
            isAlpha &&
            snapshot.selection.kind === 'SELECT_ATTACK_TARGET' &&
            snapshot.selection.validTargetIds.includes(cardId);
          const isPlayable = isAlpha && playableCardIds.has(cardId);
          const isActivelySelected =
            snapshot.inspectedCardId === cardId ||
            (snapshot.selection.kind === 'SELECT_ATTACK_TARGET' &&
              snapshot.selection.attackerInstanceId === cardId);

          let highlight: 'NONE' | 'PLAYABLE' | 'TARGET' | 'SELECTED' = 'NONE';
          let disabled = false;

          if (isAlpha) {
            if (pid === 'p1') {
              if (a11y) {
                if (snapshot.selection.kind === 'SELECT_ATTACK_TARGET') {
                  highlight = isActivelySelected ? 'SELECTED' : 'NONE';
                  disabled = !isActivelySelected;
                } else if (snapshot.selection.kind === 'SELECT_COLUMN') {
                  highlight = isActivelySelected ? 'SELECTED' : 'NONE';
                  disabled = !isSelectableCol;
                } else {
                  highlight = isActivelySelected ? 'SELECTED' : isPlayable ? 'PLAYABLE' : 'NONE';
                }
              } else {
                highlight = isActivelySelected ? 'SELECTED' : 'NONE';
              }
            } else {
              highlight = snapshot.inspectedCardId === cardId ? 'SELECTED' : isTarget ? 'TARGET' : 'NONE';
              disabled = a11y && snapshot.selection.kind === 'SELECT_ATTACK_TARGET' && !isTarget;
            }
          }

          const node = createCardNode({
            width: slot.width - 8,
            height: slot.height - 8,
            instance: inst,
            effectiveForce: isAlpha ? getCardEffectiveForceFromView(view, cardId) : undefined,
            highlight,
            disabled,
            onTap: (anchor, pointerType) => {
              if (isSelectableCol) {
                this.controller.selectColumn(colIdx);
                return;
              }
              if (isAlpha || pointerType === 'mouse') {
                this.controller.selectHandOrArenaCard(cardId, anchor, pointerType === 'mouse');
              } else {
                this.controller.inspectCard(cardId, anchor);
              }
            },
            onHoverStart: (anchor) => {
              if (this.activeHandDrag?.isDragging) return;
              this.controller.hoverCard(cardId, anchor);
            },
            onHoverEnd: () => {
              if (this.lastSnapshot?.hoveredCardId === cardId) {
                this.controller.hoverCard(null);
              }
            },
            onTextureLoaded: () => this.rerenderLast()
          });
          node.position.set(slot.x, slot.y - stackIdx * 10);
          if (snapshot.hoveredCardId === cardId || snapshot.inspectedCardId === cardId) {
            node.alpha = 0;
          }
          this.cardsLayer.addChild(node);
        });

        if (col.cards.length > 0) {
          const stackBtnW = Math.max(66, slot.width * 0.78);
          const stackBtnH = 18;
          const topStackOffsetY = (col.cards.length - 1) * 10;
          const badgeY =
            pid === 'p1'
              ? slot.y + slot.height / 2 + 12
              : Math.max(20, slot.y - slot.height / 2 - topStackOffsetY - 12);

          const stackPill = new Container();
          const pillBg = new Graphics();
          pillBg.roundRect(-stackBtnW / 2, -stackBtnH / 2, stackBtnW, stackBtnH, 6);
          pillBg.fill({ color: 0x14110c, alpha: 0.94 });
          pillBg.stroke({ color: pid === 'p1' ? 0xd4a442 : 0x2ea066, width: 1.3 });
          const pillText = new Text({
            text: `${getMessages(this.lastSnapshot?.locale).arena.colShort} ${colIdx + 1} (${col.cards.length})`,
            style: {
              fontFamily: 'system-ui, sans-serif',
              fontSize: 9.5,
              fontWeight: '800',
              fill: pid === 'p1' ? 0xf0cb72 : 0xa7f3d0
            }
          });
          pillText.anchor.set(0.5);
          stackPill.addChild(pillBg, pillText);
          stackPill.position.set(slot.x, badgeY);
          stackPill.eventMode = 'static';
          stackPill.cursor = 'pointer';
          stackPill.on('pointertap', (e) => {
            e.stopPropagation();
            this.controller.openZoneInspector(
              `${pid === 'p1' ? 'Your' : 'AI'} Column ${colIdx + 1} Stack (${col.cards.length})`,
              col.cards
            );
          });
          this.cardsLayer.addChild(stackPill);
        }
      }
    }

    // 2. Shared 2-slot Power Area
    for (const slotIdx of [0, 1] as const) {
      const slot = this.layout.powerArea[slotIdx];
      const stack = view.powerArea[slotIdx].stack;
      const isSelectableSlot =
        snapshot.selection.kind === 'SELECT_POWER_SLOT' &&
        snapshot.selection.validSlots.includes(slotIdx);

      this.drawSlotFrame(
        slot,
        getMessages(this.lastSnapshot?.locale).arena.powerSlot(slotIdx + 1),
        isSelectableSlot ? 0x34d399 : 0x8c6220,
        isSelectableSlot ? 0.35 : 0.2,
        () => {
          if (isSelectableSlot) {
            this.controller.selectPowerSlot(slotIdx as PowerSlotIndex);
          } else if (stack.length > 0) {
            this.controller.openZoneInspector(
              getMessages(this.lastSnapshot?.locale).arena.powerSlotInspector(slotIdx + 1),
              stack
            );
          }
        }
      );

      stack.forEach((cardId, idx) => {
        const inst = view.visibleCards[cardId];
        if (!inst) return;
        const node = createCardNode({
          width: slot.width - 10,
          height: slot.height - 10,
          instance: inst,
          highlight: snapshot.inspectedCardId === cardId ? 'SELECTED' : 'NONE',
          onTap: (anchor, pointerType) => {
            if (isSelectableSlot) {
              this.controller.selectPowerSlot(slotIdx as PowerSlotIndex);
            } else if (pointerType === 'mouse') {
              this.controller.selectHandOrArenaCard(cardId, anchor, true);
            } else {
              this.controller.inspectCard(cardId, anchor);
            }
          },
          onHoverStart: (anchor) => {
            if (this.activeHandDrag?.isDragging) return;
            this.controller.hoverCard(cardId, anchor);
          },
          onHoverEnd: () => {
            if (this.lastSnapshot?.hoveredCardId === cardId) {
              this.controller.hoverCard(null);
            }
          },
          onTextureLoaded: () => this.rerenderLast()
        });
        node.position.set(slot.x + idx * 4, slot.y - idx * 6);
        if (snapshot.hoveredCardId === cardId || snapshot.inspectedCardId === cardId) {
          node.alpha = 0;
        }
        this.cardsLayer.addChild(node);
      });
    }

    // 3. Decks & Arks (include unlaunched dealing cards so deck count ticks down cleanly)
    const pendingOnDeckP1 = this.activeDealAnims.filter((a) => a.owner === 'p1' && !a.launched).length;
    const pendingOnDeckP2 = this.activeDealAnims.filter((a) => a.owner === 'p2' && !a.launched).length;
    this.renderDeckPile('p1', view.self.deck.length + pendingOnDeckP1, this.layout.decks.p1);
    this.renderDeckPile('p2', view.opponent.deckCount + pendingOnDeckP2, this.layout.decks.p2);
    this.renderArkPile('p1', view.self.ark, view, this.layout.arks.p1, a11y ? playableCardIds : undefined);
    this.renderArkPile('p2', view.opponent.ark, view, this.layout.arks.p2);

    // 4. Hero's Maps
    this.renderHeroMap('p1', view, this.layout.maps.p1);
    this.renderHeroMap('p2', view, this.layout.maps.p2);

    // 5. Dice Area
    this.renderDiceArea(view, this.layout.diceArea);

    // 6. Opponent Hand & Player Hand (face-up) + Combat VFX
    this.renderOpponentHand(snapshot, view.opponent.handCount);
    this.renderPlayerHand(view, snapshot, playableCardIds);
    this.renderCombatFx(view);
  }

  private rerenderLast(): void {
    if (this.lastSnapshot) {
      this.render(this.lastSnapshot);
    }
  }

  private collectPlayableCardIds(snapshot: ClientSnapshot): Set<string> {
    const ids = new Set<string>();
    for (const d of snapshot.humanLegalMoves) {
      const m = d.move;
      if (
        m.type === 'INVOKE_HERO' ||
        m.type === 'REPAIR_COLUMN' ||
        m.type === 'ACTIVATE_HERO_SKILL' ||
        m.type === 'ACTIVATE_POWER_AREA_CARD' ||
        m.type === 'ACTIVATE_ARK_ALIGNER'
      ) {
        ids.add(m.cardInstanceId);
      } else if (m.type === 'DECLARE_ATTACK') {
        ids.add(m.attackerInstanceId);
      }
    }
    return ids;
  }

  private drawPerspectiveArenaMat(snapshot: ClientSnapshot): void {
    const screenW = this.app.screen.width || window.innerWidth;
    const screenH = this.app.screen.height || window.innerHeight;

    const bg = new Graphics();
    bg.rect(0, 0, screenW, screenH);
    bg.fill({ color: 0x101318 });
    this.bgLayer.addChild(bg);

    this.stageBgSprite = null;
    this.activeStageAnim = null;

    const stage = getArenaStageForMatch(
      snapshot.selectedAiDeckId,
      snapshot.activeTutorialId,
      snapshot.activeCampaignEncounterId,
      snapshot.activeMirrorChallengeId,
      snapshot.activeRoguelikeNodeId
    );
    const stageAnim =
      snapshot.screen === 'MATCH' && snapshot.animationsEnabled && !this.prefersReducedMotion()
        ? requestPixiAnimationFrames(stage.filename, () => this.rerenderLast())
        : null;
    const arenaBgTex =
      stageAnim && stageAnim.frames.length > 0
        ? stageAnim.frames[
            resolveAnimationFrameSlice(
              stageAnim.manifest,
              Math.floor((this.stageAnimElapsedMs / 1000) * stageAnim.manifest.fps)
            ).resolvedFrameIndex
          ] ?? stageAnim.frames[0]!
        : stage.assetGroup === 'stage'
          ? requestStageTexture(stage.filename, () => this.rerenderLast())
          : requestCardTexture(stage.filename, () => this.rerenderLast());

    if (arenaBgTex) {
      // Cover the entire viewport edge-to-edge while preserving aspect ratio
      const texW = arenaBgTex.width || STAGE_WIDTH;
      const texH = arenaBgTex.height || STAGE_HEIGHT;
      const coverScale = Math.max(screenW / texW, screenH / texH);
      const sprite = new Sprite(arenaBgTex);
      sprite.anchor.set(0.5);
      sprite.width = texW * coverScale;
      sprite.height = texH * coverScale;
      sprite.position.set(screenW / 2, screenH / 2 + stage.offsetY);
      sprite.alpha = stage.alpha;
      this.bgLayer.addChild(sprite);
      if (stageAnim && stageAnim.frames.length > 0) {
        this.stageBgSprite = sprite;
        this.activeStageAnim = stageAnim;
      }
    }

    // Subtle board mat guideline frame synchronized with active stage palette
    const tl = project25D(145, 36);
    const tr = project25D(1135, 36);
    const br = project25D(1160, 532);
    const bl = project25D(120, 532);

    const mat = new Graphics();
    mat.poly([tl.x, tl.y, tr.x, tr.y, br.x, br.y, bl.x, bl.y]);
    mat.fill({
      color: stage.matFillColor,
      alpha: arenaBgTex ? stage.matFillAlpha : 0.25
    });
    mat.stroke({
      color: stage.matStrokeColor,
      width: 2,
      alpha: stage.matStrokeAlpha
    });

    // Center Arena divider line
    const midL = project25D(135, 232);
    const midR = project25D(1145, 232);
    mat.moveTo(midL.x, midL.y);
    mat.lineTo(midR.x, midR.y);
    mat.stroke({
      color: stage.matStrokeColor,
      width: 1.5,
      alpha: Math.max(0.25, stage.matStrokeAlpha - 0.06)
    });

    this.boardLayer.addChild(mat);
  }

  private drawSlotFrame(
    slot: ProjectedSlot,
    label: string,
    borderColor: number,
    fillAlpha: number,
    onTap?: () => void
  ): void {
    const g = new Graphics();
    g.roundRect(-slot.width / 2, -slot.height / 2, slot.width, slot.height, 8);
    g.fill({ color: 0x1a1209, alpha: fillAlpha + 0.4 });
    g.stroke({ color: borderColor === 0x334155 ? 0x784f1e : borderColor, width: 2.2 });
    g.position.set(slot.x, slot.y);

    const txt = new Text({
      text: label,
      style: {
        fontFamily: 'system-ui, sans-serif',
        fontSize: Math.max(9, Math.round(10 * slot.scale)),
        fontWeight: '700',
        fill: 0xe5cfa5
      }
    });
    txt.anchor.set(0.5);
    txt.position.set(slot.x, slot.y);

    if (onTap) {
      g.eventMode = 'static';
      g.cursor = 'pointer';
      g.on('pointertap', (e) => {
        e.stopPropagation();
        onTap();
      });
    }

    this.boardLayer.addChild(g, txt);
  }

  private renderDeckPile(pid: PlayerId, count: number, slot: ProjectedSlot): void {
    const a = getMessages(this.lastSnapshot?.locale).arena;
    this.drawSlotFrame(slot, a.deckLabel(count), 0x475569, 0.25);
    if (count > 0) {
      const node = createCardNode({
        width: slot.width - 8,
        height: slot.height - 8,
        faceDown: true,
        onTextureLoaded: () => this.rerenderLast()
      });
      node.position.set(slot.x, slot.y - 3);
      this.cardsLayer.addChild(node);
    }
    const badge = new Text({
      text: pid === 'p1' ? a.yourDeck(count) : a.aiDeck(count),
      style: { fontFamily: 'system-ui, sans-serif', fontSize: 10, fontWeight: '700', fill: 0xe2e8f0 }
    });
    badge.anchor.set(0.5);
    badge.position.set(slot.x, slot.y + slot.height / 2 + 12);
    this.cardsLayer.addChild(badge);
  }

  private renderArkPile(
    pid: PlayerId,
    arkIds: string[],
    view: PlayerView,
    slot: ProjectedSlot,
    playableIds?: Set<string>
  ): void {
    const a = getMessages(this.lastSnapshot?.locale).arena;
    const openArk = () =>
      this.controller.openZoneInspector(
        pid === 'p1' ? a.yourArkTitle(arkIds.length) : a.aiArkTitle(arkIds.length),
        arkIds
      );

    this.drawSlotFrame(slot, a.arkLabel(arkIds.length), 0x8b6a3e, 0.2, openArk);
    const topId = arkIds[arkIds.length - 1];
    if (topId && view.visibleCards[topId]) {
      const canActivateTopArk = pid === 'p1' && playableIds?.has(topId);
      const node = createCardNode({
        width: slot.width - 8,
        height: slot.height - 8,
        instance: view.visibleCards[topId],
        highlight: canActivateTopArk ? 'PLAYABLE' : 'NONE',
        onTap: openArk,
        onTextureLoaded: () => this.rerenderLast()
      });
      node.position.set(slot.x, slot.y - 2);
      this.cardsLayer.addChild(node);
    }
    const badge = new Text({
      text: a.arkCount(arkIds.length),
      style: { fontFamily: 'system-ui, sans-serif', fontSize: 10, fontWeight: '700', fill: 0xc7d2fe }
    });
    badge.anchor.set(0.5);
    badge.position.set(slot.x, slot.y + slot.height / 2 + 12);
    this.cardsLayer.addChild(badge);
  }

  private renderHeroMap(pid: PlayerId, view: PlayerView, slot: ProjectedSlot): void {
    const used = pid === 'p1' ? view.self.mapUsedPaths : view.opponent.mapUsedPaths;
    // Quadrants matching MAWIIT0035.webp & Peirce radial layout:
    // q3 Top-left: Herald (ship, blue), q4 Top-right: Mage (tree, green),
    // q2 Bottom-left: Merchant (scales, amber), q1 Bottom-right: Warrior (sword/shield, red)
    const paths: Array<{
      id: MapPathId;
      code: string;
      startAngle: number;
      endAngle: number;
      dx: number;
      dy: number;
      color: number;
    }> = [
      { id: 'HERALD', code: 'q3', startAngle: Math.PI, endAngle: Math.PI * 1.5, dx: -1, dy: -1, color: 0x38bdf8 },
      { id: 'MAGE', code: 'q4', startAngle: Math.PI * 1.5, endAngle: Math.PI * 2, dx: 1, dy: -1, color: 0x4ade80 },
      { id: 'MERCHANT', code: 'q2', startAngle: Math.PI * 0.5, endAngle: Math.PI, dx: -1, dy: 1, color: 0xfbbf24 },
      { id: 'WARRIOR', code: 'q1', startAngle: 0, endAngle: Math.PI * 0.5, dx: 1, dy: 1, color: 0xf87171 }
    ];

    const radius = Math.round(Math.min(slot.width, slot.height) * (pid === 'p1' ? 0.56 : 0.45));
    const a11y = Boolean(this.lastSnapshot?.accessibilityEnabled);
    const legalPaths = new Set<MapPathId>();
    if (pid === 'p1' && this.lastSnapshot) {
      for (const d of this.lastSnapshot.humanLegalMoves) {
        if (d.move.type === 'ACTIVATE_MAP_PATH') {
          legalPaths.add(d.move.pathId);
        }
      }
    }

    const canUseAny = legalPaths.size > 0;
    const isEmergencyDouble =
      pid === 'p1' && view.self.columns.every((c) => c.cards.length === 0) && canUseAny;
    const hasLegalInvoke =
      pid === 'p1' &&
      (this.lastSnapshot?.humanLegalMoves.some((d) => d.move.type === 'INVOKE_HERO') ?? false);
    const isLifeline =
      pid === 'p1' &&
      canUseAny &&
      (view.phase === 'INVOCATION' || view.phase === 'RESPITE') &&
      view.turnPlayer === 'p1' &&
      !view.self.hasInvokedThisTurn &&
      !hasLegalInvoke;

    if (pid === 'p1') {
      this.p1MapLifelineActive = isLifeline;
      this.p1MapRadius = radius;
    }

    const medallion = new Container();
    medallion.position.set(slot.x, slot.y);

    // Subtle 2.5D contact shadow under circular stone relic
    const shadow = new Graphics();
    shadow.circle(3, 5, radius + 3);
    shadow.fill({ color: 0x000000, alpha: 0.48 });
    medallion.addChild(shadow);

    const backing = new Graphics();
    backing.circle(0, 0, radius);
    backing.fill({ color: 0x1a140d, alpha: 0.96 });
    medallion.addChild(backing);

    const mapTex = requestCardTexture(HERO_MAP_FILENAME, () => this.rerenderLast());
    if (mapTex) {
      const circleMask = new Graphics();
      circleMask.circle(0, 0, radius - 1.5);
      circleMask.fill({ color: 0xffffff });
      const sprite = new Sprite(getHeroMapDiscTexture(mapTex));
      sprite.anchor.set(0.5);
      sprite.width = (radius - 1.5) * 2;
      sprite.height = (radius - 1.5) * 2;
      sprite.mask = circleMask;
      medallion.addChild(circleMask, sprite);
    }

    // Quadrant states rendered as true 90° pie wedges over the carved wheel
    const wedgesG = new Graphics();
    for (const q of paths) {
      const isUsed = used[q.id];
      const canUse = legalPaths.has(q.id);
      wedgesG.moveTo(0, 0);
      wedgesG.arc(0, 0, radius - 1.5, q.startAngle, q.endAngle);
      wedgesG.closePath();

      if (isUsed) {
        wedgesG.fill({ color: 0x090d14, alpha: 0.74 });
      } else if (canUse) {
        wedgesG.fill({ color: q.color, alpha: 0.2 });
        wedgesG.moveTo(
          Math.cos(q.startAngle + 0.06) * (radius - 2.5),
          Math.sin(q.startAngle + 0.06) * (radius - 2.5)
        );
        wedgesG.arc(0, 0, radius - 2.5, q.startAngle + 0.06, q.endAngle - 0.06);
        wedgesG.stroke({ color: q.color, width: 3.2, alpha: 0.96 });
      } else {
        wedgesG.fill({ color: 0x090d14, alpha: a11y && pid === 'p1' ? 0.44 : 0.22 });
      }
    }

    // Peirce Cartesian crosshair axes
    wedgesG.moveTo(-(radius - 2), 0);
    wedgesG.lineTo(radius - 2, 0);
    wedgesG.moveTo(0, -(radius - 2));
    wedgesG.lineTo(0, radius - 2);
    wedgesG.stroke({ color: 0xfde68a, width: 1.4, alpha: 0.48 });

    // Outer carved metallic bezel rim
    wedgesG.circle(0, 0, radius);
    wedgesG.stroke({
      color: isLifeline ? 0xfbbf24 : canUseAny ? 0xfde68a : 0xa17c38,
      width: isLifeline ? 3 : 2.3
    });

    // Central Sun-Eye emergency indicator ring (bright gold when 0-Column 2x Rule applies)
    wedgesG.circle(0, 0, radius * 0.21);
    wedgesG.stroke({
      color: isEmergencyDouble ? 0xfbbf24 : 0xd4a442,
      width: isEmergencyDouble ? 2.6 : 1.3,
      alpha: isEmergencyDouble ? 0.98 : 0.55
    });
    if (isEmergencyDouble) {
      wedgesG.fill({ color: 0xfbbf24, alpha: 0.22 });
    }
    medallion.addChild(wedgesG);

    for (const q of paths) {
      if (used[q.id]) {
        const sealTxt = new Text({
          text: '✕',
          style: { fontFamily: 'system-ui, sans-serif', fontSize: 12, fontWeight: '900', fill: 0xf87171 }
        });
        sealTxt.anchor.set(0.5);
        sealTxt.position.set(q.dx * radius * 0.46, q.dy * radius * 0.46);
        sealTxt.alpha = 0.92;
        medallion.addChild(sealTxt);
      }
    }

    medallion.eventMode = 'static';
    medallion.cursor = 'pointer';
    medallion.on('pointertap', (e) => {
      e.stopPropagation();
      const globalPos = medallion.getGlobalPosition();
      const wt = medallion.worldTransform;
      const scaleX = Math.hypot(wt.a, wt.b) || 1;
      const scaleY = Math.hypot(wt.c, wt.d) || 1;
      this.controller.inspectMap(
        {
          x: globalPos.x,
          y: globalPos.y,
          width: radius * 2 * scaleX,
          height: radius * 2 * scaleY
        },
        pid
      );
    });
    this.boardLayer.addChild(medallion);

    const remaining = paths.filter((q) => !used[q.id]).length;
    const title = new Text({
      text: `${pid === 'p1' ? getMessages(this.lastSnapshot?.locale).arena.yourMap(remaining) : getMessages(this.lastSnapshot?.locale).arena.aiMap(remaining)}${isEmergencyDouble ? ' · 2×' : ''}`,
      style: {
        fontFamily: 'system-ui, sans-serif',
        fontSize: 10,
        fontWeight: '700',
        fill: isLifeline ? 0xfbbf24 : 0xfde68a
      }
    });
    title.anchor.set(0.5);
    title.position.set(slot.x, slot.y + radius + 12);
    this.cardsLayer.addChild(title);
  }

  private handleTick = (): void => {
    const view = this.lastSnapshot?.humanView;
    if (!view) return;
    if (
      this.stageBgSprite &&
      this.activeStageAnim &&
      this.lastSnapshot?.animationsEnabled &&
      !this.prefersReducedMotion() &&
      !(typeof document !== 'undefined' && document.hidden)
    ) {
      this.stageAnimElapsedMs += this.app.ticker.deltaMS;
      const tickIdx = Math.floor(
        (this.stageAnimElapsedMs / 1000) * this.activeStageAnim.manifest.fps
      );
      if (tickIdx !== this.stageAnimLastFrameIdx) {
        this.stageAnimLastFrameIdx = tickIdx;
        const slice = resolveAnimationFrameSlice(this.activeStageAnim.manifest, tickIdx);
        const frameTex = this.activeStageAnim.frames[slice.resolvedFrameIndex];
        if (frameTex) {
          this.stageBgSprite.texture = frameTex;
        }
      }
    }
    if (this.diceAnimActive) {
      this.diceAnimElapsedMs += this.app.ticker.deltaMS;
      if (this.diceAnimElapsedMs >= this.diceAnimDurationMs) {
        this.diceAnimActive = false;
        this.diceAnimElapsedMs = 0;
      }
      this.renderDiceArea(view, this.layout.diceArea);
    }
    if (
      (view.priority.kind === 'PRE_ATTACK' && view.priority.pendingAttack) ||
      this.activeExplosion ||
      ((this.p1MapLifelineActive || this.tutorialSpotlightActive) && !this.prefersReducedMotion())
    ) {
      this.renderCombatFx(view);
    }
    if (this.activeDealAnims.length > 0) {
      this.updateDealAnimations(view);
    }
  };

  private findHeroColumnPoint(view: PlayerView, heroId: string): { x: number; y: number } | null {
    for (let i = 0; i < 3; i++) {
      const colIdx = i as ColumnIndex;
      const p1Col = view.self.columns[colIdx]!;
      if (p1Col.cards.includes(heroId)) {
        const slot = this.layout.columns.p1[colIdx];
        return { x: slot.x, y: slot.y };
      }
      const p2Col = view.opponent.columns[colIdx]!;
      if (p2Col.cards.includes(heroId)) {
        const slot = this.layout.columns.p2[colIdx];
        return { x: slot.x, y: slot.y };
      }
    }
    return null;
  }

  private renderCombatFx(view: PlayerView): void {
    this.fxLayer.removeChildren();
    const now = performance.now();

    if (view.priority.kind === 'PRE_ATTACK' && view.priority.pendingAttack) {
      const from = this.findHeroColumnPoint(view, view.priority.pendingAttack.attackerId);
      const to = this.findHeroColumnPoint(view, view.priority.pendingAttack.defenderId);
      if (from && to) {
        const dx = to.x - from.x;
        const dy = to.y - from.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 4) {
          const ux = dx / dist;
          const uy = dy / dist;
          const dashLen = 14;
          const gapLen = 10;
          const period = dashLen + gapLen;
          const phaseOffset = (now * 0.045) % period;

          const arrowG = new Graphics();
          for (let d = phaseOffset - period; d < dist - 14; d += period) {
            const segStart = Math.max(0, d);
            const segEnd = Math.min(dist - 14, d + dashLen);
            if (segEnd <= segStart) continue;
            arrowG.moveTo(from.x + ux * segStart, from.y + uy * segStart);
            arrowG.lineTo(from.x + ux * segEnd, from.y + uy * segEnd);
          }
          arrowG.stroke({ color: 0xf97316, width: 5.5, alpha: 0.55 });
          arrowG.stroke({ color: 0xfef08a, width: 2.2, alpha: 0.72 });

          // Animated arrowhead pointing into defender column
          const headSize = 15;
          const tipX = to.x - ux * 6;
          const tipY = to.y - uy * 6;
          const baseL = { x: tipX - ux * headSize - uy * 9, y: tipY - uy * headSize + ux * 9 };
          const baseR = { x: tipX - ux * headSize + uy * 9, y: tipY - uy * headSize - ux * 9 };
          arrowG.poly([tipX, tipY, baseL.x, baseL.y, baseR.x, baseR.y]);
          arrowG.fill({ color: 0xfbbf24, alpha: 0.8 });
          this.fxLayer.addChild(arrowG);
        }
      }
    }

    if (this.p1MapLifelineActive && !this.prefersReducedMotion()) {
      const pulse = 0.5 + 0.5 * Math.sin(now * 0.0052);
      const mapSlot = this.layout.maps.p1;
      const ring = new Graphics();
      ring.circle(mapSlot.x, mapSlot.y, this.p1MapRadius + 4 + pulse * 6);
      ring.stroke({ color: 0xfbbf24, width: 2.8, alpha: 0.72 * (1 - pulse * 0.55) });
      this.fxLayer.addChild(ring);
    }

    if (
      this.lastSnapshot?.activeTutorialId &&
      this.lastSnapshot.tutorialHintOpen &&
      !this.lastSnapshot.activeTutorialCompleted
    ) {
      const assist = getTutorialAssistStep(
        this.lastSnapshot.activeTutorialId,
        view,
        this.lastSnapshot.humanLegalMoves,
        this.lastSnapshot.selection,
        this.lastSnapshot.locale
      );
      const sp = assist?.spotlight;
      if (sp) {
        const pulse = this.prefersReducedMotion() ? 0.35 : 0.5 + 0.5 * Math.sin(now * 0.0065);
        const pad = 4 + pulse * 5;
        const alpha = 0.55 + (1 - pulse) * 0.38;
        const spotG = new Graphics();
        const drawBoxSpot = (x: number, y: number, w: number, h: number, color = 0xfbbf24) => {
          spotG.roundRect(x - w / 2 - pad, y - h / 2 - pad, w + pad * 2, h + pad * 2, 12);
          spotG.stroke({ color, width: 3.2, alpha });
          spotG.roundRect(x - w / 2 - 2, y - h / 2 - 2, w + 4, h + 4, 10);
          spotG.stroke({ color: 0xfef08a, width: 1.6, alpha: 0.88 });
        };

        if (sp.kind === 'ROLL_DICE') {
          drawBoxSpot(this.layout.diceArea.x, this.layout.diceArea.y + 3, 210, 66);
        } else if (sp.kind === 'HERO_MAP') {
          const mapSlot = this.layout.maps.p1;
          const r = this.p1MapRadius || Math.round(Math.min(mapSlot.width, mapSlot.height) * 0.56);
          spotG.circle(mapSlot.x, mapSlot.y, r + pad);
          spotG.stroke({ color: 0xfbbf24, width: 3.4, alpha });
          spotG.circle(mapSlot.x, mapSlot.y, r + 2);
          spotG.stroke({ color: 0xfef08a, width: 1.6, alpha: 0.9 });
        } else if (sp.kind === 'ARK_PILE') {
          const arkSlot = this.layout.arks.p1;
          drawBoxSpot(arkSlot.x, arkSlot.y, arkSlot.width, arkSlot.height);
        } else if (sp.kind === 'HAND_CARD') {
          const hand = view.self.hand;
          const idx = hand.indexOf(sp.cardInstanceId);
          if (idx >= 0) {
            const maxSpan = 960;
            const cardW = this.layout.handCardSize.width;
            const cardH = this.layout.handCardSize.height;
            const spacing = hand.length <= 1 ? 0 : Math.min(cardW + 8, maxSpan / (hand.length - 1));
            const startX = STAGE_WIDTH / 2 - ((hand.length - 1) * spacing) / 2;
            drawBoxSpot(startX + idx * spacing, this.layout.p1HandY - 4, cardW, cardH);
          }
          if (sp.targetColumnIndex !== undefined) {
            const colSlot = this.layout.columns.p1[sp.targetColumnIndex];
            drawBoxSpot(colSlot.x, colSlot.y, colSlot.width, colSlot.height, 0x38bdf8);
          }
          if (sp.targetPowerSlotIndex !== undefined) {
            const pSlot = this.layout.powerArea[sp.targetPowerSlotIndex];
            drawBoxSpot(pSlot.x, pSlot.y, pSlot.width, pSlot.height, 0x38bdf8);
          }
        } else if (sp.kind === 'ARENA_CARD') {
          const pt = this.findHeroColumnPoint(view, sp.cardInstanceId);
          if (pt) {
            const colSlot = this.layout.columns.p1[0];
            drawBoxSpot(pt.x, pt.y, colSlot.width, colSlot.height);
          }
          if (sp.targetEnemyId) {
            const ePt = this.findHeroColumnPoint(view, sp.targetEnemyId);
            if (ePt) {
              const colSlot = this.layout.columns.p2[0];
              drawBoxSpot(ePt.x, ePt.y, colSlot.width, colSlot.height, 0xf97316);
            }
          }
        }
        this.fxLayer.addChild(spotG);
      }
    }

    if (this.activeExplosion) {
      const p = (now - this.activeExplosion.startMs) / 720;
      if (p >= 1) {
        this.activeExplosion = null;
      } else {
        const burst = new Graphics();
        for (const pt of this.activeExplosion.points) {
          const ringR = 14 + p * 68;
          burst.circle(pt.x, pt.y, ringR);
          burst.stroke({ color: 0xfbbf24, width: 4 * (1 - p), alpha: 0.85 * (1 - p) });
          burst.circle(pt.x, pt.y, 26 * (1 - p * 0.55));
          burst.fill({ color: 0xef4444, alpha: 0.65 * (1 - p) });
          for (let i = 0; i < 10; i++) {
            const angle = (Math.PI * 2 * i) / 10 + p * 0.6;
            const sparkDist = 10 + p * 62;
            const sx = pt.x + Math.cos(angle) * sparkDist;
            const sy = pt.y + Math.sin(angle) * sparkDist;
            burst.circle(sx, sy, Math.max(1.5, 4.5 * (1 - p)));
            burst.fill({ color: i % 2 === 0 ? 0xfef08a : 0xf97316, alpha: 0.9 * (1 - p) });
          }
        }
        this.fxLayer.addChild(burst);
      }
    }
  }

  private renderDiceArea(view: PlayerView, slot: ProjectedSlot): void {
    this.diceLayer.removeChildren();

    const canRoll =
      this.lastSnapshot?.humanLegalMoves.some((d) => d.move.type === 'ROLL_DICE') ?? false;

    const boxW = 210;
    const boxH = 66;
    if (canRoll) {
      const hitArea = new Graphics();
      hitArea.roundRect(-boxW / 2, -boxH / 2, boxW, boxH, 12);
      hitArea.fill({ color: 0x000000, alpha: 0.001 });
      hitArea.position.set(slot.x, slot.y);
      hitArea.eventMode = 'static';
      hitArea.cursor = 'pointer';
      hitArea.on('pointertap', (e) => {
        e.stopPropagation();
        this.controller.rollDice();
      });
      this.diceLayer.addChild(hitArea);
    }

    let blueDisplay = view.dice.blueValue;
    let redDisplay = view.dice.redValue;
    let bounceY = 0;
    let tiltAngle = 0;
    let scaleMod = 1;

    if (this.diceAnimActive) {
      const p = Math.min(1, this.diceAnimElapsedMs / this.diceAnimDurationMs);
      const tumblePhase = p < 0.78;
      if (tumblePhase) {
        const step = Math.floor(this.diceAnimElapsedMs / 65);
        blueDisplay = ((step * 3 + view.dice.blueValue) % 6) + 1;
        redDisplay = ((step * 5 + view.dice.redValue + 2) % 6) + 1;
        bounceY = -Math.abs(Math.sin(p * Math.PI * 3)) * 22 * (1 - p);
        tiltAngle = Math.sin(p * Math.PI * 8) * 0.28;
        scaleMod = 1 + Math.sin(p * Math.PI) * 0.14;
      } else {
        // Settle bounce on real values
        const settleP = (p - 0.78) / 0.22;
        bounceY = -Math.sin(settleP * Math.PI) * 6;
      }
    }

    const blueDie = createDie25DNode({
      color: 'BLUE',
      value: blueDisplay,
      rolled: view.dice.rolledThisTurn,
      removed: !this.diceAnimActive && view.dice.blueRemovedFromArea,
      size: 42
    });
    blueDie.position.set(slot.x - 42, slot.y + bounceY + 3);
    blueDie.rotation = tiltAngle;
    blueDie.scale.set(scaleMod);

    const redDie = createDie25DNode({
      color: 'RED',
      value: redDisplay,
      rolled: view.dice.rolledThisTurn,
      removed: !this.diceAnimActive && view.dice.redRemovedFromArea,
      size: 42
    });
    redDie.position.set(slot.x + 36, slot.y + bounceY + 3);
    redDie.rotation = -tiltAngle;
    redDie.scale.set(scaleMod);

    this.diceLayer.addChild(blueDie, redDie);

    const a = getMessages(this.lastSnapshot?.locale).arena;

    const attachDieTooltip = (die: Container, label: string, borderColor: number) => {
      const tip = new Container();
      tip.visible = false;
      const txt = new Text({
        text: label,
        style: {
          fontFamily: 'system-ui, sans-serif',
          fontSize: 10,
          fontWeight: '700',
          fill: 0xf8fafc,
          align: 'center'
        }
      });
      txt.anchor.set(0.5);
      const padX = 8;
      const padY = 4;
      const bg = new Graphics();
      bg.roundRect(
        -(txt.width / 2 + padX),
        -(txt.height / 2 + padY),
        txt.width + padX * 2,
        txt.height + padY * 2,
        6
      );
      bg.fill({ color: 0x0f172a, alpha: 0.94 });
      bg.stroke({ color: borderColor, width: 1.5, alpha: 0.9 });
      tip.addChild(bg, txt);
      tip.position.set(die.x, die.y - 34);
      this.diceLayer.addChild(tip);

      die.eventMode = 'static';
      die.cursor = canRoll ? 'pointer' : 'help';
      die.on('pointerover', () => {
        tip.visible = true;
      });
      die.on('pointerout', () => {
        tip.visible = false;
      });
      die.on('pointerdown', () => {
        if (canRoll) {
          this.controller.rollDice();
          return;
        }
        tip.visible = !tip.visible;
      });
    };

    attachDieTooltip(blueDie, a.blueDieTooltip, 0x38bdf8);
    attachDieTooltip(redDie, a.redDieTooltip, 0xf87171);

    const invRem =
      view.dice.blueValue < 1 ? 0 : Math.max(0, view.dice.blueValue - view.dice.invocationsUsed);
    const infoText = canRoll
      ? a.tapDiceToRoll
      : view.dice.rolledThisTurn
        ? a.invocationsLeft(invRem)
        : a.waitingForDiceRoll;
    const info = new Text({
      text: infoText,
      style: {
        fontFamily: 'system-ui, sans-serif',
        fontSize: 10,
        fontWeight: '700',
        fill: canRoll ? 0xf0cb72 : 0xefe3c8
      }
    });
    info.anchor.set(0.5);
    info.position.set(slot.x, slot.y + boxH / 2 + 11);
    this.diceLayer.addChild(info);
  }

  private renderOpponentHand(snapshot: ClientSnapshot, count: number): void {
    const fanRoot = new Container();
    fanRoot.position.set(this.layout.p2HandFan.x, this.layout.p2HandFan.y);

    const inFlightP2 = this.activeDealAnims.filter((a) => a.owner === 'p2').length;
    const devIds = snapshot.devRevealAiHand ? snapshot.devAiHandIds : [];
    const rawTotal = snapshot.devRevealAiHand && devIds.length > 0 ? devIds.length : count;
    const total = Math.max(0, rawTotal - inFlightP2);
    const fanCards = Math.min(total, 5);
    const cardW = 46;
    const cardH = 64;

    if (fanCards === 0) {
      const emptyFrame = new Graphics();
      emptyFrame.roundRect(-cardW / 2, -cardH / 2, cardW, cardH, 6);
      emptyFrame.fill({ color: 0x14110c, alpha: 0.52 });
      emptyFrame.stroke({ color: 0x8c6220, width: 1.5 });
      fanRoot.addChild(emptyFrame);
    } else {
      for (let i = 0; i < fanCards; i++) {
        const norm = fanCards === 1 ? 0 : (i / (fanCards - 1)) * 2 - 1;
        const maxAngle = Math.min(0.42, (fanCards - 1) * 0.11);
        const angle = norm * maxAngle;
        const offsetX = norm * Math.min(22, (fanCards - 1) * 5.5);
        const offsetY = norm * norm * 7;
        const cardId = devIds[i];
        const inst = cardId ? snapshot.devAiCards[cardId] : undefined;
        const node = createCardNode({
          width: cardW,
          height: cardH,
          instance: inst,
          faceDown: !inst,
          onTextureLoaded: () => this.rerenderLast()
        });
        node.position.set(offsetX, offsetY);
        node.rotation = angle;
        fanRoot.addChild(node);
      }
    }

    const pillBg = new Graphics();
    pillBg.roundRect(-24, 18, 48, 22, 11);
    pillBg.fill({ color: 0x14110c, alpha: 0.96 });
    pillBg.stroke({ color: 0x9b6dff, width: 1.6 });

    const countTxt = new Text({
      text: `x${total}`,
      style: {
        fontFamily: 'system-ui, sans-serif',
        fontSize: 12.5,
        fontWeight: '800',
        fill: 0xfde68a
      }
    });
    countTxt.anchor.set(0.5);
    countTxt.position.set(0, 29);

    const labelTxt = new Text({
      text: getMessages(this.lastSnapshot?.locale).arena.aiHand,
      style: {
        fontFamily: 'system-ui, sans-serif',
        fontSize: 9.5,
        fontWeight: '700',
        fill: 0xe9d5ff
      }
    });
    labelTxt.anchor.set(0.5);
    labelTxt.position.set(0, 49);

    fanRoot.addChild(pillBg, countTxt, labelTxt);

    if (snapshot.devRevealAiHand && total > 0) {
      fanRoot.eventMode = 'static';
      fanRoot.cursor = 'pointer';
      fanRoot.on('pointertap', (e) => {
        e.stopPropagation();
        this.controller.openDevAiHandModal();
      });
    }

    this.cardsLayer.addChild(fanRoot);
  }

  private renderPlayerHand(
    view: PlayerView,
    snapshot: ClientSnapshot,
    playableIds: Set<string>
  ): void {
    const hand = view.self.hand;
    if (hand.length === 0) return;

    const inFlightP1 = new Set(
      this.activeDealAnims.filter((a) => a.owner === 'p1' && a.cardId).map((a) => a.cardId!)
    );

    const maxSpan = 960;
    const cardW = this.layout.handCardSize.width;
    const cardH = this.layout.handCardSize.height;
    const spacing = hand.length <= 1 ? 0 : Math.min(cardW + 8, maxSpan / (hand.length - 1));
    const startX = STAGE_WIDTH / 2 - ((hand.length - 1) * spacing) / 2;
    const a11y = snapshot.accessibilityEnabled;
    const sel = snapshot.selection;

    for (let i = hand.length - 1; i >= 0; i--) {
      const cardId = hand[i]!;
      const inst = view.visibleCards[cardId];
      if (!inst || inFlightP1.has(cardId)) continue;
      const isSelected =
        snapshot.inspectedCardId === cardId ||
        (sel.kind === 'DISCARD_TO_LIMIT' && sel.selectedIds.includes(cardId)) ||
        (sel.kind === 'SELECT_MULTI_CARDS' && sel.selectedIds.includes(cardId));
      const isPlayable = playableIds.has(cardId);

      let highlight: 'NONE' | 'PLAYABLE' | 'TARGET' | 'SELECTED' = 'NONE';
      let disabled = false;
      let yLift = isSelected ? 10 : 0;

      if (a11y) {
        if (sel.kind === 'DISCARD_TO_LIMIT' || sel.kind === 'SELECT_MULTI_CARDS') {
          highlight = isSelected ? 'SELECTED' : 'PLAYABLE';
          yLift = isSelected ? 12 : 4;
        } else if (
          sel.kind === 'SELECT_COLUMN' ||
          sel.kind === 'SELECT_POWER_SLOT' ||
          sel.kind === 'SELECT_ATTACK_TARGET'
        ) {
          const isSourceCard = 'cardInstanceId' in sel && sel.cardInstanceId === cardId;
          highlight = isSourceCard ? 'SELECTED' : 'NONE';
          disabled = !isSourceCard;
          yLift = isSourceCard ? 12 : 0;
        } else {
          highlight = isSelected ? 'SELECTED' : isPlayable ? 'PLAYABLE' : 'NONE';
          yLift = isSelected ? 12 : isPlayable ? 6 : 0;
        }
      } else {
        highlight = isSelected ? 'SELECTED' : 'NONE';
      }

      const canDrag = sel.kind === 'IDLE' && isPlayable;
      const cardX = startX + i * spacing;
      const cardY = this.layout.p1HandY - yLift;

      const node = createCardNode({
        width: cardW,
        height: cardH,
        instance: inst,
        effectiveForce: getCardEffectiveForceFromView(view, cardId),
        highlight,
        disabled,
        onTap: canDrag
          ? undefined
          : (anchor, pointerType) =>
              this.controller.selectHandOrArenaCard(cardId, anchor, pointerType === 'mouse'),
        onPointerDown: canDrag
          ? (e, anchor) => this.startHandCardPointer(cardId, e, anchor, node, cardX, cardY, cardW, cardH)
          : undefined,
        onHoverStart: (anchor) => {
          if (this.activeHandDrag?.isDragging) return;
          this.controller.hoverCard(cardId, anchor);
        },
        onHoverEnd: () => {
          if (this.lastSnapshot?.hoveredCardId === cardId) {
            this.controller.hoverCard(null);
          }
        },
        onTextureLoaded: () => this.rerenderLast()
      });
      node.position.set(cardX, cardY);
      if (this.activeHandDrag?.isDragging && this.activeHandDrag.cardId === cardId) {
        node.alpha = 0.22;
        this.activeHandDrag.sourceNode = node;
      } else if (snapshot.hoveredCardId === cardId || snapshot.inspectedCardId === cardId) {
        node.alpha = 0;
      }
      this.cardsLayer.addChild(node);
    }
  }

  private clientToStage(clientX: number, clientY: number): { x: number; y: number } {
    const rect = (this.app.canvas as HTMLCanvasElement | undefined)?.getBoundingClientRect?.();
    const localX = rect ? clientX - rect.left : clientX;
    const localY = rect ? clientY - rect.top : clientY;
    const scale = this.root.scale.x || 1;
    return {
      x: (localX - this.root.position.x) / scale,
      y: (localY - this.root.position.y) / scale
    };
  }

  private getValidDropTargetsForCard(cardId: string): {
    columns: ColumnIndex[];
    powerSlots: PowerSlotIndex[];
  } {
    const snapshot = this.lastSnapshot;
    const view = snapshot?.humanView;
    if (!snapshot || !view) return { columns: [], powerSlots: [] };

    const colSet = new Set<ColumnIndex>();
    const powerSlotSet = new Set<PowerSlotIndex>();
    let hasPowerCardMove = false;

    for (const d of snapshot.humanLegalMoves) {
      const m = d.move;
      if ((m.type === 'INVOKE_HERO' || m.type === 'REPAIR_COLUMN') && m.cardInstanceId === cardId) {
        colSet.add(m.columnIndex);
      } else if (m.type === 'ACTIVATE_POWER_AREA_CARD' && m.cardInstanceId === cardId) {
        hasPowerCardMove = true;
        powerSlotSet.add(m.slotIndex);
      }
    }

    let powerSlots: PowerSlotIndex[] = [];
    if (hasPowerCardMove) {
      if (view.sequence.active) {
        powerSlots = Array.from(powerSlotSet);
      } else {
        const inst = view.visibleCards[cardId];
        const def = inst ? getCardDefinition(inst.definitionCode) : null;
        if (def?.isPermanent) {
          const ownPermSlots: PowerSlotIndex[] = [];
          for (const s of [0, 1] as const) {
            const stack = view.powerArea[s].stack;
            const topId = stack[stack.length - 1];
            const topInst = topId ? view.visibleCards[topId] : undefined;
            if (
              topInst &&
              topInst.commanderId === 'p1' &&
              getCardDefinition(topInst.definitionCode).isPermanent
            ) {
              ownPermSlots.push(s);
            }
          }
          powerSlots = ownPermSlots.length > 0 ? ownPermSlots : [0, 1];
        } else {
          powerSlots = [0, 1];
        }
      }
    }

    return {
      columns: Array.from(colSet),
      powerSlots
    };
  }

  private hitTestBoardSlot(
    x: number,
    y: number,
    slot: ProjectedSlot,
    extraTop: number,
    pad = 24
  ): boolean {
    return (
      Math.abs(x - slot.x) <= slot.width / 2 + pad &&
      y >= slot.y - slot.height / 2 - extraTop - pad &&
      y <= slot.y + slot.height / 2 + pad
    );
  }

  private findHoveredDropTarget(
    pointerX: number,
    pointerY: number,
    ghostX: number,
    ghostY: number,
    cardId: string
  ): { columnIndex: ColumnIndex | null; powerSlotIndex: PowerSlotIndex | null } {
    const view = this.lastSnapshot?.humanView;
    if (!view) return { columnIndex: null, powerSlotIndex: null };

    const { columns, powerSlots } = this.getValidDropTargetsForCard(cardId);
    const probePoints = [
      { x: pointerX, y: pointerY },
      { x: ghostX, y: ghostY }
    ];

    for (const pt of probePoints) {
      for (const colIdx of columns) {
        const slot = this.layout.columns.p1[colIdx];
        const stackExtraTop = Math.max(0, (view.self.columns[colIdx]?.cards.length ?? 0) - 1) * 10;
        if (this.hitTestBoardSlot(pt.x, pt.y, slot, stackExtraTop)) {
          return { columnIndex: colIdx, powerSlotIndex: null };
        }
      }
      for (const pIdx of powerSlots) {
        const slot = this.layout.powerArea[pIdx];
        const stackExtraTop = Math.max(0, (view.powerArea[pIdx]?.stack.length ?? 0) - 1) * 6;
        if (this.hitTestBoardSlot(pt.x, pt.y, slot, stackExtraTop)) {
          return { columnIndex: null, powerSlotIndex: pIdx };
        }
      }
    }

    return { columnIndex: null, powerSlotIndex: null };
  }

  private startHandCardPointer(
    cardId: string,
    e: FederatedPointerEvent,
    anchor: ScreenAnchor,
    sourceNode: Container,
    cardOriginX: number,
    cardOriginY: number,
    cardW: number,
    cardH: number
  ): void {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.pointerType === 'mouse') {
      this.controller.hoverCard(null);
    }
    if (this.activeHandDrag) {
      this.cancelHandDrag(false);
    }

    const stageStart = this.clientToStage(e.clientX, e.clientY);
    this.activeHandDrag = {
      cardId,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startStageX: stageStart.x,
      startStageY: stageStart.y,
      cardOriginX,
      cardOriginY,
      cardW,
      cardH,
      anchor,
      isDragging: false,
      isArmed: false,
      hoveredColumnIndex: null,
      hoveredPowerSlotIndex: null,
      ghostNode: null,
      overlayGfx: null,
      sourceNode
    };

    window.addEventListener('pointermove', this.handleWindowPointerMove);
    window.addEventListener('pointerup', this.handleWindowPointerUp);
    window.addEventListener('pointercancel', this.handleWindowPointerCancel);
  }

  private handleWindowPointerMove = (ev: PointerEvent): void => {
    const drag = this.activeHandDrag;
    if (!drag || ev.pointerId !== drag.pointerId) return;

    const dist = Math.hypot(ev.clientX - drag.startClientX, ev.clientY - drag.startClientY);
    if (!drag.isDragging) {
      if (dist < 10) return;
      const view = this.lastSnapshot?.humanView;
      const inst = view?.visibleCards[drag.cardId];
      if (!view || !inst) {
        this.cancelHandDrag(false);
        return;
      }
      drag.isDragging = true;
      this.controller.hoverCard(null);
      if (!drag.sourceNode.destroyed) {
        drag.sourceNode.alpha = 0.22;
      }
      const overlayGfx = new Graphics();
      const ghostNode = createCardNode({
        width: drag.cardW,
        height: drag.cardH,
        instance: inst,
        effectiveForce: getCardEffectiveForceFromView(view, drag.cardId),
        highlight: 'SELECTED'
      });
      this.dragLayer.addChild(overlayGfx, ghostNode);
      drag.overlayGfx = overlayGfx;
      drag.ghostNode = ghostNode;
    }

    const pt = this.clientToStage(ev.clientX, ev.clientY);
    const targetX = drag.cardOriginX + (pt.x - drag.startStageX);
    const targetY = drag.cardOriginY + (pt.y - drag.startStageY);
    drag.ghostNode!.position.set(targetX, targetY);
    drag.ghostNode!.rotation = Math.max(-0.08, Math.min(0.08, (targetX - drag.cardOriginX) * 0.0005));

    const liftY = drag.cardOriginY - targetY;
    const hit = this.findHoveredDropTarget(pt.x, pt.y, targetX, targetY, drag.cardId);
    const overValidSlot = hit.columnIndex !== null || hit.powerSlotIndex !== null;
    drag.isArmed = liftY >= 68 || overValidSlot;
    drag.ghostNode!.scale.set(drag.isArmed ? 1.12 : 1.06);
    drag.hoveredColumnIndex = drag.isArmed ? hit.columnIndex : null;
    drag.hoveredPowerSlotIndex = drag.isArmed ? hit.powerSlotIndex : null;

    this.updateDragVisuals(drag);
  };

  private updateDragVisuals(drag: ActiveHandDrag): void {
    const g = drag.overlayGfx;
    const ghost = drag.ghostNode;
    if (!g || !ghost) return;
    g.clear();

    // Subtle target outlines for valid drop Columns / Power Area Slots
    const { columns, powerSlots } = this.getValidDropTargetsForCard(drag.cardId);
    for (const colIdx of columns) {
      const slot = this.layout.columns.p1[colIdx];
      const isHovered = drag.hoveredColumnIndex === colIdx;
      g.roundRect(
        slot.x - slot.width / 2 - (isHovered ? 5 : 2),
        slot.y - slot.height / 2 - (isHovered ? 5 : 2),
        slot.width + (isHovered ? 10 : 4),
        slot.height + (isHovered ? 10 : 4),
        10
      );
      if (isHovered) {
        g.fill({ color: 0xfbbf24, alpha: 0.22 });
        g.stroke({ color: 0xfbbf24, width: 3.4, alpha: 0.98 });
      } else {
        g.stroke({ color: 0xfbbf24, width: 1.8, alpha: 0.45 });
      }
    }

    for (const pIdx of powerSlots) {
      const slot = this.layout.powerArea[pIdx];
      const isHovered = drag.hoveredPowerSlotIndex === pIdx;
      g.roundRect(
        slot.x - slot.width / 2 - (isHovered ? 5 : 2),
        slot.y - slot.height / 2 - (isHovered ? 5 : 2),
        slot.width + (isHovered ? 10 : 4),
        slot.height + (isHovered ? 10 : 4),
        10
      );
      if (isHovered) {
        g.fill({ color: 0x34d399, alpha: 0.22 });
        g.stroke({ color: 0x34d399, width: 3.4, alpha: 0.98 });
      } else {
        g.stroke({ color: 0x34d399, width: 1.8, alpha: 0.5 });
      }
    }

    // Threshold line separating hand area from play area
    g.moveTo(160, 560);
    g.lineTo(1120, 560);
    g.stroke({
      color: drag.isArmed ? 0xd4a442 : 0x2ea066,
      width: drag.isArmed ? 2.6 : 1.6,
      alpha: drag.isArmed ? 0.82 : 0.38
    });

    if (drag.isArmed) {
      const gw = drag.cardW * 1.16;
      const gh = drag.cardH * 1.16;
      g.roundRect(ghost.x - gw / 2 - 4, ghost.y - gh / 2 - 4, gw + 8, gh + 8, 12);
      g.stroke({
        color: drag.hoveredPowerSlotIndex !== null ? 0x34d399 : 0xd4a442,
        width: 3.5,
        alpha: 0.8
      });
    }
  }

  private handleWindowPointerUp = (ev: PointerEvent): void => {
    const drag = this.activeHandDrag;
    if (!drag || ev.pointerId !== drag.pointerId) return;

    this.cleanupHandDragListenersAndVisuals();
    this.activeHandDrag = null;

    if (!drag.isDragging) {
      this.controller.selectHandOrArenaCard(drag.cardId, drag.anchor, ev.pointerType === 'mouse');
    } else if (drag.isArmed) {
      this.controller.playCardByDrag(
        drag.cardId,
        drag.hoveredColumnIndex,
        drag.hoveredPowerSlotIndex
      );
    } else {
      this.rerenderLast();
    }
  };

  private handleWindowPointerCancel = (ev: PointerEvent): void => {
    const drag = this.activeHandDrag;
    if (!drag || ev.pointerId !== drag.pointerId) return;
    this.cancelHandDrag(true);
  };

  private cleanupHandDragListenersAndVisuals(): void {
    window.removeEventListener('pointermove', this.handleWindowPointerMove);
    window.removeEventListener('pointerup', this.handleWindowPointerUp);
    window.removeEventListener('pointercancel', this.handleWindowPointerCancel);
    this.dragLayer.removeChildren();
  }

  private cancelHandDrag(rerender: boolean): void {
    if (!this.activeHandDrag) return;
    const wasDragging = this.activeHandDrag.isDragging;
    this.cleanupHandDragListenersAndVisuals();
    this.activeHandDrag = null;
    if (rerender && wasDragging) {
      this.rerenderLast();
    }
  }

  private prefersReducedMotion(): boolean {
    return (
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
    );
  }

  private computeP1HandCardPosition(
    hand: readonly string[],
    cardId: string
  ): { x: number; y: number } | null {
    const idx = hand.indexOf(cardId);
    if (idx < 0) return null;
    const cardW = this.layout.handCardSize.width;
    const spacing = hand.length <= 1 ? 0 : Math.min(cardW + 8, 960 / (hand.length - 1));
    const startX = STAGE_WIDTH / 2 - ((hand.length - 1) * spacing) / 2;
    return { x: startX + idx * spacing, y: this.layout.p1HandY };
  }

  private enqueueDealFlight(params: {
    owner: PlayerId;
    view: PlayerView;
    cardId?: string;
    startMs: number;
    durationMs: number;
    targetX: number;
    targetY: number;
    playSound: boolean;
  }): void {
    const { owner, view, cardId, startMs, durationMs, targetX, targetY, playSound } = params;
    const deckSlot = this.layout.decks[owner];
    const targetW = owner === 'p1' ? this.layout.handCardSize.width : 46;
    const targetH = owner === 'p1' ? this.layout.handCardSize.height : 64;

    const container = new Container();
    const backNode = createCardNode({
      width: targetW,
      height: targetH,
      faceDown: true,
      onTextureLoaded: () => {
        if (container.destroyed || !anim.backNode) return;
        const wasVisible = anim.backNode.visible;
        container.removeChild(anim.backNode);
        anim.backNode.destroy({ children: true });
        const rebuilt = createCardNode({
          width: targetW,
          height: targetH,
          faceDown: true
        });
        rebuilt.visible = wasVisible;
        anim.backNode = rebuilt;
        container.addChildAt(rebuilt, 0);
      }
    });
    container.addChild(backNode);

    let frontNode: Container | null = null;
    if (owner === 'p1' && cardId) {
      const inst = view.visibleCards[cardId];
      if (inst) {
        const effForce = getCardEffectiveForceFromView(view, cardId);
        const buildFront = () =>
          createCardNode({
            width: targetW,
            height: targetH,
            instance: inst,
            effectiveForce: effForce,
            onTextureLoaded: () => {
              if (container.destroyed || !anim.frontNode) return;
              const wasVisible = anim.frontNode.visible;
              container.removeChild(anim.frontNode);
              anim.frontNode.destroy({ children: true });
              const rebuilt = createCardNode({
                width: targetW,
                height: targetH,
                instance: inst,
                effectiveForce: effForce
              });
              rebuilt.visible = wasVisible;
              anim.frontNode = rebuilt;
              container.addChild(rebuilt);
            }
          });
        frontNode = buildFront();
        frontNode.visible = false;
        container.addChild(frontNode);
      }
    }

    const fromScaleX = (deckSlot.width - 8) / targetW;
    const fromScaleY = (deckSlot.height - 8) / targetH;
    container.visible = false;
    container.position.set(deckSlot.x, deckSlot.y - 3);
    this.dealLayer.addChild(container);

    const anim: ActiveDealAnim = {
      owner,
      cardId,
      startMs,
      durationMs,
      fromX: deckSlot.x,
      fromY: deckSlot.y - 3,
      fromScaleX,
      fromScaleY,
      targetX,
      targetY,
      startRotation: owner === 'p1' ? -0.18 : 0.22,
      arcHeight: owner === 'p1' ? 46 : 34,
      playSound,
      soundPlayed: false,
      launched: false,
      container,
      backNode,
      frontNode
    };
    this.activeDealAnims.push(anim);
  }

  private syncDealAnimations(snapshot: ClientSnapshot): void {
    const view = snapshot.humanView;
    if (!view) return;
    const now = performance.now();

    // Remove in-flight player card flights if card is no longer in hand
    for (let i = this.activeDealAnims.length - 1; i >= 0; i--) {
      const a = this.activeDealAnims[i]!;
      if (a.owner === 'p1' && a.cardId && !view.self.hand.includes(a.cardId)) {
        a.container.destroy({ children: true });
        this.activeDealAnims.splice(i, 1);
      }
    }

    const isNewMatch = snapshot.matchSessionId !== this.lastMatchSessionId;
    if (isNewMatch) {
      this.clearDealAnimations();
      this.lastMatchSessionId = snapshot.matchSessionId;
      this.wasInMatch = true;
      this.hasDealtInitialHand = false;
    } else if (!this.wasInMatch) {
      // Returned from Menu via Resume Match: restore without re-dealing
      this.wasInMatch = true;
      if (view.self.hand.length > 0 || view.opponent.handCount > 0) {
        this.hasDealtInitialHand = true;
      }
    }

    if (!this.hasDealtInitialHand) {
      if (view.self.hand.length > 0 || view.opponent.handCount > 0) {
        this.hasDealtInitialHand = true;
        if (!this.prefersReducedMotion()) {
          const totalDealCount = Math.max(view.self.hand.length, view.opponent.handCount);
          let slotOrder = 0;
          for (let i = 0; i < totalDealCount; i++) {
            if (i < view.self.hand.length) {
              const cardId = view.self.hand[i]!;
              const pos = this.computeP1HandCardPosition(view.self.hand, cardId);
              if (pos) {
                this.enqueueDealFlight({
                  owner: 'p1',
                  view,
                  cardId,
                  startMs: now + 180 + slotOrder * 135,
                  durationMs: 560,
                  targetX: pos.x,
                  targetY: pos.y,
                  playSound: slotOrder % 2 === 0
                });
              }
              slotOrder++;
            }
            if (i < view.opponent.handCount) {
              this.enqueueDealFlight({
                owner: 'p2',
                view,
                startMs: now + 180 + slotOrder * 135,
                durationMs: 540,
                targetX: this.layout.p2HandFan.x,
                targetY: this.layout.p2HandFan.y,
                playSound: false
              });
              slotOrder++;
            }
          }
        }
      }
    } else if (!this.prefersReducedMotion()) {
      const existingP1Ids = new Set(
        this.activeDealAnims.filter((a) => a.owner === 'p1' && a.cardId).map((a) => a.cardId!)
      );
      let p1Idx = 0;
      for (const cardId of view.self.hand) {
        if (!this.prevP1HandIds.has(cardId) && this.prevP1DeckIds.has(cardId) && !existingP1Ids.has(cardId)) {
          const pos = this.computeP1HandCardPosition(view.self.hand, cardId);
          if (pos) {
            this.enqueueDealFlight({
              owner: 'p1',
              view,
              cardId,
              startMs: now + p1Idx * 170,
              durationMs: 540,
              targetX: pos.x,
              targetY: pos.y,
              playSound: p1Idx < 3
            });
            p1Idx++;
          }
        }
      }

      const deckDrop = Math.max(0, this.prevP2DeckCount - view.opponent.deckCount);
      const handGain = Math.max(0, view.opponent.handCount - this.prevP2HandCount);
      const p2Draws = Math.min(7, Math.min(deckDrop, handGain));
      for (let i = 0; i < p2Draws; i++) {
        this.enqueueDealFlight({
          owner: 'p2',
          view,
          startMs: now + i * 170,
          durationMs: 520,
          targetX: this.layout.p2HandFan.x,
          targetY: this.layout.p2HandFan.y,
          playSound: i === 0
        });
      }
    }

    this.prevP1HandIds = new Set(view.self.hand);
    this.prevP1DeckIds = new Set(view.self.deck);
    this.prevP2HandCount = view.opponent.handCount;
    this.prevP2DeckCount = view.opponent.deckCount;
  }

  private updateDealAnimations(view: PlayerView): void {
    const now = performance.now();
    let needsRerender = false;

    for (let i = this.activeDealAnims.length - 1; i >= 0; i--) {
      const anim = this.activeDealAnims[i]!;
      const elapsed = now - anim.startMs;
      if (elapsed < 0) {
        anim.container.visible = false;
        continue;
      }

      if (!anim.launched) {
        anim.launched = true;
        needsRerender = true;
      }

      if (!anim.soundPlayed && anim.playSound) {
        anim.soundPlayed = true;
        soundManager.play('sfx-card-tap');
      }

      const t = Math.min(1, elapsed / anim.durationMs);
      if (t >= 1) {
        this.dealLayer.removeChild(anim.container);
        anim.container.destroy({ children: true });
        this.activeDealAnims.splice(i, 1);
        needsRerender = true;
        continue;
      }

      if (anim.owner === 'p1' && anim.cardId) {
        const latestPos = this.computeP1HandCardPosition(view.self.hand, anim.cardId);
        if (latestPos) {
          anim.targetX = latestPos.x;
          anim.targetY = latestPos.y;
        }
      }

      // Phase 1 (0..0.18): peel-off lift directly from the top of the Deck
      // Phase 2 (0.18..1): curved flight smoothly to the Hand
      const peelPhaseEnd = 0.18;
      const liftDirX = anim.targetX >= anim.fromX ? 6 : -6;
      const liftOriginX = anim.fromX + liftDirX;
      const liftOriginY = anim.fromY - 26;

      let x: number;
      let y: number;
      let easeFlight = 0;
      let scaleXBase: number;
      let scaleYBase: number;

      if (t < peelPhaseEnd) {
        const peelP = t / peelPhaseEnd;
        const peelEase = Math.sin((peelP * Math.PI) / 2);
        x = anim.fromX + (liftOriginX - anim.fromX) * peelEase;
        y = anim.fromY + (liftOriginY - anim.fromY) * peelEase;
        scaleXBase = anim.fromScaleX * (1 + peelEase * 0.12);
        scaleYBase = anim.fromScaleY * (1 + peelEase * 0.12);
      } else {
        const flightT = (t - peelPhaseEnd) / (1 - peelPhaseEnd);
        easeFlight = 1 - Math.pow(1 - flightT, 3);
        const startSX = anim.fromScaleX * 1.12;
        const startSY = anim.fromScaleY * 1.12;
        x = liftOriginX + (anim.targetX - liftOriginX) * easeFlight;
        y =
          liftOriginY +
          (anim.targetY - liftOriginY) * easeFlight -
          Math.sin(flightT * Math.PI) * anim.arcHeight;
        scaleXBase = startSX + (1 - startSX) * easeFlight;
        scaleYBase = startSY + (1 - startSY) * easeFlight;
      }

      if (anim.frontNode) {
        let flipFactor = 1;
        if (t < 0.48) {
          anim.backNode.visible = true;
          anim.frontNode.visible = false;
        } else if (t < 0.64) {
          anim.backNode.visible = true;
          anim.frontNode.visible = false;
          flipFactor = Math.max(0.05, Math.cos(((t - 0.48) / 0.16) * (Math.PI / 2)));
        } else if (t < 0.84) {
          anim.backNode.visible = false;
          anim.frontNode.visible = true;
          flipFactor = Math.max(0.05, Math.sin(((t - 0.64) / 0.2) * (Math.PI / 2)));
        } else {
          anim.backNode.visible = false;
          anim.frontNode.visible = true;
        }
        anim.container.scale.set(scaleXBase * flipFactor, scaleYBase);
      } else {
        anim.container.scale.set(scaleXBase, scaleYBase);
      }

      anim.container.position.set(x, y);
      anim.container.rotation = anim.startRotation * (1 - easeFlight);
      anim.container.visible = true;
    }

    if (needsRerender) {
      this.rerenderLast();
    }
  }

  private clearDealAnimations(): void {
    for (const anim of this.activeDealAnims) {
      this.dealLayer.removeChild(anim.container);
      anim.container.destroy({ children: true });
    }
    this.activeDealAnims = [];
  }

  destroy(): void {
    this.cancelHandDrag(false);
    this.clearDealAnimations();
    this.app.ticker.remove(this.handleTick);
    this.app.renderer.off('resize', this.handleResize);
    window.removeEventListener('resize', this.handleResize);
    this.bgLayer.destroy({ children: true });
    this.root.destroy({ children: true });
  }
}
