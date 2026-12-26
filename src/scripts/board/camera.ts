// Where the cards hang, and where the camera has to be to look at them.
// Board units are independent of the screen; the camera's z turns them into pixels.
import { clamp } from '../math';

export interface Point { x: number; y: number }
export interface Camera extends Point { z: number }

/** A card's centre and height in one arrangement of the board. */
export interface Place extends Point { h: number }

export interface Screen { width: number; height: number; tall: boolean }

export interface Layout {
  /** Card width in pixels when you are stopped at it. Cards are laid out at this size, so text stays sharp. */
  cardWidth: number;
  /** Size of a phone card's product picture, in pixels. */
  productSize: number;
  /** Camera at each stop: the start page, then every card. */
  stops: Camera[];
  /** Camera pulled back to show every card. */
  overview: Camera;
  /** Card positions along the tour, and pulled back. */
  near: Place[];
  far: Place[];
}

export const CARD = { width: 480, height: 300 };

const WIDE = {
  box: [-1050, -350, 1050, 350],
  at: [[-810, -200], [-270, -200], [270, -200], [810, -200], [810, 200], [270, 200], [-270, 200], [-810, 200]],
};
const TALL = {
  box: [-505, -690, 505, 690],
  at: [[-255, -540], [255, -540], [255, -180], [-255, -180], [-255, 180], [255, 180], [255, 540], [-255, 540]],
};

export function layOut({ width, height, tall }: Screen): Layout {
  const { box: [left, top, right, bottom], at } = tall ? TALL : WIDE;
  const heading = clamp(width * 0.06, 44, 92); // "Projects", sized in board.css as #over
  const margin = tall ? { top: 128, bottom: 26, side: 12 } : { top: 74 + heading * 1.12 + 36, bottom: 34, side: 28 };
  const inner = width - margin.side * 2;
  const z = Math.min(inner / (right - left), (height - margin.top - margin.bottom) / (bottom - top));
  const spread = clamp(inner / z / (right - left), 1, tall ? 1.7 : 1.3);
  const overview = { x: 0, y: (top + bottom) / 2 + (margin.bottom - margin.top) / 2 / z, z };

  const cardWidth = Math.round(tall ? Math.min(width - 32, 620) : Math.min(width * 0.82, (height - 164) * 1.6, 1500));
  const zoom = cardWidth / CARD.width;
  const projectHeight = tall ? Math.min(height - 148, cardWidth * 1.95) : cardWidth / 1.6;
  const formHeight = tall ? height - 148 : height - 156;

  const far = at.map(([x, y]) => ({ x: x * spread, y, h: CARD.height }));
  const near = at.map(([x, y], i) => ({
    x: tall ? Math.sign(x) * 330 : x * spread,
    y: tall ? (y / 360) * (height / zoom + 60) : y,
    h: (i === at.length - 1 ? formHeight : projectHeight) / zoom,
  }));

  const start = {
    x: near[0].x - CARD.width / 2 - 300 - width / 2,
    y: near[0].y + height * (tall ? 0.16 : -0.16),
    z: 1,
  };
  return {
    cardWidth,
    productSize: clamp(projectHeight - 268 - cardWidth * 0.1, 150, cardWidth * 0.96),
    stops: [start, ...near.map(({ x, y }) => ({ x, y: y + (tall ? 8 : 6) / zoom, z: zoom }))],
    overview,
    near,
    far,
  };
}
