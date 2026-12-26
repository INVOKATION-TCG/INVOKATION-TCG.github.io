import { describe, expect, it } from 'vitest';
import {
  applyMove,
  chooseAIMove,
  createMatch,
  getCardDefinition,
  getDeckRecipe,
  getEffectiveForce,
  getLegalMoves,
  getPlayerView,
  type MatchState
} from '../src/index.js';

function settle(s: MatchState): MatchState {
  let state = s;
  let guard = 0;
  while (state.priority.kind !== 'NONE' && state.winner === null && guard < 32) {
    if (state.priority.kind === 'DISCARD_TO_LIMIT' || state.priority.kind === 'TRIGGER_WINDOW') {
      break;
    }
    state = applyMove(state, state.priority.holder, { type: 'PASS_PRIORITY' });
    guard++;
  }
  return state;
}

function setupMainPhase(seed = 200, phase: 'INVOCATION' | 'BATTLE' = 'INVOCATION'): MatchState {
  let s = settle(
    createMatch({
      seed,
      p1Deck: getDeckRecipe('amazonica-force'),
      p2Deck: getDeckRecipe('gladiators-heart'),
      startingPlayer: 'p1',
      bluffMode: { p1: false, p2: false }
    })
  );
  s = settle(applyMove(s, 'p1', { type: 'ROLL_DICE' }));
  s = settle(applyMove(s, 'p1', { type: 'ADVANCE_PHASE' }));
  if (phase === 'BATTLE') {
    s = settle(applyMove(s, 'p1', { type: 'ADVANCE_PHASE' }));
  }
  return s;
}

function findCard(s: MatchState, ownerId: 'p1' | 'p2', code: string, index = 0): string {
  const matches = Object.values(s.cards).filter(
    (c) => c.ownerId === ownerId && c.definitionCode === code
  );
  const inst = matches[index];
  if (!inst) throw new Error(`Missing card ${code} (${index}) for ${ownerId}`);
  return inst.instanceId;
}

const NEW_AMAZONICA_CODES = [
  'AMFOIT0001',
  'AMFOIT0002',
  'AMFOIT0003',
  'AMFOIT0004',
  'AMFOIT0005',
  'AMFOIT0006',
  'AMFOIT0007',
  'AMFOIT0008',
  'AMFOIT0009',
  'AMFOIT0010',
  'AMFOIT0013',
  'AMFOIT0014',
  'AMFOIT0015',
  'AMFOIT0016',
  'AMFOIT0018',
  'AMFOIT0021',
  'AMFOIT0022',
  'AMFOIT0023',
  'AMFOIT0024',
  'AMFOIT0025',
  'AMFOIT0026',
  'AMFOIT0031',
  'AMFOIT0032'
];

describe('Deck 3: Amazonica Force', () => {
  it('validates catalog and 44-card Amazonica Force deck integrity', () => {
    const deck = getDeckRecipe('amazonica-force');
    const total = deck.cards.reduce((sum, entry) => sum + entry.quantity, 0);
    expect(total).toBe(44);

    for (const code of NEW_AMAZONICA_CODES) {
      const def = getCardDefinition(code);
      expect(def.alphaImplemented).toBe(true);
      expect(def.artworkFile).toBe(`${code}.webp`);
    }
  });

  it('applies Amazonica Trainer (+5F aura) dynamically when Amazonica Heroes become or leave Alpha', () => {
    let s = setupMainPhase(201);
    const newborn = findCard(s, 'p1', 'AMFOIT0005'); // Lv1 1F
    const little = findCard(s, 'p1', 'AMFOIT0002'); // Lv2 15F
    const young = findCard(s, 'p1', 'AMFOIT0003'); // Lv3 24F
    const trainer = findCard(s, 'p1', 'AMFOIT0004'); // Lv4 34F
    const little2 = findCard(s, 'p1', 'AMFOIT0002', 1); // Lv2 15F

    s = {
      ...s,
      dice: { ...s.dice, redValue: 1, blueValue: 6, redLimitCleared: true, invocationsUsed: 0 },
      players: {
        ...s.players,
        p1: {
          ...s.players.p1,
          columns: [
            { cards: [newborn, little, young, trainer], lockedForInvocationsThisTurn: false },
            { cards: [findCard(s, 'p1', 'AMFOIT0021'), little2], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ]
        }
      }
    };

    // Place Amazonica Trainer via invoke trigger check -> invoke a Lv5 over Trainer or invoke Trainer cleanly
    // Directly place Trainer onto Lv3 by resetting col 0 to [newborn, little, young] and invoking trainer
    s = {
      ...s,
      players: {
        ...s.players,
        p1: {
          ...s.players.p1,
          hand: [trainer],
          columns: [
            { cards: [newborn, little, young], lockedForInvocationsThisTurn: false },
            { cards: [findCard(s, 'p1', 'AMFOIT0021'), little2], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ]
        }
      }
    };

    s = settle(applyMove(s, 'p1', { type: 'INVOKE_HERO', cardInstanceId: trainer, columnIndex: 0 }));
    expect(getEffectiveForce(s, trainer)).toBe(39); // 34 + 5
    expect(getEffectiveForce(s, little2)).toBe(20); // 15 + 5

    // Covering Trainer removes the aura from both
    const dancing = findCard(s, 'p1', 'AMFOIT0032'); // Lv5 35F
    s = {
      ...s,
      players: {
        ...s.players,
        p1: { ...s.players.p1, hand: [dancing] }
      }
    };
    s = settle(applyMove(s, 'p1', { type: 'INVOKE_HERO', cardInstanceId: dancing, columnIndex: 0 }));
    expect(getEffectiveForce(s, trainer)).toBe(34);
    expect(getEffectiveForce(s, little2)).toBe(15);
  });

  it('blocks Challenger Invocations during Battle Phase when Amazonica Ice Master is Alpha', () => {
    let s = setupMainPhase(202, 'BATTLE');
    const iceMaster = findCard(s, 'p1', 'AMFOIT0006');
    const newborn = findCard(s, 'p1', 'AMFOIT0005');
    const little = findCard(s, 'p1', 'AMFOIT0002');
    const young = findCard(s, 'p1', 'AMFOIT0003');
    const trainer = findCard(s, 'p1', 'AMFOIT0004');
    const dancing = findCard(s, 'p1', 'AMFOIT0032');
    const slave = findCard(s, 'p2', 'GLHEIT0008');
    const makarunga = findCard(s, 'p2', 'GLHEIT0027');

    // Give p1 Ice Master Alpha and put Makarunga + Lv1 Slave into combat scenario via p2 turn
    s = {
      ...s,
      turnPlayer: 'p2',
      phase: 'BATTLE',
      priority: { kind: 'POST_FALL', holder: 'p2', pendingAttack: null, pendingFallIds: [slave], pendingInvokedHeroId: null },
      players: {
        ...s.players,
        p1: {
          ...s.players.p1,
          columns: [
            { cards: [newborn, little, young, trainer, dancing, iceMaster], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ]
        },
        p2: {
          ...s.players.p2,
          hand: [],
          ark: [slave],
          columns: [
            { cards: [makarunga], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ]
        }
      }
    };

    const p2Legal = getLegalMoves(s, 'p2');
    expect(p2Legal.some((m) => m.move.type === 'ACTIVATE_HERO_SKILL')).toBe(false);
  });

  it('supports Amazonica Order 1/turn from Power Area, Aurea Amazonica Archer, Dancing Amazonica, Amazonica Will, Merchant of Alexandria, and Matriarchal Call', () => {
    let s = setupMainPhase(203);
    const archer = findCard(s, 'p1', 'AMFOIT0001');
    const dancing = findCard(s, 'p1', 'AMFOIT0032');
    const order = findCard(s, 'p1', 'AMFOIT0008');
    const trainer = findCard(s, 'p1', 'AMFOIT0004'); // Lv4
    const fireMaster = findCard(s, 'p1', 'AMFOIT0007'); // Lv7
    const will = findCard(s, 'p1', 'AMFOIT0031');
    const alexandria = findCard(s, 'p1', 'AMFOIT0018');
    const matriarchal = findCard(s, 'p1', 'AMFOIT0025');
    const little = findCard(s, 'p1', 'AMFOIT0002'); // Lv2 even
    const toy = findCard(s, 'p1', 'AMFOIT0010');

    s = {
      ...s,
      dice: { ...s.dice, redValue: 6, blueValue: 1, redLimitCleared: false, invocationsUsed: 0 },
      players: {
        ...s.players,
        p1: {
          ...s.players.p1,
          hand: [archer, dancing, order, will, alexandria, matriarchal, fireMaster, toy],
          deck: [trainer, little, ...s.players.p1.deck.filter((id) => ![archer, dancing, order, will, alexandria, matriarchal, fireMaster, toy, trainer, little].includes(id))].slice(0, 10)
        }
      }
    };

    // Aurea Amazonica Archer (±2 on Red: 6 -> 4)
    s = settle(
      applyMove(s, 'p1', {
        type: 'ACTIVATE_HERO_SKILL',
        cardInstanceId: archer,
        targets: { dieTarget: 'RED', dieDelta: -2 }
      })
    );
    expect(s.dice.redValue).toBe(4);

    // Amazonica Will (±3 on Blue: 1 -> 4)
    s = settle(
      applyMove(s, 'p1', {
        type: 'ACTIVATE_POWER_AREA_CARD',
        cardInstanceId: will,
        slotIndex: 0,
        targets: { dieTarget: 'BLUE', dieDelta: 3, powerSlotIndex: 0 }
      })
    );
    expect(s.dice.blueValue).toBe(4);

    // Matriarchal Call adds even-level Amazonica Heroin (trainer Lv4)
    s = settle(
      applyMove(s, 'p1', {
        type: 'ACTIVATE_POWER_AREA_CARD',
        cardInstanceId: matriarchal,
        slotIndex: 0,
        targets: { targetCardInstanceId: trainer, powerSlotIndex: 0 }
      })
    );
    expect(s.players.p1.hand).toContain(trainer);

    // Dancing Amazonica discards self to add different-named Amazonica Heroin (little Lv2)
    s = settle(
      applyMove(s, 'p1', {
        type: 'ACTIVATE_HERO_SKILL',
        cardInstanceId: dancing,
        targets: { targetCardInstanceId: little }
      })
    );
    expect(s.players.p1.ark).toContain(dancing);
    expect(s.players.p1.hand).toContain(little);

    // Put newborn (Lv1) into deck and ignite Amazonica Order first by placing it on Slot 1, then activating 1/turn from Power Area
    const newborn = findCard(s, 'p1', 'AMFOIT0005');
    s = {
      ...s,
      players: {
        ...s.players,
        p1: {
          ...s.players.p1,
          deck: [newborn, ...s.players.p1.deck.filter((id) => id !== newborn && !s.players.p1.hand.includes(id))],
          hand: s.players.p1.hand.filter((id) => id !== newborn)
        }
      }
    };
    const handOrderMoves = getLegalMoves(s, 'p1').filter(
      (d) => d.move.type === 'ACTIVATE_POWER_AREA_CARD' && d.move.cardInstanceId === order
    );
    expect(handOrderMoves.length).toBeGreaterThan(0);
    expect(
      handOrderMoves.every(
        (d) =>
          d.move.type === 'ACTIVATE_POWER_AREA_CARD' &&
          !(d.move.targets?.discardInstanceIds?.length)
      )
    ).toBe(true);

    s = settle(
      applyMove(s, 'p1', {
        type: 'ACTIVATE_POWER_AREA_CARD',
        cardInstanceId: order,
        slotIndex: 1,
        targets: { powerSlotIndex: 1 }
      })
    );
    expect(s.powerArea[1].stack).toContain(order);

    // Ignite Amazonica Order from Power Area: discard fireMaster (Lv7) -> prompts ADD_FROM_DECK for Lv < 7
    s = settle(
      applyMove(s, 'p1', {
        type: 'ACTIVATE_POWER_AREA_CARD',
        cardInstanceId: order,
        slotIndex: 1,
        targets: {
          discardInstanceIds: [fireMaster],
          powerSlotIndex: 1
        }
      })
    );
    expect(s.players.p1.ark).toContain(fireMaster);
    expect(s.priority.kind).toBe('TRIGGER_WINDOW');
    s = settle(
      applyMove(s, 'p1', {
        type: 'RESOLVE_PENDING_PROMPT',
        cardInstanceId: newborn
      })
    );
    expect(s.players.p1.hand).toContain(newborn);

    // Cannot ignite Amazonica Order a second time this turn
    const orderPowerMoves = getLegalMoves(s, 'p1').filter(
      (d) => d.move.type === 'ACTIVATE_POWER_AREA_CARD' && d.move.cardInstanceId === order
    );
    expect(orderPowerMoves).toHaveLength(0);

    // Merchant of Alexandria discards toy and draws 3
    const handCountBefore = s.players.p1.hand.length;
    s = settle(
      applyMove(s, 'p1', {
        type: 'ACTIVATE_POWER_AREA_CARD',
        cardInstanceId: alexandria,
        slotIndex: 0,
        targets: { discardInstanceIds: [toy], powerSlotIndex: 0 }
      })
    );
    expect(s.players.p1.ark).toContain(toy);
    expect(s.players.p1.hand.length).toBe(handCountBefore - 2 + 3);
  });

  it('resolves Amazonica Spear (+7F), Amazonica Shield (cannot fall), and Return from the Afterlife', () => {
    let s = setupMainPhase(204);
    const newborn = findCard(s, 'p1', 'AMFOIT0005'); // Lv1 1F
    const little = findCard(s, 'p1', 'AMFOIT0002'); // Lv2 15F
    const spear = findCard(s, 'p1', 'AMFOIT0015');
    const shield = findCard(s, 'p1', 'AMFOIT0014');
    const afterlife = findCard(s, 'p1', 'AMFOIT0016');
    const p2Slaves = [
      findCard(s, 'p2', 'GLHEIT0008'),
      findCard(s, 'p2', 'GLHEIT0006') // Captive Beasts Lv2 19F
    ];

    s = {
      ...s,
      players: {
        ...s.players,
        p1: {
          ...s.players.p1,
          hand: [spear, shield, afterlife],
          columns: [
            { cards: [newborn, little], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ]
        },
        p2: {
          ...s.players.p2,
          columns: [
            { cards: [p2Slaves[0]!, p2Slaves[1]!], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ]
        }
      }
    };

    // Attach Spear (+7F -> 22F)
    s = settle(
      applyMove(s, 'p1', {
        type: 'ACTIVATE_POWER_AREA_CARD',
        cardInstanceId: spear,
        slotIndex: 0,
        targets: { targetCardInstanceId: little, powerSlotIndex: 0 }
      })
    );
    expect(getEffectiveForce(s, little)).toBe(22);

    // Replace with Shield in Slot 0 (Spear goes to Ark -> 15F, Shield prevents falling in battle)
    s = settle(
      applyMove(s, 'p1', {
        type: 'ACTIVATE_POWER_AREA_CARD',
        cardInstanceId: shield,
        slotIndex: 0,
        targets: { targetCardInstanceId: little, powerSlotIndex: 0 }
      })
    );
    expect(getEffectiveForce(s, little)).toBe(15);

    // Enter Battle: little (15F) attacks Captive Beasts (19F) and survives due to Shield
    s = settle(applyMove(s, 'p1', { type: 'ADVANCE_PHASE' }));
    s = settle(
      applyMove(s, 'p1', {
        type: 'DECLARE_ATTACK',
        attackerInstanceId: little,
        targetInstanceId: p2Slaves[1]!
      })
    );
    expect(s.players.p1.columns[0].cards).toContain(little);

    // Destroy Shield using Amazonica Instinct -> little now falls when attacked
    const instinct = findCard(s, 'p1', 'AMFOIT0026');
    const little2 = findCard(s, 'p1', 'AMFOIT0002', 1);
    s = {
      ...s,
      players: {
        ...s.players,
        p1: { ...s.players.p1, hand: [instinct, little2] }
      }
    };
    s = settle(
      applyMove(s, 'p1', {
        type: 'ACTIVATE_POWER_AREA_CARD',
        cardInstanceId: instinct,
        slotIndex: 1,
        targets: { targetCardInstanceId: shield, powerSlotIndex: 1 }
      })
    );
    expect(s.players.p1.ark).toContain(shield);

    // Pass to p2 Battle Phase so Captive Beasts (19F) destroys little (15F), then p1 uses Return from the Afterlife
    s = settle(applyMove(s, 'p1', { type: 'ADVANCE_PHASE' })); // RESPITE
    s = settle(applyMove(s, 'p1', { type: 'ADVANCE_PHASE' })); // END -> p2 DICE
    s = settle(applyMove(s, 'p2', { type: 'ROLL_DICE' }));
    s = settle(applyMove(s, 'p2', { type: 'ADVANCE_PHASE' })); // INVOCATION
    s = settle(applyMove(s, 'p2', { type: 'ADVANCE_PHASE' })); // BATTLE
    s = settle(
      applyMove(s, 'p2', {
        type: 'DECLARE_ATTACK',
        attackerInstanceId: p2Slaves[1]!,
        targetInstanceId: little
      })
    );
    expect(s.players.p1.ark).toContain(little);

    s = settle(applyMove(s, 'p2', { type: 'ADVANCE_PHASE' })); // p2 RESPITE
    s = settle(applyMove(s, 'p2', { type: 'ADVANCE_PHASE' })); // p1 DICE
    s = settle(applyMove(s, 'p1', { type: 'ROLL_DICE' }));
    s = settle(applyMove(s, 'p1', { type: 'ADVANCE_PHASE' })); // p1 INVOCATION
    s = {
      ...s,
      players: {
        ...s.players,
        p1: { ...s.players.p1, hand: [afterlife], hasInvokedThisTurn: false }
      }
    };
    s = settle(
      applyMove(s, 'p1', {
        type: 'ACTIVATE_POWER_AREA_CARD',
        cardInstanceId: afterlife,
        slotIndex: 0,
        targets: { targetCardInstanceId: little, powerSlotIndex: 0 }
      })
    );
    expect(s.players.p1.columns[0].cards).toEqual([newborn, little]);
    expect(s.players.p1.hasInvokedThisTurn).toBe(false);
  });

  it('resolves Toy Colonel Ark shuffle + Toy Soldier draw and Herald of Abundance Ark multi-invoke', () => {
    let s = setupMainPhase(205);
    const toyColonel = findCard(s, 'p1', 'AMFOIT0013');
    const toySoldier1 = findCard(s, 'p1', 'AMFOIT0010', 0);
    const toySoldier2 = findCard(s, 'p1', 'AMFOIT0010', 1);
    const toySergeant = findCard(s, 'p1', 'AMFOIT0024');
    const abundance = findCard(s, 'p1', 'AMFOIT0023');
    const heraldMiracle = findCard(s, 'p1', 'AMFOIT0021');
    const heraldBattle = findCard(s, 'p1', 'AMFOIT0022');

    s = {
      ...s,
      players: {
        ...s.players,
        p1: {
          ...s.players.p1,
          hand: [],
          ark: [toySoldier1, toySoldier2, toySergeant],
          columns: [
            { cards: [toyColonel], lockedForInvocationsThisTurn: false },
            { cards: [abundance], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ]
        }
      }
    };

    const oppHandBefore = s.players.p2.hand.length;
    // Herald of Abundance invokes Toy Soldier (Lv1) into Column 2 -> opp draws 1 card
    s = settle(
      applyMove(s, 'p1', {
        type: 'ACTIVATE_HERO_SKILL',
        cardInstanceId: abundance,
        targets: { columnIndex: 2 }
      })
    );
    expect(s.players.p1.columns[2].cards).toEqual([toySoldier1]);
    expect(s.players.p2.hand.length).toBe(oppHandBefore + 1);

    // Toy Colonel shuffles remaining Toy Soldier (x1) and Toy Sergeant into deck, draws 1 for Toy Soldier
    const p1HandBefore = s.players.p1.hand.length;
    s = settle(
      applyMove(s, 'p1', {
        type: 'ACTIVATE_HERO_SKILL',
        cardInstanceId: toyColonel,
        targets: {}
      })
    );
    expect(s.players.p1.ark).not.toContain(toySoldier2);
    expect(s.players.p1.ark).not.toContain(toySergeant);
    expect(s.players.p1.hand.length).toBe(p1HandBefore + 1);

    // Put heraldMiracle (Lv1) and heraldBattle (Lv2) in Ark -> test Herald of Abundance invokes chain [Lv1, Lv2]
    s = {
      ...s,
      cards: {
        ...s.cards,
        [abundance]: { ...s.cards[abundance]!, skillUsedThisTurn: false }
      },
      players: {
        ...s.players,
        p1: {
          ...s.players.p1,
          ark: [heraldMiracle, heraldBattle],
          columns: [
            { cards: [toyColonel], lockedForInvocationsThisTurn: false },
            { cards: [abundance], lockedForInvocationsThisTurn: false },
            { cards: [], lockedForInvocationsThisTurn: false }
          ]
        }
      }
    };
    const oppHandBeforeChain = s.players.p2.hand.length;
    s = settle(
      applyMove(s, 'p1', {
        type: 'ACTIVATE_HERO_SKILL',
        cardInstanceId: abundance,
        targets: { columnIndex: 2 }
      })
    );
    expect(s.players.p1.columns[2].cards).toEqual([heraldMiracle, heraldBattle]);
    expect(s.players.p2.hand.length).toBe(oppHandBeforeChain + 2);
  });

  it('completes seeded AI matches for Amazonica Force against Gladiator Heart and Mage Wisdom without errors', () => {
    const amazonica = getDeckRecipe('amazonica-force');
    const opponents = [getDeckRecipe('gladiators-heart'), getDeckRecipe('mages-wisdom')];

    for (const oppDeck of opponents) {
      for (let seed = 4100; seed < 4105; seed++) {
        let state = createMatch({
          seed,
          p1Deck: amazonica,
          p2Deck: oppDeck,
          bluffMode: { p1: true, p2: true }
        });
        let steps = 0;
        while (state.winner === null && steps < 2500) {
          const actor = state.priority.kind === 'NONE' ? state.turnPlayer : state.priority.holder;
          const move = chooseAIMove(getPlayerView(state, actor));
          state = applyMove(state, actor, move);
          steps++;
        }
        expect(state.winner, `Amazonica vs ${oppDeck.id} seed ${seed} timed out`).not.toBeNull();
      }
    }
  }, 30_000);
});
