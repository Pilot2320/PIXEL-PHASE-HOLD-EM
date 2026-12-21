import { CardPhase, DeckThemeId, Rank, Suit } from '../engine/types';
import { SUIT_VISUALS } from './deckThemes';

export const PIXEL_W = 40;
export const PIXEL_H = 54;

function px(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  w = 1,
  h = 1
): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function circle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string
): void {
  ctx.fillStyle = color;
  const r2 = r * r;
  for (let dy = -Math.ceil(r); dy <= Math.ceil(r); dy++) {
    for (let dx = -Math.ceil(r); dx <= Math.ceil(r); dx++) {
      if (dx * dx + dy * dy <= r2) {
        ctx.fillRect(Math.round(cx + dx), Math.round(cy + dy), 1, 1);
      }
    }
  }
}

function pixelLine(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: string
): void {
  ctx.fillStyle = color;
  let ix0 = Math.round(x0);
  let iy0 = Math.round(y0);
  const ix1 = Math.round(x1);
  const iy1 = Math.round(y1);
  const dx = Math.abs(ix1 - ix0);
  const dy = Math.abs(iy1 - iy0);
  const sx = ix0 < ix1 ? 1 : -1;
  const sy = iy0 < iy1 ? 1 : -1;
  let err = dx - dy;

  while (true) {
    ctx.fillRect(ix0, iy0, 1, 1);
    if (ix0 === ix1 && iy0 === iy1) break;
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      ix0 += sx;
    }
    if (e2 < dx) {
      err += dx;
      iy0 += sy;
    }
  }
}

/* ============================================================================
 * DECK 1: CRIMSON BIOME (Fantasy Biomes & Ancient Titans)
 * ==========================================================================*/
function drawCrimsonBiomeScene(
  ctx: CanvasRenderingContext2D,
  rank: Rank,
  suit: Suit,
  phase: CardPhase,
  tick: number
): void {
  const suitCol = SUIT_VISUALS[suit].stripeColor;
  if (phase === 1) {
    px(ctx, 0, 0, '#0d1326', PIXEL_W, 18);
    px(ctx, 0, 18, '#141d38', PIXEL_W, 18);
    px(ctx, 0, 36, '#1b2647', PIXEL_W, 18);
    const stars = [
      [5, 6],
      [14, 4],
      [25, 8],
      [9, 15],
    ];
    for (let i = 0; i < stars.length; i++) {
      px(
        ctx,
        stars[i][0],
        stars[i][1],
        (tick + i * 3) % 10 < 7 ? '#a9c1ff' : '#53689e'
      );
    }
  } else if (phase === 2) {
    px(ctx, 0, 0, '#220915', PIXEL_W, 16);
    px(ctx, 0, 16, '#360e1e', PIXEL_W, 20);
    px(ctx, 0, 36, '#4a1428', PIXEL_W, 18);
    for (let i = 0; i < 6; i++) {
      const ex = (i * 7 + tick * 2) % 38;
      const ey = 46 - ((tick * 2 + i * 9) % 38);
      px(ctx, ex + 1, ey, i % 2 === 0 ? '#ff6b6b' : '#ffd166');
    }
  } else {
    px(ctx, 0, 0, tick % 6 === 0 ? '#4c0b1d' : '#2d0618', PIXEL_W, 14);
    px(ctx, 0, 14, '#590d22', PIXEL_W, 18);
    px(ctx, 0, 32, '#800f2f', PIXEL_W, 22);
    for (let i = 0; i < 10; i++) {
      const pxX = ((i * 11 + tick * 3) % 36) + 2;
      const pxY = 46 - ((tick * 3 + i * 7) % 42);
      px(ctx, pxX, pxY, i % 3 === 0 ? '#fff3b0' : '#ff4d6d');
    }
  }

  px(
    ctx,
    0,
    48,
    phase === 1 ? '#38b000' : phase === 2 ? '#bc4749' : '#ffb703',
    PIXEL_W,
    2
  );
  px(
    ctx,
    0,
    50,
    phase === 1 ? '#6c462f' : phase === 2 ? '#4a2531' : '#3d0c11',
    PIXEL_W,
    4
  );
  for (let gx = 0; gx < PIXEL_W; gx += 5) {
    px(ctx, gx, 49, suitCol, 2, 1);
  }

  const bob = Math.round(Math.sin(tick * 0.6) * 1.5);
  const cx = 20 + (phase === 3 ? Math.round(Math.sin(tick * 1.1) * 3) : 0);
  const cy = 23 + bob;

  if (rank === 11) {
    // Jack: Ancient Watcher Eye (Phase 1 iris -> Phase 2 fanged maw -> Phase 3 furious dash)
    if (phase === 1) {
      pixelLine(ctx, cx - 3, cy - 6, cx - 5, cy - 11, '#c1121f');
      pixelLine(ctx, cx, cy - 7, cx + 1, cy - 12, '#e63946');
      pixelLine(ctx, cx + 3, cy - 6, cx + 6, cy - 11, '#c1121f');
      circle(ctx, cx, cy, 7.2, '#f1faee');
      circle(ctx, cx, cy + 2, 3.3, '#1d3557');
      circle(ctx, cx, cy + 2, 2.3, '#457b9d');
      px(ctx, cx - 1, cy + 2, '#0b090a', 2, 2);
    } else if (phase === 2) {
      const mx = 20 + Math.round(Math.cos(tick * 0.6) * 2);
      pixelLine(ctx, mx - 4, cy - 6, mx - 7, cy - 13, '#d90429');
      pixelLine(ctx, mx + 4, cy - 6, mx + 7, cy - 13, '#d90429');
      circle(ctx, mx, cy, 7.8, '#f8edeb');
      const jawOpen = tick % 4 < 2 ? 4 : 5;
      px(ctx, mx - 5, cy + 1, '#590d22', 11, jawOpen);
      for (let fx = mx - 4; fx <= mx + 4; fx += 2) {
        px(ctx, fx, cy + 1, '#ffffff', 1, 2);
        px(ctx, fx + 1, cy + jawOpen - 1, '#ffffff', 1, 2);
      }
    } else {
      const dashOffset = Math.round(Math.sin(tick * 1.1) * 5);
      const dx = 20 + dashOffset;
      circle(
        ctx,
        dx - Math.sign(dashOffset || 1) * 5,
        cy - 3,
        6.8,
        'rgba(230, 57, 70, 0.42)'
      );
      circle(ctx, dx, cy, 8.2, '#ffe5ec');
      px(ctx, dx - 6, cy, '#3c0919', 13, 6);
      px(ctx, dx - 4, cy + 2, '#ff4d6d', 9, 2);
      for (let fx = dx - 5; fx <= dx + 5; fx += 2) {
        px(ctx, fx, cy, '#fff3b0', 1, 2);
        px(ctx, fx + 1, cy + 4, '#fff3b0', 1, 2);
      }
    }
  } else if (rank === 14) {
    // Ace: Lunar Titan
    const skin = phase === 3 ? '#64dfdf' : '#4ea8de';
    px(ctx, 8, 17, '#2b2d42', 24, 14);
    circle(ctx, 20, 15, 7, skin);
    px(ctx, 5, 24 + bob, skin, 5, 5);
    px(ctx, 30, 24 - bob, skin, 5, 5);
    if (phase === 1) {
      px(ctx, 19, 12, '#1d3557', 2, 3);
    } else if (phase === 2) {
      circle(ctx, 20, 12, 2, '#80ffdb');
      circle(ctx, 20, 28, 2.5, '#ff4d6d');
    } else {
      circle(ctx, 20, 12, 2.6, '#ffffff');
      px(ctx, 18, 14, '#80ffdb', 5, 34);
      px(ctx, 19, 14, '#ffffff', 3, 34);
    }
  } else if (rank === 13) {
    // King: Sea Leviathan
    const bodyCol =
      phase === 1 ? '#00b4d8' : phase === 2 ? '#1d3557' : '#3a0ca3';
    px(ctx, cx - 3, cy - 8, phase === 3 ? '#7209b7' : '#48cae4', 7, 4);
    circle(ctx, cx, cy, 6.2, bodyCol);
    px(ctx, cx + 3, cy - 1, phase === 1 ? '#03045e' : '#ffd60a', 2, 2);
    if (phase >= 2) {
      for (let wy = 24; wy < 47; wy += 3) {
        px(ctx, 4, wy, '#4cc9f0', 4, 2);
      }
    }
  } else if (rank === 12) {
    // Queen: Carnivorous Blossom
    pixelLine(ctx, 2, 3, cx, cy, '#2d6a4f');
    pixelLine(ctx, 37, 3, cx, cy, '#2d6a4f');
    if (phase === 1) {
      circle(ctx, cx, cy, 6.5, '#ff70a6');
      circle(ctx, cx, cy + 1, 4.5, '#ff477e');
    } else {
      circle(ctx, cx, cy, 7.2, '#40916c');
      px(ctx, cx - 5, cy, '#3c0919', 11, 6);
      for (let fx = cx - 4; fx <= cx + 4; fx += 2) {
        px(ctx, fx, cy, '#f1faee', 1, 2);
        px(ctx, fx + 1, cy + 4, '#f1faee', 1, 2);
      }
    }
  } else {
    const col = rank <= 4 ? '#52b788' : rank <= 7 ? '#ffb703' : '#e63946';
    circle(ctx, cx, cy, 4.8 + (rank % 3), phase === 3 ? '#ff4d6d' : col);
    px(ctx, cx - 3, cy - 1, phase >= 2 ? '#fff3b0' : '#111111', 2, 2);
    px(ctx, cx + 2, cy - 1, phase >= 2 ? '#fff3b0' : '#111111', 2, 2);
    if (phase >= 2) {
      pixelLine(ctx, cx, cy + 5, 19, 41, '#ffd166');
    }
    if (phase === 3) {
      pixelLine(ctx, cx - 3, cy + 4, 13, 41, '#80ffdb');
      pixelLine(ctx, cx + 3, cy + 4, 27, 41, '#80ffdb');
    }
  }

  // Adventurer hero at bottom
  const stepX = phase === 1 ? 18 : 18 + Math.round(Math.sin(tick * 0.7) * 3);
  px(
    ctx,
    stepX,
    42,
    phase === 1 ? '#adb5bd' : phase === 2 ? '#e63946' : '#ffb703',
    3,
    4
  );
  px(ctx, stepX, 46, '#343a40', 3, 2);
  if (phase >= 2) {
    const beamY = 36 - ((tick * 4) % 16);
    pixelLine(ctx, stepX, beamY, stepX + 3, beamY - 2, '#80ffdb');
  }
}

/* ============================================================================
 * DECK 2: HELLBREACH (Sci-Fi Inferno & Armored Marine)
 * ==========================================================================*/
function drawHellbreachScene(
  ctx: CanvasRenderingContext2D,
  rank: Rank,
  suit: Suit,
  phase: CardPhase,
  tick: number
): void {
  const suitCol = SUIT_VISUALS[suit].stripeColor;
  if (phase === 1) {
    px(ctx, 0, 0, '#1a1414', PIXEL_W, 20);
    px(ctx, 0, 20, '#2a1a17', PIXEL_W, 28);
    px(ctx, 3, 0, '#2f343a', 4, 48);
    px(ctx, 33, 0, '#2f343a', 4, 48);
  } else if (phase === 2) {
    px(ctx, 0, 0, '#3b0909', PIXEL_W, 18);
    px(ctx, 0, 18, '#5c120e', PIXEL_W, 30);
    for (let i = 0; i < 7; i++) {
      px(
        ctx,
        (i * 9 + tick * 2) % 38,
        45 - ((tick * 3 + i * 7) % 38),
        '#ff6d00'
      );
    }
  } else {
    px(ctx, 0, 0, tick % 4 === 0 ? '#4f000b' : '#2b0909', PIXEL_W, 16);
    px(ctx, 0, 16, '#7a0d0d', PIXEL_W, 32);
    for (let i = 0; i < 10; i++) {
      px(
        ctx,
        (i * 7 + tick * 3) % 38,
        44 - ((tick * 4 + i * 5) % 40),
        i % 2 === 0 ? '#70e000' : '#ffb703'
      );
    }
  }

  px(ctx, 0, 47, phase === 3 ? '#70e000' : '#ff5400', PIXEL_W, 2);
  px(ctx, 0, 49, '#1f2421', PIXEL_W, 5);
  for (let gx = 1; gx < PIXEL_W; gx += 5) {
    px(ctx, gx, 50, suitCol, 2, 2);
  }

  const bob = Math.round(Math.sin(tick * 0.6) * 1.5);
  const cx = 20 + (phase === 3 ? Math.round(Math.sin(tick * 1.2) * 3) : 0);
  const cy = 22 + bob;

  if (rank === 11) {
    // Jack: Cyber-Goliath
    px(ctx, cx - 7, cy - 8, '#a47148', 3, 4);
    px(ctx, cx + 5, cy - 8, '#a47148', 3, 4);
    circle(ctx, cx, cy, 7.2, '#7f4f24');
    px(ctx, cx - 3, cy - 3, phase >= 2 ? '#70e000' : '#ff0a54', 2, 2);
    px(ctx, cx + 2, cy - 3, '#ff0a54', 2, 2);
    px(ctx, cx + 6, cy - 1, '#6c757d', 5, 6);
    if (phase >= 2) {
      const ry = cy + 6 + ((tick * 4) % 14);
      px(ctx, cx + 7, ry, '#ffb703', 2, 4);
      px(ctx, cx + 7, ry - 2, '#ff0a54', 2, 2);
    }
    if (phase === 3) {
      pixelLine(ctx, cx + 8, cy + 4, 19, 41, '#ff0a54');
      pixelLine(ctx, cx - 5, cy + 3, 16, 41, '#ffb703');
    }
  } else if (rank === 14) {
    // Ace: Abyss Idol
    pixelLine(ctx, cx - 6, cy - 4, cx - 13, cy - 11, '#5c4033');
    pixelLine(ctx, cx + 6, cy - 4, cx + 13, cy - 11, '#5c4033');
    circle(ctx, cx, cy, 8.2, '#8d5b4c');
    px(ctx, cx - 4, cy - 6, '#ef233c', 9, 3);
    px(ctx, cx - 4, cy - 1, phase >= 2 ? '#ffb703' : '#ff0a54', 3, 2);
    px(ctx, cx + 2, cy - 1, phase >= 2 ? '#ffb703' : '#ff0a54', 3, 2);
    if (phase >= 2) {
      pixelLine(ctx, cx, cy - 4, 20, 42, '#ff4d6d');
    }
    if (phase === 3) {
      px(ctx, 18, cy + 2, '#ffb703', 5, 22);
      px(ctx, 19, cy + 2, '#ffffff', 3, 22);
    }
  } else if (rank === 13) {
    // King: Axe Herald
    circle(ctx, cx, cy, 6.2, '#343a40');
    px(ctx, cx - 3, cy - 2, '#ff0a54', 2, 1);
    px(ctx, cx + 2, cy - 2, '#ff0a54', 2, 1);
    if (phase >= 2) {
      px(ctx, cx + 5, cy - 5, '#ff0a54', 6, 9);
      px(ctx, cx + 7, cy - 3, '#ffb703', 3, 5);
    }
    if (phase === 3) {
      pixelLine(ctx, cx + 6, cy + 2, 15, 41, '#ff0a54');
      circle(ctx, cx - 9, cy + 4, 3, '#70e000');
    }
  } else if (rank === 8 || rank === 12) {
    // Crimson Cyclops / Mecha-Arachnid
    circle(ctx, cx, cy, 7.2, rank === 8 ? '#d90429' : '#d4a373');
    circle(ctx, cx, cy - 1, 2.2, '#70e000');
    if (phase >= 2) {
      px(ctx, cx - 4, cy + 2, '#1d3557', 9, 4);
      circle(ctx, cx, cy + 7 + (tick % 6), 2, '#4cc9f0');
    }
    if (phase === 3) {
      pixelLine(ctx, cx - 2, cy + 4, 15, 41, '#4cc9f0');
      pixelLine(ctx, cx + 2, cy + 4, 24, 41, '#70e000');
    }
  } else {
    const fiendCol = rank >= 9 ? '#e85d04' : rank >= 6 ? '#adb5bd' : '#9d4edd';
    circle(ctx, cx, cy, 5.5, fiendCol);
    px(ctx, cx - 3, cy - 2, '#ffb703', 2, 2);
    px(ctx, cx + 2, cy - 2, '#ffb703', 2, 2);
    if (phase >= 2) {
      circle(ctx, cx, cy + 8 + (tick % 6), 2, '#ff6d00');
    }
    if (phase === 3) {
      pixelLine(ctx, cx - 4, cy, 16, 41, '#70e000');
      pixelLine(ctx, cx + 4, cy, 24, 41, '#ff5400');
    }
  }

  // Armored space marine at bottom
  const sx = phase === 1 ? 18 : 18 + Math.round(Math.sin(tick * 0.8) * 3);
  px(ctx, sx, 41, '#386641', 4, 2);
  px(ctx, sx + 1, 42, '#4cc9f0', 2, 1);
  px(ctx, sx, 43, '#2d6a4f', 4, 3);
  if (phase === 2) {
    pixelLine(ctx, sx + 2, 40, sx + 2, 30, '#ffb703');
  } else if (phase === 3) {
    const orbY = 36 - ((tick * 3) % 15);
    circle(ctx, 20, orbY, 2.8, '#70e000');
    circle(ctx, 20, orbY, 1.4, '#ffffff');
  }
}

/* ============================================================================
 * DECK 3: BLIGHT CITADEL (Gothic Alchemical Dungeon)
 * ==========================================================================*/
function drawBlightCitadelScene(
  ctx: CanvasRenderingContext2D,
  rank: Rank,
  suit: Suit,
  phase: CardPhase,
  tick: number
): void {
  const suitCol = SUIT_VISUALS[suit].stripeColor;
  if (phase === 1) {
    px(ctx, 0, 0, '#0b132b', PIXEL_W, 24);
    px(ctx, 0, 24, '#1c2541', PIXEL_W, 24);
    pixelLine(ctx, 7, 0, 7, 18, '#3a506b');
    pixelLine(ctx, 32, 0, 32, 15, '#3a506b');
  } else if (phase === 2) {
    px(ctx, 0, 0, '#240046', PIXEL_W, 20);
    px(ctx, 0, 20, '#3c096c', PIXEL_W, 28);
    for (let i = 0; i < 6; i++) {
      px(
        ctx,
        (i * 8 + tick * 2) % 38,
        44 - ((tick * 2 + i * 7) % 36),
        '#00f5d4'
      );
    }
  } else {
    px(ctx, 0, 0, '#370617', PIXEL_W, 16);
    px(ctx, 0, 16, '#5a189a', PIXEL_W, 32);
    for (let i = 0; i < 10; i++) {
      px(
        ctx,
        (i * 7 + tick * 3) % 38,
        45 - ((tick * 4 + i * 6) % 40),
        i % 2 === 0 ? '#00f5d4' : '#ffbe0b'
      );
    }
  }

  px(ctx, 0, 48, phase === 3 ? '#00f5d4' : '#5bc0be', PIXEL_W, 2);
  px(ctx, 0, 50, '#141b2d', PIXEL_W, 4);
  for (let gx = 0; gx < PIXEL_W; gx += 5) {
    px(ctx, gx, 49, suitCol, 2, 1);
  }

  const bob = Math.round(Math.sin(tick * 0.65) * 1.5);
  const cx = 20 + (phase === 3 ? Math.round(Math.cos(tick * 1.1) * 4) : 0);
  const cy = 22 + bob;

  if (rank === 11) {
    // Jack: Chronos Warden
    circle(ctx, cx, cy - 3, 4.2, '#7209b7');
    px(ctx, cx - 1, cy - 3, '#00f5d4', 3, 1);
    px(ctx, cx - 4, cy + 1, '#3c096c', 9, 7);
    pixelLine(ctx, cx - 4, cy + 2, cx - 11, cy - 2, '#e0fbfc');
    pixelLine(ctx, cx + 4, cy + 2, cx + 11, cy - 2, '#e0fbfc');
    if (phase >= 2) {
      pixelLine(ctx, 5, 16, 35, 29, '#ff006e');
    }
    if (phase === 3) {
      pixelLine(ctx, 35, 14, 5, 31, '#00f5d4');
      pixelLine(ctx, 20, 8, 20, 40, '#ffbe0b');
    }
  } else if (rank === 13) {
    // King: Throne Vanguard
    px(ctx, cx - 5, cy - 7, '#ffd166', 11, 4);
    circle(ctx, cx, cy, 7.2, '#3a506b');
    pixelLine(ctx, cx - 12, cy + 4, cx + 12, cy - 4, '#00f5d4');
    if (phase >= 2) {
      px(ctx, 5, 12, '#ef233c', 3, 14);
      px(ctx, 32, 12, '#ef233c', 3, 14);
    }
    if (phase === 3) {
      px(ctx, 6, 45, '#ffbe0b', 28, 3);
    }
  } else if (rank === 14) {
    // Ace: Grand Alchemist
    circle(ctx, cx, cy - 2, 6.5, '#00bbf9');
    px(ctx, cx - 2, cy - 3, '#fff3b0', 5, 2);
    px(ctx, cx - 5, cy + 3, '#1d3557', 11, 7);
    if (phase >= 2) {
      circle(ctx, cx, cy, 9.5, 'rgba(0, 245, 212, 0.25)');
    }
    if (phase === 3) {
      px(ctx, 18, cy + 4, '#00f5d4', 4, 22);
      pixelLine(ctx, 10, cy + 2, 10, 46, '#ff006e');
      pixelLine(ctx, 30, cy + 2, 30, 46, '#ff006e');
    }
  } else {
    circle(ctx, cx, cy, 6, rank === 9 ? '#ff006e' : '#7209b7');
    circle(ctx, cx, cy, 2.4, '#00f5d4');
    if (phase >= 2) {
      circle(ctx, cx, cy, 8, 'rgba(255, 0, 110, 0.28)');
      pixelLine(ctx, cx, cy + 5, 19, 41, '#ff006e');
    }
    if (phase === 3) {
      pixelLine(ctx, cx - 5, cy + 2, 12, 42, '#00f5d4');
      pixelLine(ctx, cx + 5, cy + 2, 28, 42, '#ffbe0b');
    }
  }

  // Flame-headed rogue hero at bottom
  const bx = phase === 1 ? 18 : 18 + Math.round(Math.sin(tick * 0.8) * 3);
  px(ctx, bx + 1, 40 - (tick % 2), '#ff006e', 2, 3);
  px(ctx, bx + 1, 41, '#00f5d4', 1, 2);
  px(ctx, bx, 43, '#4361ee', 3, 3);
  px(ctx, bx - 3, 43, '#ef233c', 3, 1);
}

/* ============================================================================
 * DECK 4: VOID NEST (Subterranean Spirit Cavern)
 * ==========================================================================*/
function drawVoidNestScene(
  ctx: CanvasRenderingContext2D,
  rank: Rank,
  suit: Suit,
  phase: CardPhase,
  tick: number
): void {
  const suitCol = SUIT_VISUALS[suit].stripeColor;
  if (phase === 1) {
    px(ctx, 0, 0, '#0b1320', PIXEL_W, 20);
    px(ctx, 0, 20, '#16243b', PIXEL_W, 28);
    for (let i = 0; i < 5; i++) {
      px(ctx, 6 + i * 7, (tick * 2 + i * 9) % 45, '#90e0ef', 1, 2);
    }
  } else if (phase === 2) {
    px(ctx, 0, 0, '#261107', PIXEL_W, 18);
    px(ctx, 0, 18, '#471d08', PIXEL_W, 30);
    for (let i = 0; i < 7; i++) {
      circle(
        ctx,
        ((i * 7 + tick) % 36) + 2,
        44 - ((tick * 2 + i * 8) % 38),
        1.1,
        '#ff7b00'
      );
    }
  } else {
    px(ctx, 0, 0, '#2b1d0e', PIXEL_W, 15);
    px(ctx, 0, 15, '#5c3d14', PIXEL_W, 33);
    for (let i = 0; i < 9; i++) {
      px(
        ctx,
        (i * 9 + tick * 2) % 38,
        44 - ((tick * 3 + i * 5) % 40),
        i % 2 === 0 ? '#fff3b0' : '#000000',
        1,
        2
      );
    }
  }

  px(ctx, 0, 48, phase === 3 ? '#fff3b0' : '#adb5bd', PIXEL_W, 1);
  px(ctx, 0, 49, '#0d1117', PIXEL_W, 5);
  for (let gx = 0; gx < PIXEL_W; gx += 5) {
    px(ctx, gx, 50, suitCol, 2, 1);
  }

  const bob = Math.round(Math.sin(tick * 0.6) * 1.5);
  const cx = 20 + (phase === 3 ? Math.round(Math.sin(tick * 1.1) * 3) : 0);
  const cy = 22 + bob;

  if (rank === 11) {
    // Jack: Silk Needle Duelist
    pixelLine(ctx, cx - 3, cy - 3, cx - 5, cy - 10, '#ffffff');
    pixelLine(ctx, cx + 3, cy - 3, cx + 5, cy - 10, '#ffffff');
    circle(ctx, cx, cy - 2, 3.6, '#ffffff');
    px(ctx, cx - 2, cy - 2, '#000000', 1, 2);
    px(ctx, cx + 2, cy - 2, '#000000', 1, 2);
    px(ctx, cx - 4, cy + 2, '#d90429', 9, 7);
    pixelLine(ctx, cx - 9, cy + 4, cx + 10, cy + 1, '#e9ecef');
    if (phase >= 2) {
      pixelLine(ctx, cx - 10, cy - 5, cx + 10, cy + 9, '#ffffff');
      pixelLine(ctx, cx + 10, cy - 5, cx - 10, cy + 9, '#ffffff');
    }
    if (phase === 3) {
      circle(ctx, cx, cy + 1, 10, 'rgba(255, 255, 255, 0.28)');
      pixelLine(ctx, 4, cy + 2, 36, cy + 2, '#fff3b0');
    }
  } else if (rank === 12) {
    // Queen: Flame Maestro
    pixelLine(ctx, cx - 2, cy - 3, cx - 4, cy - 9, '#1a1a1a');
    pixelLine(ctx, cx + 2, cy - 3, cx + 4, cy - 9, '#1a1a1a');
    circle(ctx, cx, cy - 2, 4, '#f8f9fa');
    px(ctx, cx - 3, cy - 2, '#ff0a54', 2, 2);
    px(ctx, cx + 2, cy - 2, '#ff0a54', 2, 2);
    px(ctx, cx - 5, cy + 2, phase >= 2 ? '#d90429' : '#2b2d42', 11, 8);
    if (phase >= 2) {
      px(ctx, 8, 12, '#ff0a54', 3, 34);
    }
    if (phase === 3) {
      px(ctx, 29, 12, '#ff4d6d', 3, 34);
      px(ctx, 18, 10, '#ffb703', 4, 36);
    }
  } else if (rank === 13) {
    // King: Hollow Guardian
    pixelLine(ctx, cx - 3, cy - 3, cx - 6, cy - 12, '#ffffff');
    pixelLine(ctx, cx + 3, cy - 3, cx + 6, cy - 12, '#ffffff');
    circle(ctx, cx, cy - 1, 4.5, '#ffffff');
    px(ctx, cx - 2, cy - 1, phase === 2 ? '#ff7b00' : '#000000', 2, 2);
    px(ctx, cx + 1, cy - 1, phase === 2 ? '#ff7b00' : '#000000', 2, 2);
    px(ctx, cx - 4, cy + 3, '#ced4da', 9, 7);
    if (phase >= 2) {
      for (let sx = 6; sx <= 34; sx += 7) {
        pixelLine(ctx, sx, 12, sx, 44, phase === 2 ? '#ff7b00' : '#ffffff');
      }
    }
  } else if (rank === 14) {
    // Ace: Sun Moth Deity
    pixelLine(ctx, cx, cy - 5, cx, cy - 12, '#fff3b0');
    pixelLine(ctx, cx - 3, cy - 4, cx - 7, cy - 10, '#ffd166');
    pixelLine(ctx, cx + 3, cy - 4, cx + 7, cy - 10, '#ffd166');
    px(ctx, cx - 12, cy - 2, '#f8f9fa', 25, 6);
    circle(ctx, cx, cy, 4.8, '#fff3b0');
    px(ctx, cx - 3, cy - 1, '#ffb703', 2, 2);
    px(ctx, cx + 2, cy - 1, '#ffb703', 2, 2);
    if (phase >= 2) {
      pixelLine(ctx, cx, cy, 8, 42, '#ffd166');
      pixelLine(ctx, cx, cy, 32, 42, '#ffd166');
    }
    if (phase === 3) {
      px(ctx, 17, cy + 2, '#fff3b0', 6, 25);
      px(ctx, 19, cy + 2, '#ffffff', 2, 25);
    }
  } else {
    circle(ctx, cx, cy, 5.2, phase >= 2 ? '#ff7b00' : '#e9ecef');
    px(ctx, cx - 2, cy - 1, '#0b090a', 2, 2);
    px(ctx, cx + 1, cy - 1, '#0b090a', 2, 2);
    if (phase >= 2) {
      circle(ctx, cx - 5, cy + 8, 1.5, '#ff7b00');
      circle(ctx, cx, cy + 9, 1.5, '#ff7b00');
      circle(ctx, cx + 5, cy + 8, 1.5, '#ff7b00');
    }
    if (phase === 3) {
      pixelLine(ctx, cx, cy + 3, 20, 42, '#fff3b0');
    }
  }

  // Masked cavern wanderer at bottom
  const kx = phase === 1 ? 18 : 18 + Math.round(Math.sin(tick * 0.7) * 3);
  px(ctx, kx, 40, '#ffffff', 1, 2);
  px(ctx, kx + 3, 40, '#ffffff', 1, 2);
  px(ctx, kx, 42, '#ffffff', 4, 3);
  px(ctx, kx + 1, 43, '#000000', 1, 1);
  px(ctx, kx + 2, 43, '#000000', 1, 1);
  px(ctx, kx, 45, '#1d2d44', 4, 3);
  if (phase === 3) {
    px(ctx, kx - 1, 31, 'rgba(0, 0, 0, 0.7)', 6, 9);
    pixelLine(ctx, kx + 1, 39, kx + 1, 28, '#ffffff');
  }
}

/* ============================================================================
 * PUBLIC RENDER ENTRYPOINTS
 * ==========================================================================*/
export function renderCardSceneToCanvas(
  ctx: CanvasRenderingContext2D,
  rank: Rank,
  suit: Suit,
  phase: CardPhase,
  tick: number,
  deckTheme: DeckThemeId = 'crimson_biome'
): void {
  ctx.clearRect(0, 0, PIXEL_W, PIXEL_H);

  switch (deckTheme) {
    case 'hellbreach':
      drawHellbreachScene(ctx, rank, suit, phase, tick);
      break;
    case 'blight_citadel':
      drawBlightCitadelScene(ctx, rank, suit, phase, tick);
      break;
    case 'void_nest':
      drawVoidNestScene(ctx, rank, suit, phase, tick);
      break;
    case 'crimson_biome':
    default:
      drawCrimsonBiomeScene(ctx, rank, suit, phase, tick);
      break;
  }
}

export function renderCardBackToCanvas(
  ctx: CanvasRenderingContext2D,
  tick: number,
  deckTheme: DeckThemeId = 'crimson_biome'
): void {
  ctx.clearRect(0, 0, PIXEL_W, PIXEL_H);

  if (deckTheme === 'hellbreach') {
    px(ctx, 0, 0, '#140c0c', PIXEL_W, PIXEL_H);
    px(ctx, 2, 2, '#241414', PIXEL_W - 4, PIXEL_H - 4);
    px(ctx, 4, 4, '#fb5607', PIXEL_W - 8, 1);
    px(ctx, 4, PIXEL_H - 5, '#fb5607', PIXEL_W - 8, 1);
    const glow = tick % 6 < 3 ? '#ff0a54' : '#fb5607';
    pixelLine(ctx, 13, 16, 27, 16, glow);
    pixelLine(ctx, 20, 16, 20, 36, glow);
    pixelLine(ctx, 14, 22, 20, 34, glow);
    pixelLine(ctx, 26, 22, 20, 34, glow);
    return;
  }

  if (deckTheme === 'blight_citadel') {
    px(ctx, 0, 0, '#0b132b', PIXEL_W, PIXEL_H);
    px(ctx, 2, 2, '#1c2541', PIXEL_W - 4, PIXEL_H - 4);
    px(ctx, 4, 4, '#00f5d4', PIXEL_W - 8, 1);
    px(ctx, 4, PIXEL_H - 5, '#00f5d4', PIXEL_W - 8, 1);
    circle(ctx, 20, 27, 6.5, '#ff006e');
    circle(ctx, 20, 27, 3.2, tick % 6 < 3 ? '#00f5d4' : '#fff3b0');
    return;
  }

  if (deckTheme === 'void_nest') {
    px(ctx, 0, 0, '#0b0f19', PIXEL_W, PIXEL_H);
    px(ctx, 2, 2, '#162033', PIXEL_W - 4, PIXEL_H - 4);
    px(ctx, 4, 4, '#e9ecef', PIXEL_W - 8, 1);
    px(ctx, 4, PIXEL_H - 5, '#e9ecef', PIXEL_W - 8, 1);
    circle(ctx, 20, 27, 5, '#e9ecef');
    circle(ctx, 20, 27, 3, '#162033');
    pixelLine(ctx, 20, 15, 20, 38, '#ffffff');
    pixelLine(ctx, 15, 19, 20, 25, '#ffffff');
    pixelLine(ctx, 25, 19, 20, 25, '#ffffff');
    return;
  }

  // Default Crimson Biome ancient tree emblem
  px(ctx, 0, 0, '#19122b', PIXEL_W, PIXEL_H);
  px(ctx, 2, 2, '#2b1e4a', PIXEL_W - 4, PIXEL_H - 4);
  px(ctx, 4, 4, '#ffd166', PIXEL_W - 8, 1);
  px(ctx, 4, PIXEL_H - 5, '#ffd166', PIXEL_W - 8, 1);
  px(ctx, 18, 27, '#8d5524', 4, 13);
  px(ctx, 16, 38, '#8d5524', 8, 2);
  circle(ctx, 20, 21, 6.5, '#2d6a4f');
  circle(ctx, 16, 23, 4.2, '#40916c');
  circle(ctx, 24, 23, 4.2, '#40916c');
  circle(ctx, 20, 18, 4.8, '#52b788');
  const glow = tick % 8 < 4 ? '#ffd166' : '#80ffdb';
  px(ctx, 11, 16, glow);
  px(ctx, 29, 19, glow);
}
