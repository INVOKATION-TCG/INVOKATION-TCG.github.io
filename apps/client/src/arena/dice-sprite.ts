import { Container, Graphics, Text } from 'pixi.js';

export interface Die25DOptions {
  color: 'BLUE' | 'RED';
  value: number;
  rolled: boolean;
  removed: boolean;
  size?: number;
}

const PIP_LAYOUTS: Record<number, Array<[number, number]>> = {
  1: [[0, 0]],
  2: [
    [-0.28, -0.28],
    [0.28, 0.28]
  ],
  3: [
    [-0.28, -0.28],
    [0, 0],
    [0.28, 0.28]
  ],
  4: [
    [-0.28, -0.28],
    [0.28, -0.28],
    [-0.28, 0.28],
    [0.28, 0.28]
  ],
  5: [
    [-0.28, -0.28],
    [0.28, -0.28],
    [0, 0],
    [-0.28, 0.28],
    [0.28, 0.28]
  ],
  6: [
    [-0.28, -0.3],
    [0.28, -0.3],
    [-0.28, 0],
    [0.28, 0],
    [-0.28, 0.3],
    [0.28, 0.3]
  ]
};

/**
 * Draws a tilted 2.5D cubic d6 with top face, side bevel, drop shadow, and classic white pips.
 */
export function createDie25DNode(opts: Die25DOptions): Container {
  const root = new Container();
  const s = opts.size ?? 44;
  const half = s / 2;
  const depthX = Math.round(s * 0.22);
  const depthY = Math.round(s * 0.22);

  const palette =
    opts.color === 'BLUE'
      ? { front: 0x1d4ed8, top: 0x60a5fa, side: 0x1e3a8a, border: 0xbfdbfe }
      : { front: 0xb91c1c, top: 0xf87171, side: 0x7f1d1d, border: 0xfecaca };

  if (opts.removed) {
    const empty = new Graphics();
    empty.roundRect(-half, -half, s, s, 8);
    empty.stroke({ color: palette.border, width: 1.5, alpha: 0.35 });
    root.addChild(empty);

    const lbl = new Text({
      text: '<1',
      style: { fontFamily: 'system-ui, sans-serif', fontSize: 12, fontWeight: '800', fill: 0x94a3b8 }
    });
    lbl.anchor.set(0.5);
    root.addChild(lbl);
    root.alpha = 0.55;
    return root;
  }

  // Contact shadow on Colosseum sand
  const shadow = new Graphics();
  shadow.ellipse(depthX * 0.4, half + 4, half * 1.1, 7);
  shadow.fill({ color: 0x000000, alpha: 0.42 });
  root.addChild(shadow);

  // 2.5D top extruded face
  const topFace = new Graphics();
  topFace.poly([
    -half,
    -half,
    -half + depthX,
    -half - depthY,
    half + depthX,
    -half - depthY,
    half,
    -half
  ]);
  topFace.fill({ color: palette.top });
  topFace.stroke({ color: palette.border, width: 1, alpha: 0.7 });
  root.addChild(topFace);

  // 2.5D right extruded face
  const rightFace = new Graphics();
  rightFace.poly([
    half,
    -half,
    half + depthX,
    -half - depthY,
    half + depthX,
    half - depthY,
    half,
    half
  ]);
  rightFace.fill({ color: palette.side });
  rightFace.stroke({ color: palette.border, width: 1, alpha: 0.6 });
  root.addChild(rightFace);

  // Front face
  const frontFace = new Graphics();
  frontFace.roundRect(-half, -half, s, s, 6);
  frontFace.fill({ color: palette.front });
  frontFace.stroke({ color: palette.border, width: 1.5, alpha: 0.9 });
  root.addChild(frontFace);

  if (!opts.rolled) {
    root.alpha = 0.55;
    const q = new Text({
      text: '?',
      style: { fontFamily: 'system-ui, sans-serif', fontSize: 18, fontWeight: '900', fill: 0xffffff }
    });
    q.anchor.set(0.5);
    root.addChild(q);
    return root;
  }

  const pips = PIP_LAYOUTS[opts.value];
  if (pips) {
    const pipR = Math.max(3, s * 0.088);
    const pipG = new Graphics();
    for (const [nx, ny] of pips) {
      pipG.circle(nx * s, ny * s, pipR);
      pipG.fill({ color: 0xffffff });
    }
    root.addChild(pipG);
  } else {
    // Values > 6 (Rulebook 6.2 / 6.4)
    const num = new Text({
      text: `${opts.value}`,
      style: {
        fontFamily: 'system-ui, sans-serif',
        fontSize: Math.round(s * 0.44),
        fontWeight: '900',
        fill: 0xfef08a
      }
    });
    num.anchor.set(0.5);
    root.addChild(num);
  }

  return root;
}
