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
      ? {
          front: 0x163978,
          top: 0x3b76cc,
          side: 0x0e234d,
          border: 0xd4a442,
          innerRim: 0x93c5fd
        }
      : {
          front: 0x8f1d1d,
          top: 0xd44545,
          side: 0x560e0e,
          border: 0xd4a442,
          innerRim: 0xfca5a5
        };

  if (opts.removed) {
    const empty = new Graphics();
    empty.roundRect(-half, -half, s, s, 8);
    empty.fill({ color: 0x14110c, alpha: 0.45 });
    empty.stroke({ color: palette.border, width: 1.5, alpha: 0.45 });
    root.addChild(empty);

    const lbl = new Text({
      text: '<1',
      style: { fontFamily: 'system-ui, sans-serif', fontSize: 12, fontWeight: '800', fill: 0xb5a68a }
    });
    lbl.anchor.set(0.5);
    root.addChild(lbl);
    root.alpha = 0.6;
    return root;
  }

  // Contact shadow on Colosseum sand
  const shadow = new Graphics();
  shadow.ellipse(depthX * 0.4, half + 4, half * 1.12, 7.5);
  shadow.fill({ color: 0x090705, alpha: 0.52 });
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
  topFace.stroke({ color: palette.border, width: 1.2, alpha: 0.8 });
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
  rightFace.stroke({ color: palette.border, width: 1.2, alpha: 0.72 });
  root.addChild(rightFace);

  // Front face with antique gold outer trim & recessed inner bevel
  const frontFace = new Graphics();
  frontFace.roundRect(-half, -half, s, s, 6);
  frontFace.fill({ color: palette.front });
  frontFace.stroke({ color: palette.border, width: 1.8, alpha: 0.96 });
  frontFace.roundRect(-half + 3.5, -half + 3.5, s - 7, s - 7, 4);
  frontFace.stroke({ color: palette.innerRim, width: 0.9, alpha: 0.28 });
  root.addChild(frontFace);

  if (!opts.rolled) {
    root.alpha = 0.68;
    const q = new Text({
      text: '?',
      style: {
        fontFamily: 'Cinzel, Georgia, serif',
        fontSize: 19,
        fontWeight: '800',
        fill: 0xf6edd9
      }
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
      const px = nx * s;
      const py = ny * s;
      pipG.circle(px, py, pipR + 1.1);
      pipG.fill({ color: 0x14110c, alpha: 0.42 });
      pipG.circle(px, py, pipR);
      pipG.fill({ color: 0xf6edd9 });
    }
    root.addChild(pipG);
  } else {
    // Values > 6 (Rulebook 6.2 / 6.4)
    const num = new Text({
      text: `${opts.value}`,
      style: {
        fontFamily: 'Cinzel, Georgia, serif',
        fontSize: Math.round(s * 0.44),
        fontWeight: '800',
        fill: 0xf0cb72
      }
    });
    num.anchor.set(0.5);
    root.addChild(num);
  }

  return root;
}
