import * as THREE from 'three';
import { createSeededRandom } from '../utils/random';
import type { AnimalSpeciesId, VegetableId } from './FarmCatalog';

export type EquippedItemId =
  | 'hand'
  | 'axe'
  | 'shovel'
  | 'seeds'
  | 'water'
  | 'fence'
  | 'shed'
  | 'paver'
  | 'fishingRod';

export interface PixelTextureKit {
  grass: THREE.CanvasTexture;
  grassFlowers: THREE.CanvasTexture;
  forestMoss: THREE.CanvasTexture;
  sand: THREE.CanvasTexture;
  cobble: THREE.CanvasTexture;
  snow: THREE.CanvasTexture;
  frostShore: THREE.CanvasTexture;
  snowPine: THREE.CanvasTexture;
  iceRock: THREE.CanvasTexture;
  dirtPath: THREE.CanvasTexture;
  tilledSoil: THREE.CanvasTexture;
  wetTilledSoil: THREE.CanvasTexture;
  water: THREE.CanvasTexture;
  dioramaEarth: THREE.CanvasTexture;
  barnWall: THREE.CanvasTexture;
  woodTrim: THREE.CanvasTexture;
  roofShingle: THREE.CanvasTexture;
  stone: THREE.CanvasTexture;
  foliage: THREE.CanvasTexture;
  bark: THREE.CanvasTexture;
  farmerSheet: THREE.CanvasTexture;
  farmerMaleSheet: THREE.CanvasTexture;
  farmerFemaleSheet: THREE.CanvasTexture;
  merchantSprite: THREE.CanvasTexture;
  animals: Record<AnimalSpeciesId, THREE.CanvasTexture>;
  tools: Record<EquippedItemId, THREE.CanvasTexture>;
  wildBadge: THREE.CanvasTexture;
  fishGold: THREE.CanvasTexture;
  fishBlue: THREE.CanvasTexture;
  cropSprout: THREE.CanvasTexture;
  cropGrowing: THREE.CanvasTexture;
  crops: Record<VegetableId, THREE.CanvasTexture>;
  wildflower: THREE.CanvasTexture;
  cattail: THREE.CanvasTexture;
  heartIcon: THREE.CanvasTexture;
  waterDropIcon: THREE.CanvasTexture;
  sparkleIcon: THREE.CanvasTexture;
  fishIcon: THREE.CanvasTexture;
}

function makeCanvas(width: number, height: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not acquire 2D canvas context for pixel textures');
  }
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}

function toPixelTexture(
  canvas: HTMLCanvasElement,
  repeat = false,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function px(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h));
}

function createGrassTexture(withFlowers: boolean, seed: number): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(16, 16);
  const rand = createSeededRandom(seed);
  const greens = ['#6ba846', '#619d3f', '#75b24d', '#5a933a'];

  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      px(ctx, x, y, 1, 1, greens[Math.floor(rand() * greens.length)]);
    }
  }

  const tuftCount = withFlowers ? 5 : 8;
  for (let i = 0; i < tuftCount; i++) {
    const tx = Math.floor(rand() * 14) + 1;
    const ty = Math.floor(rand() * 13) + 2;
    px(ctx, tx, ty, 1, 1, '#4c8131');
    px(ctx, tx, ty - 1, 1, 1, '#84c257');
    if (rand() > 0.5) px(ctx, tx + 1, ty, 1, 1, '#84c257');
  }

  if (withFlowers) {
    const petals = ['#fff6c2', '#ffd166', '#ff9eb5', '#ffffff'];
    for (let i = 0; i < 3; i++) {
      const fx = Math.floor(rand() * 12) + 2;
      const fy = Math.floor(rand() * 12) + 2;
      const color = petals[Math.floor(rand() * petals.length)];
      px(ctx, fx, fy, 1, 1, '#f4b41b');
      px(ctx, fx - 1, fy, 1, 1, color);
      px(ctx, fx + 1, fy, 1, 1, color);
      px(ctx, fx, fy - 1, 1, 1, color);
      px(ctx, fx, fy + 1, 1, 1, color);
    }
  }
  return toPixelTexture(canvas, true);
}

function createDirtPathTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(16, 16);
  const rand = createSeededRandom(202);
  const tones = ['#c89b63', '#bd8f58', '#d2a56c', '#b38550'];

  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      px(ctx, x, y, 1, 1, tones[Math.floor(rand() * tones.length)]);
    }
  }
  for (let i = 0; i < 9; i++) {
    const sx = Math.floor(rand() * 14) + 1;
    const sy = Math.floor(rand() * 14) + 1;
    px(ctx, sx, sy, 1, 1, rand() > 0.5 ? '#9c7042' : '#e0b882');
    if (rand() > 0.6) px(ctx, sx + 1, sy, 1, 1, '#9c7042');
  }
  return toPixelTexture(canvas, true);
}

function createTilledSoilTexture(wet: boolean): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(16, 16);
  const rand = createSeededRandom(wet ? 304 : 303);

  const palette = wet
    ? {
        bg: '#3b2213',
        r0: '#29160b',
        r1: '#482a18',
        r2: '#3e2414',
        r3: '#321c0f',
        hi: '#56341f',
        border: '#211209',
      }
    : {
        bg: '#6e4529',
        r0: '#53321c',
        r1: '#7f5131',
        r2: '#704629',
        r3: '#603b22',
        hi: '#8b5a38',
        border: '#4b2d18',
      };

  px(ctx, 0, 0, 16, 16, palette.bg);
  for (let y = 0; y < 16; y++) {
    const rowMod = y % 4;
    const base =
      rowMod === 0
        ? palette.r0
        : rowMod === 1
          ? palette.r1
          : rowMod === 2
            ? palette.r2
            : palette.r3;
    for (let x = 0; x < 16; x++) {
      px(ctx, x, y, 1, 1, rand() > 0.78 ? palette.hi : base);
    }
  }
  px(ctx, 0, 0, 16, 1, palette.border);
  px(ctx, 0, 15, 16, 1, palette.border);
  px(ctx, 0, 0, 1, 16, palette.border);
  px(ctx, 15, 0, 1, 16, palette.border);
  return toPixelTexture(canvas, true);
}

function createWaterTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(16, 16);
  const rand = createSeededRandom(404);
  const blues = ['#3ea2c4', '#3797b8', '#4ab0d1', '#338ead'];

  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      px(ctx, x, y, 1, 1, blues[Math.floor(rand() * blues.length)]);
    }
  }
  px(ctx, 2, 3, 4, 1, '#9be3f5');
  px(ctx, 10, 6, 3, 1, '#c8f2ff');
  px(ctx, 4, 10, 5, 1, '#9be3f5');
  px(ctx, 11, 13, 3, 1, '#86d6eb');
  return toPixelTexture(canvas, true);
}

function createDioramaEarthTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(16, 16);
  const rand = createSeededRandom(505);
  const tones = ['#5c3d28', '#503421', '#684730', '#482e1c'];

  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      px(ctx, x, y, 1, 1, tones[Math.floor(rand() * tones.length)]);
    }
  }
  for (let x = 0; x < 16; x++) {
    px(ctx, x, 0, 1, 2, '#5a933a');
    if (rand() > 0.45) px(ctx, x, 2, 1, 1, '#4c8131');
  }
  return toPixelTexture(canvas, true);
}

function createBarnWallTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(16, 16);
  const rand = createSeededRandom(606);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const seam = x % 4 === 0;
      px(ctx, x, y, 1, 1, seam ? '#7a2923' : rand() > 0.6 ? '#b4463a' : '#a43b31');
    }
  }
  for (let i = 0; i < 14; i++) {
    px(ctx, Math.floor(rand() * 16), Math.floor(rand() * 16), 1, 2, '#8d3028');
  }
  return toPixelTexture(canvas, true);
}

function createWoodTrimTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(16, 16);
  const rand = createSeededRandom(707);
  for (let y = 0; y < 16; y++) {
    const lineTone = y % 4 === 0 ? '#6e492a' : y % 2 === 0 ? '#8d6038' : '#7f5531';
    for (let x = 0; x < 16; x++) {
      px(ctx, x, y, 1, 1, rand() > 0.8 ? '#9c6c41' : lineTone);
    }
  }
  return toPixelTexture(canvas, true);
}

function createRoofShingleTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(16, 16);
  const rand = createSeededRandom(808);
  px(ctx, 0, 0, 16, 16, '#874832');
  for (let row = 0; row < 4; row++) {
    const y = row * 4;
    const offset = (row % 2) * 2;
    for (let x = 0; x < 16; x++) {
      const isEdge = (x + offset) % 4 === 0;
      px(ctx, x, y, 1, 3, isEdge ? '#683422' : rand() > 0.5 ? '#9c563b' : '#8d4c34');
      px(ctx, x, y + 3, 1, 1, '#5d2d1d');
    }
  }
  return toPixelTexture(canvas, true);
}

function createStoneTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(16, 16);
  const rand = createSeededRandom(909);
  px(ctx, 0, 0, 16, 16, '#6e6a64');
  const bricks = [
    [1, 1, 6, 4],
    [8, 1, 7, 4],
    [1, 6, 4, 4],
    [6, 6, 6, 4],
    [13, 6, 2, 4],
    [1, 11, 7, 4],
    [9, 11, 6, 4],
  ];
  for (const [bx, by, bw, bh] of bricks) {
    px(ctx, bx, by, bw, bh, rand() > 0.5 ? '#9b968d' : '#8a857c');
    px(ctx, bx, by, bw, 1, '#b1aca2');
  }
  return toPixelTexture(canvas, true);
}

function createFoliageTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(16, 16);
  const rand = createSeededRandom(1010);
  const leaves = ['#3f7a36', '#4c8e3e', '#5ca248', '#33652d', '#70b854'];
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      px(ctx, x, y, 1, 1, leaves[Math.floor(rand() * leaves.length)]);
    }
  }
  for (let i = 0; i < 12; i++) {
    px(ctx, Math.floor(rand() * 14), Math.floor(rand() * 14), 2, 2, rand() > 0.45 ? '#7ec65e' : '#2e5d28');
  }
  return toPixelTexture(canvas, true);
}

function createBarkTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(16, 16);
  const rand = createSeededRandom(1111);
  const tones = ['#5c3e26', '#4d331f', '#6b492e', '#412a18'];
  for (let x = 0; x < 16; x++) {
    const colTone = tones[x % tones.length];
    for (let y = 0; y < 16; y++) {
      px(ctx, x, y, 1, 1, rand() > 0.72 ? '#785437' : colTone);
    }
  }
  return toPixelTexture(canvas, true);
}

function drawFarmerFrame(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  dir: 'down' | 'up' | 'left' | 'right',
  frame: number,
  gender: 'male' | 'female',
): void {
  const bob = frame === 1 || frame === 3 ? -1 : 0;
  const stepA = frame === 1;
  const stepB = frame === 3;
  const y0 = oy + bob;

  const isFemale = gender === 'female';
  const outline = '#261811';
  const hatLight = isFemale ? '#fae08c' : '#f4d378';
  const hatMid = isFemale ? '#e6bc60' : '#dfb252';
  const hatBand = isFemale ? '#e05b7b' : '#c23f35';
  const hair = isFemale ? '#8b3e28' : '#6a3c20';
  const hairLight = isFemale ? '#b35536' : '#824d2b';
  const skin = '#f4c599';
  const skinShade = '#dfa678';
  const shirt = isFemale ? '#4da89b' : '#d34b3c';
  const shirtShade = isFemale ? '#358075' : '#a63329';
  const overall = isFemale ? '#8c3f68' : '#3a669e';
  const overallLight = isFemale ? '#ab5582' : '#4f80bd';
  const overallDark = isFemale ? '#662b4b' : '#294b78';
  const boot = isFemale ? '#5c3622' : '#4d2f1e';

  px(ctx, ox + 4, y0 + 1, 8, 1, outline);
  px(ctx, ox + 3, y0 + 2, 10, 3, outline);
  px(ctx, ox + 4, y0 + 2, 8, 2, hatLight);
  px(ctx, ox + 5, y0 + 2, 6, 1, '#fce49a');
  px(ctx, ox + 4, y0 + 4, 8, 1, hatBand);
  if (isFemale) {
    // Little daisy flower tucked into sunhat ribbon
    px(ctx, ox + 10, y0 + 3, 2, 2, '#fff5d6');
    px(ctx, ox + 10, y0 + 4, 1, 1, '#f4c430');
  }
  px(ctx, ox + 1, y0 + 5, 14, 2, outline);
  px(ctx, ox + 2, y0 + 5, 12, 1, hatMid);
  px(ctx, ox + 3, y0 + 5, 10, 1, hatLight);

  if (dir === 'down') {
    px(ctx, ox + 4, y0 + 7, 8, 5, outline);
    px(ctx, ox + 5, y0 + 7, 6, 4, skin);
    px(ctx, ox + 4, y0 + 7, 1, isFemale ? 6 : 2, hair);
    px(ctx, ox + 11, y0 + 7, 1, isFemale ? 6 : 2, hair);
    if (isFemale) {
      px(ctx, ox + 3, y0 + 8, 1, 5, hair);
      px(ctx, ox + 12, y0 + 8, 1, 5, hair);
      px(ctx, ox + 4, y0 + 8, 1, 2, hairLight);
      px(ctx, ox + 11, y0 + 8, 1, 2, hairLight);
    }
    px(ctx, ox + 6, y0 + 8, 1, 2, outline);
    px(ctx, ox + 9, y0 + 8, 1, 2, outline);
    px(ctx, ox + 5, y0 + 10, 1, 1, '#e89680');
    px(ctx, ox + 10, y0 + 10, 1, 1, '#e89680');

    px(ctx, ox + 3, y0 + 12, 10, 7, outline);
    px(ctx, ox + 4, y0 + 12, 8, 3, shirt);
    px(ctx, ox + 5, y0 + 12, 6, 6, overall);
    px(ctx, ox + 6, y0 + 14, 4, 3, overallLight);
    if (isFemale) {
      // Flared pinafore skirt hem
      px(ctx, ox + 4, y0 + 16, 8, 3, overall);
      px(ctx, ox + 5, y0 + 17, 6, 2, overallLight);
    }
    px(ctx, ox + 6, y0 + 13, 1, 1, '#f4d378');
    px(ctx, ox + 9, y0 + 13, 1, 1, '#f4d378');

    const leftArmY = y0 + 12 + (stepA ? 1 : stepB ? -1 : 0);
    const rightArmY = y0 + 12 + (stepB ? 1 : stepA ? -1 : 0);
    px(ctx, ox + 3, leftArmY, 2, 4, shirtShade);
    px(ctx, ox + 3, leftArmY + 4, 2, 1, skin);
    px(ctx, ox + 11, rightArmY, 2, 4, shirtShade);
    px(ctx, ox + 11, rightArmY + 4, 2, 1, skin);

    const leftLegY = oy + 19 + (stepA ? -1 : stepB ? 1 : 0);
    const rightLegY = oy + 19 + (stepB ? -1 : stepA ? 1 : 0);
    px(ctx, ox + 5, leftLegY, 3, 2, isFemale ? skinShade : overallDark);
    px(ctx, ox + 5, leftLegY + 2, 3, 2, boot);
    px(ctx, ox + 8, rightLegY, 3, 2, isFemale ? skinShade : overallDark);
    px(ctx, ox + 8, rightLegY + 2, 3, 2, boot);
  } else if (dir === 'up') {
    px(ctx, ox + 4, y0 + 7, 8, 5, outline);
    px(ctx, ox + 5, y0 + 7, 6, isFemale ? 7 : 4, hair);
    px(ctx, ox + 6, y0 + 7, 4, 2, hairLight);
    if (isFemale) {
      px(ctx, ox + 4, y0 + 8, 8, 5, hair);
      px(ctx, ox + 5, y0 + 12, 6, 2, hairLight);
    }

    px(ctx, ox + 3, y0 + 12, 10, 7, outline);
    px(ctx, ox + 4, y0 + 12, 8, 3, shirtShade);
    px(ctx, ox + 5, y0 + 12, 1, 3, overall);
    px(ctx, ox + 10, y0 + 12, 1, 3, overall);
    px(ctx, ox + 5, y0 + 15, 6, 3, overall);
    if (isFemale) {
      px(ctx, ox + 4, y0 + 16, 8, 3, overall);
      px(ctx, ox + 6, y0 + 12, 4, 2, hair);
    } else {
      px(ctx, ox + 6, y0 + 15, 4, 2, overallDark);
    }

    const leftArmY = y0 + 12 + (stepB ? 1 : stepA ? -1 : 0);
    const rightArmY = y0 + 12 + (stepA ? 1 : stepB ? -1 : 0);
    px(ctx, ox + 3, leftArmY, 2, 4, shirt);
    px(ctx, ox + 3, leftArmY + 4, 2, 1, skinShade);
    px(ctx, ox + 11, rightArmY, 2, 4, shirt);
    px(ctx, ox + 11, rightArmY + 4, 2, 1, skinShade);

    const leftLegY = oy + 19 + (stepA ? -1 : stepB ? 1 : 0);
    const rightLegY = oy + 19 + (stepB ? -1 : stepA ? 1 : 0);
    px(ctx, ox + 5, leftLegY, 3, 2, isFemale ? skinShade : overallDark);
    px(ctx, ox + 5, leftLegY + 2, 3, 2, boot);
    px(ctx, ox + 8, rightLegY, 3, 2, isFemale ? skinShade : overallDark);
    px(ctx, ox + 8, rightLegY + 2, 3, 2, boot);
  } else {
    const facingRight = dir === 'right';
    const fx = (localX: number, w = 1) => (facingRight ? ox + localX : ox + (16 - localX - w));

    px(ctx, fx(4, 8), y0 + 7, 8, 5, outline);
    px(ctx, fx(5, 3), y0 + 7, 3, isFemale ? 7 : 4, hair);
    if (isFemale) {
      px(ctx, fx(3, 3), y0 + 8, 3, 6, hair);
      px(ctx, fx(4, 2), y0 + 9, 2, 3, hairLight);
    }
    px(ctx, fx(8, 3), y0 + 7, 3, 4, skin);
    px(ctx, fx(9, 1), y0 + 8, 1, 2, outline);

    px(ctx, fx(4, 8), y0 + 12, 8, 7, outline);
    px(ctx, fx(5, 6), y0 + 12, 6, 3, shirt);
    px(ctx, fx(5, 6), y0 + 15, 6, 3, overall);
    if (isFemale) {
      px(ctx, fx(4, 8), y0 + 16, 8, 3, overall);
    }
    px(ctx, fx(7, 2), y0 + 12, 2, 4, overallLight);

    const armShift = stepA ? 2 : stepB ? -2 : 0;
    px(ctx, fx(7 + armShift, 2), y0 + 13, 2, 3, shirtShade);
    px(ctx, fx(7 + armShift, 2), y0 + 16, 2, 1, skin);

    const backShift = stepA ? -2 : stepB ? 2 : 0;
    const frontShift = -backShift;
    px(ctx, fx(6 + backShift, 3), oy + 19, 3, 2, isFemale ? skinShade : overallDark);
    px(ctx, fx(6 + backShift, 3), oy + 21, 3, 2, '#3a2215');
    px(ctx, fx(7 + frontShift, 3), oy + 19, 3, 2, isFemale ? skin : overall);
    px(ctx, fx(7 + frontShift, 3), oy + 21, 3, 2, boot);
  }
}

function createFarmerSpriteSheet(gender: 'male' | 'female'): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(64, 96);
  const dirs: Array<'down' | 'up' | 'left' | 'right'> = ['down', 'up', 'left', 'right'];
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      drawFarmerFrame(ctx, col * 16, row * 24, dirs[row], col, gender);
    }
  }
  return toPixelTexture(canvas, false);
}

export function createFarmerPreviewDataUrl(gender: 'male' | 'female'): string {
  const { canvas, ctx } = makeCanvas(16, 24);
  drawFarmerFrame(ctx, 0, 0, 'down', 0, gender);
  return canvas.toDataURL('image/png');
}

function makeAnimalSheet(
  fw: number,
  fh: number,
  drawFrame: (
    ctx: CanvasRenderingContext2D,
    ox: number,
    oy: number,
    facingRight: boolean,
    frame: number,
  ) => void,
): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(fw * 4, fh * 2);
  for (let col = 0; col < 4; col++) {
    drawFrame(ctx, col * fw, 0, true, col);
    drawFrame(ctx, col * fw, fh, false, col);
  }
  return toPixelTexture(canvas, false);
}

function createAnimalSheets(): Record<AnimalSpeciesId, THREE.CanvasTexture> {
  const chicken = makeAnimalSheet(16, 16, (ctx, ox, oy, right, frame) => {
    const bob = frame === 1 || frame === 3 ? -1 : 0;
    const peck = frame === 2 ? 1 : 0;
    const y0 = oy + bob;
    const fx = (lx: number, w = 1) => (right ? ox + lx : ox + (16 - lx - w));

    px(ctx, fx(2, 3), y0 + 6, 3, 3, '#2d1e15');
    px(ctx, fx(3, 2), y0 + 7, 2, 2, '#e4d6be');
    px(ctx, fx(3, 9), y0 + 7, 9, 6, '#2d1e15');
    px(ctx, fx(4, 7), y0 + 8, 7, 4, '#fff8ea');
    px(ctx, fx(5, 5), y0 + 10, 5, 2, '#e4d6be');
    px(ctx, fx(8, 5), y0 + 4 + peck, 5, 5, '#2d1e15');
    px(ctx, fx(9, 3), y0 + 5 + peck, 3, 3, '#fff8ea');
    px(ctx, fx(9, 3), y0 + 3 + peck, 3, 2, '#d83a32');
    px(ctx, fx(11, 1), y0 + 6 + peck, 1, 1, '#2d1e15');
    px(ctx, fx(12, 2), y0 + 6 + peck, 2, 2, '#f29f24');
    px(ctx, fx(11, 1), y0 + 8 + peck, 1, 1, '#d83a32');

    const ls = frame === 1 ? -1 : 0;
    const rs = frame === 3 ? 1 : 0;
    px(ctx, fx(5 + ls, 2), oy + 13, 2, 2, '#f29f24');
    px(ctx, fx(8 + rs, 2), oy + 13, 2, 2, '#f29f24');
  });

  const duck = makeAnimalSheet(16, 16, (ctx, ox, oy, right, frame) => {
    const bob = frame === 1 || frame === 3 ? -1 : 0;
    const y0 = oy + bob;
    const fx = (lx: number, w = 1) => (right ? ox + lx : ox + (16 - lx - w));

    px(ctx, fx(2, 10), y0 + 7, 10, 6, '#221c18');
    px(ctx, fx(3, 8), y0 + 8, 8, 4, '#9b7b5c'); // warm mallard body
    px(ctx, fx(4, 5), y0 + 9, 5, 2, '#c7b8a3'); // wing
    px(ctx, fx(8, 3), y0 + 8, 3, 4, '#7c4832'); // chestnut breast
    px(ctx, fx(9, 4), y0 + 3, 4, 5, '#221c18');
    px(ctx, fx(10, 2), y0 + 4, 2, 3, '#227a52'); // emerald head
    px(ctx, fx(9, 4), y0 + 7, 4, 1, '#f5f2eb'); // white neck ring
    px(ctx, fx(11, 1), y0 + 5, 1, 1, '#111111');
    px(ctx, fx(12, 3), y0 + 5, 3, 2, '#f2b830'); // yellow bill

    const ls = frame === 1 ? -1 : 0;
    const rs = frame === 3 ? 1 : 0;
    px(ctx, fx(5 + ls, 2), oy + 13, 2, 2, '#e88b28');
    px(ctx, fx(8 + rs, 2), oy + 13, 2, 2, '#e88b28');
  });

  const rabbit = makeAnimalSheet(16, 16, (ctx, ox, oy, right, frame) => {
    const hop = frame === 1 || frame === 3 ? -2 : 0;
    const y0 = oy + hop;
    const fx = (lx: number, w = 1) => (right ? ox + lx : ox + (16 - lx - w));

    // Cotton tail
    px(ctx, fx(2, 3), y0 + 9, 3, 3, '#fff9f0');
    // Plump fur body
    px(ctx, fx(4, 8), y0 + 7, 8, 6, '#36261c');
    px(ctx, fx(5, 6), y0 + 8, 6, 4, '#c49b72');
    px(ctx, fx(6, 4), y0 + 10, 4, 2, '#e6cfb5');
    // Head + tall upright ears
    px(ctx, fx(9, 5), y0 + 5, 5, 5, '#36261c');
    px(ctx, fx(10, 3), y0 + 6, 3, 3, '#c49b72');
    px(ctx, fx(10, 2), y0 + 1, 2, 5, '#36261c');
    px(ctx, fx(10, 1), y0 + 2, 1, 3, '#f2b6be'); // inner ear
    px(ctx, fx(12, 1), y0 + 2, 1, 4, '#c49b72');
    px(ctx, fx(12, 1), y0 + 7, 1, 1, '#261811');
    px(ctx, fx(13, 1), y0 + 8, 1, 1, '#f29eb0'); // pink nose
    // Paws
    px(ctx, fx(5, 2), oy + 13 + (frame === 1 ? -1 : 0), 2, 2, '#e6cfb5');
    px(ctx, fx(10, 2), oy + 13 + (frame === 3 ? -1 : 0), 2, 2, '#e6cfb5');
  });

  const turkey = makeAnimalSheet(20, 18, (ctx, ox, oy, right, frame) => {
    const bob = frame === 1 || frame === 3 ? -1 : 0;
    const y0 = oy + bob;
    const fx = (lx: number, w = 1) => (right ? ox + lx : ox + (20 - lx - w));

    // Fanned tail feathers
    px(ctx, fx(1, 6), y0 + 3, 6, 9, '#2b1b14');
    px(ctx, fx(2, 4), y0 + 4, 4, 7, '#8f4f28');
    px(ctx, fx(2, 1), y0 + 4, 1, 6, '#e0b35a');
    px(ctx, fx(4, 1), y0 + 4, 1, 6, '#b8422b');
    // Plump bronze body
    px(ctx, fx(5, 9), y0 + 7, 9, 7, '#2b1b14');
    px(ctx, fx(6, 7), y0 + 8, 7, 5, '#6e3f27');
    px(ctx, fx(7, 5), y0 + 9, 5, 3, '#965d38');
    // Head + red wattle/snood
    px(ctx, fx(12, 5), y0 + 4, 5, 5, '#2b1b14');
    px(ctx, fx(13, 3), y0 + 5, 3, 3, '#5278a8');
    px(ctx, fx(15, 2), y0 + 7, 2, 3, '#d93832'); // wattle
    px(ctx, fx(16, 2), y0 + 6, 2, 1, '#e8a838'); // beak
    px(ctx, fx(15, 1), y0 + 5, 1, 1, '#111111');
    // Legs
    const s = frame === 1 ? 1 : frame === 3 ? -1 : 0;
    px(ctx, fx(8 + s, 2), oy + 14, 2, 3, '#d98a36');
    px(ctx, fx(11 - s, 2), oy + 14, 2, 3, '#d98a36');
  });

  const cow = makeAnimalSheet(24, 20, (ctx, ox, oy, right, frame) => {
    const bob = frame === 1 || frame === 3 ? -1 : 0;
    const y0 = oy + bob;
    const fx = (lx: number, w = 1) => (right ? ox + lx : ox + (24 - lx - w));

    px(ctx, fx(2, 2), y0 + 8, 2, 4, '#241a15');
    px(ctx, fx(3, 14), y0 + 6, 14, 9, '#241a15');
    px(ctx, fx(4, 12), y0 + 7, 12, 7, '#f9f3e6');
    px(ctx, fx(4, 12), y0 + 12, 12, 2, '#dfd5c3');
    px(ctx, fx(5, 4), y0 + 7, 4, 4, '#3b3431');
    px(ctx, fx(11, 3), y0 + 9, 3, 3, '#3b3431');

    px(ctx, fx(15, 7), y0 + 4, 7, 7, '#241a15');
    px(ctx, fx(16, 5), y0 + 5, 5, 5, '#f9f3e6');
    px(ctx, fx(16, 2), y0 + 3, 2, 2, '#d9c08a');
    px(ctx, fx(19, 1), y0 + 6, 1, 1, '#241a15');
    px(ctx, fx(18, 4), y0 + 8, 4, 3, '#f0a7a0');

    const a = frame === 1 ? 1 : frame === 3 ? -1 : 0;
    const b = -a;
    px(ctx, fx(5 + a, 2), oy + 15, 2, 4, '#dfd5c3');
    px(ctx, fx(8 + b, 2), oy + 15, 2, 4, '#f9f3e6');
    px(ctx, fx(13 + b, 2), oy + 15, 2, 4, '#dfd5c3');
    px(ctx, fx(15 + a, 2), oy + 15, 2, 4, '#f9f3e6');
  });

  const sheep = makeAnimalSheet(20, 18, (ctx, ox, oy, right, frame) => {
    const bob = frame === 1 || frame === 3 ? -1 : 0;
    const y0 = oy + bob;
    const fx = (lx: number, w = 1) => (right ? ox + lx : ox + (20 - lx - w));

    px(ctx, fx(3, 12), y0 + 5, 12, 9, '#2c2520');
    px(ctx, fx(4, 10), y0 + 4, 10, 11, '#2c2520');
    px(ctx, fx(4, 10), y0 + 6, 10, 7, '#f8f5ec');
    px(ctx, fx(5, 8), y0 + 5, 8, 9, '#f8f5ec');
    px(ctx, fx(5, 9), y0 + 11, 9, 2, '#ddd7c7');
    px(ctx, fx(13, 6), y0 + 6, 6, 6, '#2c2520');
    px(ctx, fx(14, 4), y0 + 7, 4, 4, '#453e3a');
    px(ctx, fx(14, 3), y0 + 5, 3, 2, '#f8f5ec');
    px(ctx, fx(16, 1), y0 + 8, 1, 1, '#ffffff');

    const a = frame === 1 ? 1 : frame === 3 ? -1 : 0;
    px(ctx, fx(5 + a, 2), oy + 14, 2, 4, '#453e3a');
    px(ctx, fx(8 - a, 2), oy + 14, 2, 4, '#453e3a');
    px(ctx, fx(12 - a, 2), oy + 14, 2, 4, '#453e3a');
  });

  const pig = makeAnimalSheet(20, 18, (ctx, ox, oy, right, frame) => {
    const bob = frame === 1 || frame === 3 ? -1 : 0;
    const y0 = oy + bob;
    const fx = (lx: number, w = 1) => (right ? ox + lx : ox + (20 - lx - w));

    px(ctx, fx(2, 2), y0 + 8, 2, 2, '#3a1f24');
    px(ctx, fx(3, 12), y0 + 6, 12, 8, '#3a1f24');
    px(ctx, fx(4, 10), y0 + 7, 10, 6, '#f5a6b1');
    px(ctx, fx(4, 10), y0 + 11, 10, 2, '#dc8491');
    px(ctx, fx(13, 6), y0 + 5, 6, 7, '#3a1f24');
    px(ctx, fx(14, 4), y0 + 6, 4, 5, '#f5a6b1');
    px(ctx, fx(13, 2), y0 + 4, 2, 2, '#dc8491');
    px(ctx, fx(16, 1), y0 + 7, 1, 1, '#3a1f24');
    px(ctx, fx(17, 3), y0 + 8, 3, 3, '#3a1f24');
    px(ctx, fx(17, 2), y0 + 9, 2, 2, '#ffbdc7');

    const a = frame === 1 ? 1 : frame === 3 ? -1 : 0;
    px(ctx, fx(5 + a, 2), oy + 14, 2, 3, '#dc8491');
    px(ctx, fx(8 - a, 2), oy + 14, 2, 3, '#f5a6b1');
    px(ctx, fx(12 - a, 2), oy + 14, 2, 3, '#dc8491');
  });

  const goat = makeAnimalSheet(20, 18, (ctx, ox, oy, right, frame) => {
    const bob = frame === 1 || frame === 3 ? -1 : 0;
    const y0 = oy + bob;
    const fx = (lx: number, w = 1) => (right ? ox + lx : ox + (20 - lx - w));

    px(ctx, fx(3, 12), y0 + 6, 12, 7, '#2e241b');
    px(ctx, fx(4, 10), y0 + 7, 10, 5, '#e8dcc8');
    px(ctx, fx(5, 8), y0 + 10, 8, 2, '#cbbba0');
    // Head + horns + goatee beard
    px(ctx, fx(13, 6), y0 + 4, 6, 6, '#2e241b');
    px(ctx, fx(14, 4), y0 + 5, 4, 4, '#e8dcc8');
    px(ctx, fx(13, 3), y0 + 2, 3, 2, '#7d6e5d'); // curved horns
    px(ctx, fx(16, 1), y0 + 6, 1, 1, '#2e241b');
    px(ctx, fx(16, 2), y0 + 9, 2, 3, '#cbbba0'); // goat beard

    const a = frame === 1 ? 1 : frame === 3 ? -1 : 0;
    px(ctx, fx(5 + a, 2), oy + 13, 2, 5, '#7d6e5d');
    px(ctx, fx(9 - a, 2), oy + 13, 2, 5, '#cbbba0');
    px(ctx, fx(12 + a, 2), oy + 13, 2, 5, '#7d6e5d');
  });

  const horse = makeAnimalSheet(26, 22, (ctx, ox, oy, right, frame) => {
    const bob = frame === 1 || frame === 3 ? -1 : 0;
    const y0 = oy + bob;
    const fx = (lx: number, w = 1) => (right ? ox + lx : ox + (26 - lx - w));

    // Flowing dark tail
    px(ctx, fx(1, 3), y0 + 7, 3, 7, '#2d1c14');
    // Chestnut body
    px(ctx, fx(4, 14), y0 + 6, 14, 8, '#2d1c14');
    px(ctx, fx(5, 12), y0 + 7, 12, 6, '#9c522d');
    px(ctx, fx(6, 10), y0 + 11, 10, 2, '#7d3e1f');
    // Neck, mane & head
    px(ctx, fx(15, 5), y0 + 3, 5, 7, '#9c522d');
    px(ctx, fx(14, 2), y0 + 2, 2, 6, '#2d1c14'); // mane
    px(ctx, fx(18, 6), y0 + 3, 6, 5, '#2d1c14');
    px(ctx, fx(19, 4), y0 + 4, 4, 3, '#9c522d');
    px(ctx, fx(22, 2), y0 + 5, 2, 2, '#d9b89c'); // blaze/muzzle
    px(ctx, fx(20, 1), y0 + 4, 1, 1, '#111111');
    // Tall legs
    const a = frame === 1 ? 1 : frame === 3 ? -1 : 0;
    px(ctx, fx(5 + a, 2), oy + 14, 2, 7, '#7d3e1f');
    px(ctx, fx(8 - a, 2), oy + 14, 2, 7, '#9c522d');
    px(ctx, fx(14 - a, 2), oy + 14, 2, 7, '#7d3e1f');
    px(ctx, fx(16 + a, 2), oy + 14, 2, 7, '#9c522d');
  });

  const donkey = makeAnimalSheet(24, 20, (ctx, ox, oy, right, frame) => {
    const bob = frame === 1 || frame === 3 ? -1 : 0;
    const y0 = oy + bob;
    const fx = (lx: number, w = 1) => (right ? ox + lx : ox + (24 - lx - w));

    px(ctx, fx(2, 2), y0 + 7, 2, 6, '#2b2b30');
    px(ctx, fx(4, 13), y0 + 6, 13, 8, '#2b2b30');
    px(ctx, fx(5, 11), y0 + 7, 11, 6, '#878b94');
    px(ctx, fx(6, 9), y0 + 11, 9, 2, '#b4b8c2'); // pale belly
    // Neck, long ears & muzzle
    px(ctx, fx(15, 6), y0 + 4, 6, 6, '#2b2b30');
    px(ctx, fx(16, 4), y0 + 5, 4, 4, '#878b94');
    px(ctx, fx(15, 2), y0 + 1, 2, 4, '#5e626b'); // long ear 1
    px(ctx, fx(17, 2), y0 + 1, 2, 4, '#878b94'); // long ear 2
    px(ctx, fx(19, 3), y0 + 7, 3, 2, '#d9d6cf'); // pale snout
    px(ctx, fx(18, 1), y0 + 6, 1, 1, '#111111');

    const a = frame === 1 ? 1 : frame === 3 ? -1 : 0;
    px(ctx, fx(5 + a, 2), oy + 14, 2, 5, '#5e626b');
    px(ctx, fx(8 - a, 2), oy + 14, 2, 5, '#878b94');
    px(ctx, fx(13 - a, 2), oy + 14, 2, 5, '#5e626b');
    px(ctx, fx(15 + a, 2), oy + 14, 2, 5, '#878b94');
  });

  return { chicken, cow, sheep, pig, goat, duck, rabbit, horse, donkey, turkey };
}

function createFishTexture(primary: string, accent: string): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(16, 10);
  px(ctx, 1, 3, 3, 4, accent);
  px(ctx, 4, 2, 8, 6, primary);
  px(ctx, 6, 1, 4, 1, accent);
  px(ctx, 12, 3, 3, 4, primary);
  px(ctx, 13, 4, 1, 1, '#1b1b24');
  px(ctx, 6, 4, 4, 2, accent);
  return toPixelTexture(canvas, false);
}

function createCropSproutTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(16, 16);
  px(ctx, 7, 10, 2, 5, '#4b943a');
  px(ctx, 4, 8, 3, 3, '#69c24e');
  px(ctx, 9, 8, 3, 3, '#5ab343');
  px(ctx, 5, 8, 1, 1, '#8ee06c');
  return toPixelTexture(canvas, false);
}

function createCropGrowingTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(16, 16);
  px(ctx, 5, 7, 2, 8, '#3f8a34');
  px(ctx, 9, 6, 2, 9, '#4ca13d');
  px(ctx, 7, 5, 2, 10, '#5ab846');
  px(ctx, 3, 8, 3, 3, '#6acc52');
  px(ctx, 10, 7, 3, 3, '#6acc52');
  px(ctx, 6, 4, 4, 2, '#86db68');
  return toPixelTexture(canvas, false);
}

function makeCropTex(draw: (ctx: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(16, 16);
  draw(ctx);
  return toPixelTexture(canvas, false);
}

function createVegetableTextures(): Record<VegetableId, THREE.CanvasTexture> {
  return {
    turnip: makeCropTex((ctx) => {
      px(ctx, 5, 3, 2, 6, '#3f8c39');
      px(ctx, 7, 2, 2, 7, '#58b347');
      px(ctx, 9, 3, 2, 6, '#3f8c39');
      px(ctx, 4, 9, 8, 6, '#2d1c2e');
      px(ctx, 5, 9, 6, 3, '#b556a3');
      px(ctx, 5, 12, 6, 3, '#f7eef5');
    }),
    carrot: makeCropTex((ctx) => {
      px(ctx, 5, 2, 2, 6, '#48a33e');
      px(ctx, 7, 1, 2, 7, '#64c452');
      px(ctx, 9, 2, 2, 6, '#48a33e');
      px(ctx, 5, 8, 6, 3, '#f2852c');
      px(ctx, 6, 11, 4, 3, '#de6b1b');
      px(ctx, 7, 14, 2, 2, '#c45812');
    }),
    potato: makeCropTex((ctx) => {
      px(ctx, 4, 4, 8, 6, '#438f39');
      px(ctx, 5, 3, 6, 4, '#5fb54c');
      px(ctx, 3, 10, 5, 5, '#b88952');
      px(ctx, 8, 11, 5, 4, '#d1a36b');
      px(ctx, 5, 11, 1, 1, '#7d5932');
      px(ctx, 10, 12, 1, 1, '#7d5932');
    }),
    tomato: makeCropTex((ctx) => {
      px(ctx, 7, 2, 2, 13, '#5c3e26'); // wooden stake
      px(ctx, 4, 4, 8, 8, '#3f8f38');
      px(ctx, 4, 6, 3, 3, '#e04238');
      px(ctx, 9, 5, 3, 3, '#e04238');
      px(ctx, 6, 10, 3, 3, '#f25849');
    }),
    pumpkin: makeCropTex((ctx) => {
      px(ctx, 7, 4, 2, 3, '#4c8c38'); // curly stem
      px(ctx, 2, 7, 12, 8, '#7a3512');
      px(ctx, 3, 7, 10, 7, '#ec7c26');
      px(ctx, 5, 7, 2, 7, '#ff9c42');
      px(ctx, 9, 7, 2, 7, '#d46619');
    }),
    corn: makeCropTex((ctx) => {
      px(ctx, 4, 2, 2, 13, '#4c993e');
      px(ctx, 10, 3, 2, 12, '#4c993e');
      px(ctx, 7, 1, 2, 14, '#62b34d');
      px(ctx, 5, 5, 3, 5, '#f2cd4b');
      px(ctx, 9, 6, 3, 5, '#ffe066');
    }),
    cabbage: makeCropTex((ctx) => {
      px(ctx, 2, 7, 12, 8, '#2b662b');
      px(ctx, 3, 6, 10, 8, '#4ba84b');
      px(ctx, 5, 7, 6, 6, '#7cd96c');
      px(ctx, 6, 8, 4, 4, '#a6eb94');
    }),
    radish: makeCropTex((ctx) => {
      px(ctx, 5, 2, 2, 6, '#459e3c');
      px(ctx, 7, 1, 2, 7, '#64c756');
      px(ctx, 9, 2, 2, 6, '#459e3c');
      px(ctx, 5, 8, 6, 6, '#d6334f');
      px(ctx, 6, 9, 2, 2, '#ff738a');
      px(ctx, 7, 14, 2, 2, '#f5e6e8');
    }),
    eggplant: makeCropTex((ctx) => {
      px(ctx, 4, 3, 8, 6, '#428f39');
      px(ctx, 4, 7, 4, 7, '#5c2c85');
      px(ctx, 5, 8, 1, 4, '#9a63cc');
      px(ctx, 9, 8, 4, 6, '#6d369c');
    }),
    pepper: makeCropTex((ctx) => {
      px(ctx, 4, 3, 8, 8, '#3f8f38');
      px(ctx, 4, 7, 4, 6, '#e04238');
      px(ctx, 9, 7, 4, 6, '#f2c238');
      px(ctx, 5, 8, 1, 2, '#ff948a');
      px(ctx, 10, 8, 1, 2, '#fff099');
    }),
    onion: makeCropTex((ctx) => {
      px(ctx, 6, 1, 1, 8, '#5ab846');
      px(ctx, 8, 2, 1, 7, '#4ca13d');
      px(ctx, 9, 1, 1, 8, '#6acc52');
      px(ctx, 4, 8, 8, 7, '#8a652d');
      px(ctx, 5, 9, 6, 5, '#e3bd64');
      px(ctx, 6, 10, 2, 3, '#f7dd94');
    }),
    lettuce: makeCropTex((ctx) => {
      px(ctx, 2, 7, 12, 7, '#3f8c39');
      px(ctx, 3, 6, 10, 7, '#64bd4d');
      px(ctx, 4, 5, 8, 6, '#8ee06c');
      px(ctx, 6, 7, 4, 3, '#b8f29b');
    }),
  };
}

function createWildflowerTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(16, 16);
  px(ctx, 4, 9, 1, 6, '#438234');
  px(ctx, 8, 7, 1, 8, '#539c40');
  px(ctx, 11, 10, 1, 5, '#438234');
  px(ctx, 3, 7, 3, 3, '#fff6d6');
  px(ctx, 4, 8, 1, 1, '#f0b12b');
  px(ctx, 7, 5, 3, 3, '#ff9eb5');
  px(ctx, 8, 6, 1, 1, '#ffe478');
  px(ctx, 10, 8, 3, 3, '#ffd966');
  px(ctx, 11, 9, 1, 1, '#d96b27');
  return toPixelTexture(canvas, false);
}

function createCattailTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(16, 20);
  px(ctx, 4, 7, 1, 13, '#3b7a38');
  px(ctx, 6, 5, 1, 15, '#4e9647');
  px(ctx, 10, 4, 1, 16, '#4e9647');
  px(ctx, 12, 8, 1, 12, '#3b7a38');
  px(ctx, 5, 3, 3, 5, '#6b3e24');
  px(ctx, 9, 2, 3, 5, '#6b3e24');
  return toPixelTexture(canvas, false);
}

function createHeartIconTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(12, 12);
  px(ctx, 2, 2, 3, 1, '#5e1424');
  px(ctx, 7, 2, 3, 1, '#5e1424');
  px(ctx, 1, 3, 10, 3, '#5e1424');
  px(ctx, 2, 6, 8, 2, '#5e1424');
  px(ctx, 4, 8, 4, 2, '#5e1424');
  px(ctx, 5, 10, 2, 1, '#5e1424');
  px(ctx, 2, 3, 3, 3, '#ff4d6d');
  px(ctx, 7, 3, 3, 3, '#ff4d6d');
  px(ctx, 3, 4, 6, 3, '#ff4d6d');
  px(ctx, 4, 7, 4, 2, '#ff4d6d');
  px(ctx, 5, 9, 2, 1, '#ff4d6d');
  px(ctx, 3, 3, 1, 1, '#ffa6b8');
  return toPixelTexture(canvas, false);
}

function createWaterDropIconTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(12, 12);
  px(ctx, 5, 1, 2, 2, '#1d5d8c');
  px(ctx, 4, 3, 4, 2, '#2a85c4');
  px(ctx, 3, 5, 6, 4, '#4ab8f0');
  px(ctx, 4, 9, 4, 2, '#2a85c4');
  px(ctx, 5, 5, 1, 3, '#c7f1ff');
  return toPixelTexture(canvas, false);
}

function createSparkleIconTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(12, 12);
  px(ctx, 5, 1, 2, 10, '#ffd859');
  px(ctx, 1, 5, 10, 2, '#ffd859');
  px(ctx, 4, 4, 4, 4, '#fff8cf');
  return toPixelTexture(canvas, false);
}

function createMerchantSprite(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(16, 24);
  const o = '#261811';
  // Merchant feathered traveler cap
  px(ctx, 4, 1, 8, 2, o);
  px(ctx, 3, 3, 10, 3, '#2f7a57');
  px(ctx, 4, 2, 8, 2, '#3d996d');
  px(ctx, 11, 1, 2, 3, '#f2c14e'); // feather
  // Face + warm beard
  px(ctx, 4, 6, 8, 5, o);
  px(ctx, 5, 6, 6, 4, '#f0be92');
  px(ctx, 6, 7, 1, 2, o);
  px(ctx, 9, 7, 1, 2, o);
  px(ctx, 5, 9, 6, 2, '#7d4a28');
  // Emerald merchant cloak + gold satchel strap
  px(ctx, 2, 11, 12, 8, o);
  px(ctx, 3, 11, 10, 7, '#2d6e52');
  px(ctx, 4, 12, 8, 6, '#3a8c67');
  px(ctx, 5, 11, 2, 7, '#e6b84c'); // gold trim
  px(ctx, 9, 14, 3, 3, '#8c532b'); // coin pouch
  // Boots
  px(ctx, 5, 19, 3, 4, '#4d2f1e');
  px(ctx, 8, 19, 3, 4, '#4d2f1e');
  return toPixelTexture(canvas, false);
}

function createForestMossTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(16, 16);
  const rand = createSeededRandom(151);
  const greens = ['#487d38', '#3f7031', '#51873e', '#38632b'];
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      px(ctx, x, y, 1, 1, greens[Math.floor(rand() * greens.length)]);
    }
  }
  for (let i = 0; i < 6; i++) {
    const lx = Math.floor(rand() * 14) + 1;
    const ly = Math.floor(rand() * 14) + 1;
    px(ctx, lx, ly, 2, 1, '#689e4b');
  }
  return toPixelTexture(canvas, true);
}

function createSandTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(16, 16);
  const rand = createSeededRandom(161);
  const tones = ['#e4cc94', '#dcc288', '#ecd6a2', '#d1b67c'];
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      px(ctx, x, y, 1, 1, tones[Math.floor(rand() * tones.length)]);
    }
  }
  for (let i = 0; i < 6; i++) {
    px(ctx, Math.floor(rand() * 15), Math.floor(rand() * 15), 1, 1, '#bfa46b');
  }
  return toPixelTexture(canvas, true);
}

function createCobbleTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(16, 16);
  const rand = createSeededRandom(171);
  px(ctx, 0, 0, 16, 16, '#5c6166');
  const stones = [
    [1, 1, 6, 6],
    [8, 1, 7, 5],
    [1, 8, 5, 7],
    [7, 7, 8, 8],
  ];
  for (const [sx, sy, sw, sh] of stones) {
    px(ctx, sx, sy, sw, sh, rand() > 0.5 ? '#8e9499' : '#7d838a');
    px(ctx, sx, sy, sw, 1, '#a9afb5');
  }
  return toPixelTexture(canvas, true);
}

function createSnowTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(16, 16);
  const rand = createSeededRandom(181);
  const tones = ['#ecf5fc', '#e2eff8', '#f5faff', '#d9e9f5'];
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      px(ctx, x, y, 1, 1, tones[Math.floor(rand() * tones.length)]);
    }
  }
  // Subtle snowdrift ripples & crisp ice sparkles
  for (let i = 0; i < 6; i++) {
    const sx = Math.floor(rand() * 13) + 1;
    const sy = Math.floor(rand() * 14) + 1;
    px(ctx, sx, sy, 2, 1, '#c3daec');
    px(ctx, sx, sy - 1, 2, 1, '#ffffff');
  }
  return toPixelTexture(canvas, true);
}

function createFrostShoreTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(16, 16);
  const rand = createSeededRandom(182);
  const tones = ['#cde4f4', '#bfd9ec', '#d9ecf8', '#b0cee6'];
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      px(ctx, x, y, 1, 1, tones[Math.floor(rand() * tones.length)]);
    }
  }
  for (let i = 0; i < 5; i++) {
    px(ctx, Math.floor(rand() * 14), Math.floor(rand() * 14), 2, 1, '#eef8ff');
  }
  return toPixelTexture(canvas, true);
}

function createSnowPineTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(16, 16);
  const rand = createSeededRandom(183);
  const greens = ['#2e5b47', '#264d3c', '#386a54', '#214234'];
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      px(ctx, x, y, 1, 1, greens[Math.floor(rand() * greens.length)]);
    }
  }
  // Frosty snow dusting across evergreen boughs
  for (let y = 0; y < 16; y += 4) {
    for (let x = 0; x < 16; x++) {
      if ((x + y) % 3 !== 0) {
        px(ctx, x, y, 1, 1, '#eaf5ff');
        if (rand() > 0.45 && y + 1 < 16) px(ctx, x, y + 1, 1, 1, '#cfe6f7');
      }
    }
  }
  return toPixelTexture(canvas, true);
}

function createIceRockTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(16, 16);
  const rand = createSeededRandom(184);
  const tones = ['#7b8fa3', '#6b7f94', '#8ea3b8', '#9eb4c9'];
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      px(ctx, x, y, 1, 1, tones[Math.floor(rand() * tones.length)]);
    }
  }
  // White frost cap & icy glints
  px(ctx, 0, 0, 16, 4, '#dfeffc');
  px(ctx, 2, 4, 5, 2, '#c7e0f4');
  px(ctx, 10, 4, 4, 2, '#c7e0f4');
  px(ctx, 3, 1, 4, 1, '#ffffff');
  px(ctx, 11, 2, 3, 1, '#ffffff');
  return toPixelTexture(canvas, true);
}

function createWildBadgeTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(32, 12);
  // Rounded dark pill background with warm amber border
  px(ctx, 2, 0, 28, 12, '#241a12');
  px(ctx, 1, 1, 30, 10, '#241a12');
  px(ctx, 2, 1, 28, 10, '#f2b84b');
  px(ctx, 3, 2, 26, 8, '#3d2817');

  // Crisp 3x5 pixel letters: W I L D
  const c = '#fff3c4';
  // W (x=5)
  px(ctx, 5, 3, 1, 5, c);
  px(ctx, 9, 3, 1, 5, c);
  px(ctx, 6, 7, 1, 1, c);
  px(ctx, 8, 7, 1, 1, c);
  px(ctx, 7, 5, 1, 2, c);
  // I (x=12)
  px(ctx, 12, 3, 3, 1, c);
  px(ctx, 13, 4, 1, 3, c);
  px(ctx, 12, 7, 3, 1, c);
  // L (x=17)
  px(ctx, 17, 3, 1, 5, c);
  px(ctx, 18, 7, 2, 1, c);
  // D (x=22)
  px(ctx, 22, 3, 1, 5, c);
  px(ctx, 23, 3, 2, 1, c);
  px(ctx, 23, 7, 2, 1, c);
  px(ctx, 25, 4, 1, 3, c);

  return toPixelTexture(canvas, false);
}

function createToolTextures(): Record<EquippedItemId, THREE.CanvasTexture> {
  const o = '#261811';

  const makeTool = (draw: (ctx: CanvasRenderingContext2D) => void): THREE.CanvasTexture => {
    const { canvas, ctx } = makeCanvas(16, 16);
    draw(ctx);
    return toPixelTexture(canvas, false);
  };

  const hand = makeTool((ctx) => {
    // Cozy leather farm glove
    px(ctx, 5, 4, 6, 7, o);
    px(ctx, 4, 6, 2, 4, o);
    px(ctx, 6, 5, 4, 5, '#e8b684');
    px(ctx, 5, 7, 2, 2, '#e8b684');
    px(ctx, 6, 4, 1, 2, '#f2c89c');
    px(ctx, 8, 4, 1, 2, '#f2c89c');
    px(ctx, 5, 10, 6, 3, '#8c5630');
    px(ctx, 6, 11, 4, 1, '#c98b55');
  });

  const axe = makeTool((ctx) => {
    // Diagonal wooden handle from bottom-left (2,13) to top-right (12,3)
    for (let i = 0; i < 10; i++) {
      px(ctx, 2 + i, 13 - i, 2, 2, o);
      px(ctx, 2 + i, 13 - i, 1, 1, '#9e6234');
      px(ctx, 3 + i, 13 - i, 1, 1, '#c4834b');
    }
    // Steel axe head at top-right
    px(ctx, 8, 2, 6, 5, o);
    px(ctx, 9, 3, 4, 3, '#9aa8b8');
    px(ctx, 11, 2, 3, 5, '#dce7f2');
    px(ctx, 13, 3, 1, 4, '#ffffff');
    px(ctx, 10, 6, 4, 2, '#7c8a99');
  });

  const shovel = makeTool((ctx) => {
    // Handle
    for (let i = 0; i < 8; i++) {
      px(ctx, 2 + i, 13 - i, 2, 2, o);
      px(ctx, 2 + i, 13 - i, 1, 1, '#9e6234');
      px(ctx, 3 + i, 13 - i, 1, 1, '#c4834b');
    }
    // Steel spade blade at top-right
    px(ctx, 9, 2, 6, 6, o);
    px(ctx, 10, 3, 4, 4, '#a2b0bf');
    px(ctx, 11, 2, 3, 3, '#dce6f2');
    px(ctx, 13, 2, 2, 2, '#ffffff');
  });

  const seeds = makeTool((ctx) => {
    // Cloth seed pouch with sprout emblem
    px(ctx, 4, 4, 8, 10, o);
    px(ctx, 5, 3, 6, 2, o);
    px(ctx, 5, 5, 6, 8, '#d4a66a');
    px(ctx, 6, 5, 4, 7, '#e6be83');
    px(ctx, 5, 5, 6, 1, '#9c5c31'); // tie string
    // Sprout icon on pouch
    px(ctx, 7, 8, 2, 3, '#4c9938');
    px(ctx, 6, 7, 2, 2, '#74cc58');
    px(ctx, 8, 7, 2, 2, '#8de06e');
  });

  const water = makeTool((ctx) => {
    // Blue-steel watering can
    px(ctx, 4, 6, 8, 7, o);
    px(ctx, 5, 7, 6, 5, '#3b8ec4');
    px(ctx, 6, 7, 4, 3, '#63b8ec');
    px(ctx, 6, 7, 2, 1, '#bce9ff');
    // Top handle
    px(ctx, 5, 4, 5, 2, o);
    px(ctx, 6, 4, 3, 1, '#8fd4fa');
    // Spout pointing right-up
    px(ctx, 11, 7, 3, 2, o);
    px(ctx, 12, 6, 3, 2, '#63b8ec');
    px(ctx, 14, 5, 2, 2, '#bce9ff');
  });

  const fence = makeTool((ctx) => {
    // Carpenter mallet + wooden plank
    for (let i = 0; i < 8; i++) {
      px(ctx, 3 + i, 13 - i, 2, 2, o);
      px(ctx, 3 + i, 13 - i, 1, 1, '#b57b46');
    }
    px(ctx, 7, 2, 7, 5, o);
    px(ctx, 8, 3, 5, 3, '#9c6234');
    px(ctx, 8, 3, 5, 1, '#d49a60');
  });

  const shed = makeTool((ctx) => {
    // Golden-trimmed builder's hammer
    for (let i = 0; i < 8; i++) {
      px(ctx, 3 + i, 13 - i, 2, 2, o);
      px(ctx, 3 + i, 13 - i, 1, 1, '#a66936');
    }
    px(ctx, 7, 2, 7, 5, o);
    px(ctx, 8, 3, 5, 3, '#d9a43b');
    px(ctx, 9, 3, 3, 1, '#ffe38c');
    px(ctx, 12, 4, 2, 3, '#b88226');
  });

  const paver = makeTool((ctx) => {
    // Crisp cobblestone paver slab held in hand
    px(ctx, 2, 4, 12, 9, o);
    px(ctx, 3, 5, 5, 3, '#9aa2ab');
    px(ctx, 3, 5, 5, 1, '#c4ccd4');
    px(ctx, 9, 5, 4, 3, '#848c96');
    px(ctx, 9, 5, 4, 1, '#aeb6bf');
    px(ctx, 3, 9, 4, 3, '#7d858f');
    px(ctx, 3, 9, 4, 1, '#a3abb5');
    px(ctx, 8, 9, 5, 3, '#959da6');
    px(ctx, 8, 9, 5, 1, '#bfc7d0');
  });

  const fishingRod = makeTool((ctx) => {
    // Long bamboo fishing rod from bottom-left to top-right
    for (let i = 0; i < 13; i++) {
      px(ctx, 1 + i, 14 - i, 2, 2, o);
      px(ctx, 1 + i, 14 - i, 1, 1, i % 3 === 0 ? '#7a4b25' : '#c9934c');
    }
    // Reel near handle
    px(ctx, 4, 12, 3, 3, o);
    px(ctx, 5, 13, 1, 1, '#d8e6f2');
    // Line tip glint at top-right
    px(ctx, 14, 1, 1, 2, '#eef8ff');
    px(ctx, 14, 3, 1, 2, '#a7d8f5');
  });

  return { hand, axe, shovel, seeds, water, fence, shed, paver, fishingRod };
}

export function createPixelTextureKit(): PixelTextureKit {
  const fishGold = createFishTexture('#f59e36', '#ffe082');
  const farmerMaleSheet = createFarmerSpriteSheet('male');
  const farmerFemaleSheet = createFarmerSpriteSheet('female');
  return {
    grass: createGrassTexture(false, 101),
    grassFlowers: createGrassTexture(true, 102),
    forestMoss: createForestMossTexture(),
    sand: createSandTexture(),
    cobble: createCobbleTexture(),
    snow: createSnowTexture(),
    frostShore: createFrostShoreTexture(),
    snowPine: createSnowPineTexture(),
    iceRock: createIceRockTexture(),
    dirtPath: createDirtPathTexture(),
    tilledSoil: createTilledSoilTexture(false),
    wetTilledSoil: createTilledSoilTexture(true),
    water: createWaterTexture(),
    dioramaEarth: createDioramaEarthTexture(),
    barnWall: createBarnWallTexture(),
    woodTrim: createWoodTrimTexture(),
    roofShingle: createRoofShingleTexture(),
    stone: createStoneTexture(),
    foliage: createFoliageTexture(),
    bark: createBarkTexture(),
    farmerSheet: farmerMaleSheet,
    farmerMaleSheet,
    farmerFemaleSheet,
    merchantSprite: createMerchantSprite(),
    animals: createAnimalSheets(),
    tools: createToolTextures(),
    wildBadge: createWildBadgeTexture(),
    fishGold,
    fishBlue: createFishTexture('#4cb5e6', '#b8ecff'),
    cropSprout: createCropSproutTexture(),
    cropGrowing: createCropGrowingTexture(),
    crops: createVegetableTextures(),
    wildflower: createWildflowerTexture(),
    cattail: createCattailTexture(),
    heartIcon: createHeartIconTexture(),
    waterDropIcon: createWaterDropIconTexture(),
    sparkleIcon: createSparkleIconTexture(),
    fishIcon: fishGold,
  };
}
