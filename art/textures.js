import * as THREE from 'three';

/**
 * Generates the signature Xinzhuang Baseball Stadium concourse mosaic tile texture
 * (fine 12x12 tartan plaid of cream, warm yellow, sage green, and slate grey small tiles)
 * plus a matching roughness map for subtle specular floor reflection.
 */
/**
 * Generates the authentic 20x20 Xinzhuang concourse tartan plaid:
 *   [1G, 4S, 1G, 4S, 1G] (11 tiles) + [4Y, 1C, 4Y] (9 tiles) = 20 tiles per axis.
 * Intersections produce 2x2 taupe-grey clusters, 2x2 warm-yellow clusters,
 * and cream-beige transition blocks with continuous 1-tile green/cream lines.
 */
export function createFloorTileTextures() {
  const grid = 20;
  const cell = 48;
  const size = grid * cell; // 960x960 crisp texture

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  // Soft warm-grey grout
  cCtx.fillStyle = '#6b675f';
  cCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#e8e8e8';
  rCtx.fillRect(0, 0, size, size);

  const palette = {
    C: '#e2ddce', // cream / off-white line & intersection dots
    G: '#62745e', // olive-sage green line
    S: '#8d867d', // 4x4 taupe-grey block
    Y: '#dfd099', // 4x4 warm straw-yellow block
    L: '#dbd5c2', // 4x4 light cream-beige intersection block
  };

  const band = [
    'G', 'S', 'S', 'S', 'S', 'G', 'S', 'S', 'S', 'S', 'G',
    'Y', 'Y', 'Y', 'Y', 'C', 'Y', 'Y', 'Y', 'Y',
  ];

  for (let row = 0; row < grid; row++) {
    for (let col = 0; col < grid; col++) {
      const rCode = band[row];
      const cCode = band[col];

      let code;
      if (rCode === 'C' || cCode === 'C') {
        code = 'C';
      } else if (rCode === 'G' && cCode === 'G') {
        code = 'C'; // green-line intersections get 1 cream tile
      } else if (rCode === 'G' || cCode === 'G') {
        code = 'G';
      } else if (rCode === 'S' && cCode === 'S') {
        code = 'S';
      } else if (rCode === 'Y' && cCode === 'Y') {
        code = 'Y';
      } else {
        code = 'L';
      }

      const baseHex = palette[code];
      const x = col * cell + 1.6;
      const y = row * cell + 1.6;
      const w = cell - 3.2;

      const jitter = ((row * 17 + col * 11) % 7) * 2 - 6;
      cCtx.fillStyle = shiftColor(baseHex, jitter);
      cCtx.fillRect(x, y, w, w);

      cCtx.fillStyle = 'rgba(255,255,255,0.07)';
      cCtx.fillRect(x, y, w, 2.5);

      const roughVal = 70 + ((row * 7 + col * 13) % 22);
      rCtx.fillStyle = `rgb(${roughVal},${roughVal},${roughVal})`;
      rCtx.fillRect(x, y, w, w);
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = 8;

  return { map, roughnessMap };
}

/**
 * Generates the shared-border 6x5 tile unit for the inner <-> outer pillar strips:
 * Row 0:    [C, G, G, G, G, C]
 * Rows 1-4: [G, S, S, S, S, G]
 * When repeated, adjacent blocks share Row 0 -> "米白 綠綠綠綠 米白 綠綠綠綠 米白".
 */
export function createDarkStripTextures() {
  const cols = 6;
  const rows = 5;
  const cell = 64;
  const width = cols * cell;
  const height = rows * cell;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = width;
  colorCanvas.height = height;
  const cCtx = colorCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = width;
  roughCanvas.height = height;
  const rCtx = roughCanvas.getContext('2d');

  cCtx.fillStyle = '#4e4c47';
  cCtx.fillRect(0, 0, width, height);

  rCtx.fillStyle = '#e8e8e8';
  rCtx.fillRect(0, 0, width, height);

  const palette = {
    C: '#dad6ca', // shared cream corner
    G: '#5f725c', // olive-sage green edge
    S: '#8c857e', // 4x4 warm taupe-grey center
  };

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      // Put shared [C, G, G, G, G, C] at bottom row (row === rows - 1) so it maps to v = 0 (inner pillar)
      const isSharedRow = row === rows - 1;
      const isSideEdge = col === 0 || col === cols - 1;

      let code;
      if (isSharedRow && isSideEdge) {
        code = 'C';
      } else if (isSharedRow || isSideEdge) {
        code = 'G';
      } else {
        code = 'S';
      }

      const x = col * cell + 2.0;
      const y = row * cell + 2.0;
      const w = cell - 4.0;
      const jitter = ((row * 13 + col * 7) % 5) * 3 - 6;
      cCtx.fillStyle = shiftColor(palette[code], jitter);
      cCtx.fillRect(x, y, w, w);

      cCtx.fillStyle = 'rgba(255,255,255,0.08)';
      cCtx.fillRect(x, y, w, 3);

      const roughVal = 68 + ((row * 5 + col * 9) % 22);
      rCtx.fillStyle = `rgb(${roughVal},${roughVal},${roughVal})`;
      rCtx.fillRect(x, y, w, w);
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = 8;

  return { map, roughnessMap };
}

/**
 * Generates the plain warm-grey small square tile texture used between pillars
 * and along the outer wall / field-side edges.
 */
export function createBorderTileTextures() {
  const size = 256;
  const grid = 6;
  const cell = size / grid;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  cCtx.fillStyle = '#5c5a54';
  cCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#ebebeb';
  rCtx.fillRect(0, 0, size, size);

  for (let row = 0; row < grid; row++) {
    for (let col = 0; col < grid; col++) {
      const x = col * cell + 1.5;
      const y = row * cell + 1.5;
      const w = cell - 3.0;
      const jitter = ((row * 13 + col * 7) % 5) * 3 - 6;
      cCtx.fillStyle = shiftColor('#a6a39a', jitter);
      cCtx.fillRect(x, y, w, w);

      const roughVal = 115 + ((row * 5 + col * 9) % 24);
      rCtx.fillStyle = `rgb(${roughVal},${roughVal},${roughVal})`;
      rCtx.fillRect(x, y, w, w);
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = 8;

  return { map, roughnessMap };
}

/**
 * Generates the 10-tile repeating line texture:
 * "白白白白綠白白白白白" (4 White, 1 Green, 5 White).
 */
export function createWhiteLineTextures() {
  const cols = 10;
  const cell = 64;
  const width = cols * cell;
  const height = cell;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = width;
  colorCanvas.height = height;
  const cCtx = colorCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = width;
  roughCanvas.height = height;
  const rCtx = roughCanvas.getContext('2d');

  cCtx.fillStyle = '#4e4c47';
  cCtx.fillRect(0, 0, width, height);

  rCtx.fillStyle = '#e8e8e8';
  rCtx.fillRect(0, 0, width, height);

  // 白白白白綠白白白白白
  const seq = ['C', 'C', 'C', 'C', 'G', 'C', 'C', 'C', 'C', 'C'];
  const palette = {
    C: '#dad6ca', // white/cream
    G: '#5f725c', // olive-sage green
  };

  for (let col = 0; col < cols; col++) {
    const x = col * cell + 2.0;
    const y = 2.0;
    const w = cell - 4.0;
    const jitter = ((col * 11) % 5) * 2 - 4;
    cCtx.fillStyle = shiftColor(palette[seq[col]], jitter);
    cCtx.fillRect(x, y, w, w);

    cCtx.fillStyle = 'rgba(255,255,255,0.08)';
    cCtx.fillRect(x, y, w, 3);

    const roughVal = 68 + ((col * 7) % 18);
    rCtx.fillStyle = `rgb(${roughVal},${roughVal},${roughVal})`;
    rCtx.fillRect(x, y, w, w);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = 8;

  return { map, roughnessMap };
}

/**
 * Generates the 10-tile repeating green line texture:
 * "白 綠綠綠綠 綠 綠綠綠綠" (1 White, 9 Green).
 */
export function createGreenLineTextures() {
  const cols = 10;
  const cell = 64;
  const width = cols * cell;
  const height = cell;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = width;
  colorCanvas.height = height;
  const cCtx = colorCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = width;
  roughCanvas.height = height;
  const rCtx = roughCanvas.getContext('2d');

  cCtx.fillStyle = '#4e4c47';
  cCtx.fillRect(0, 0, width, height);

  rCtx.fillStyle = '#e8e8e8';
  rCtx.fillRect(0, 0, width, height);

  // 白 綠綠綠綠 綠 綠綠綠綠
  const seq = ['C', 'G', 'G', 'G', 'G', 'G', 'G', 'G', 'G', 'G'];
  const palette = {
    C: '#dad6ca',
    G: '#5f725c',
  };

  for (let col = 0; col < cols; col++) {
    const x = col * cell + 2.0;
    const y = 2.0;
    const w = cell - 4.0;
    const jitter = ((col * 11) % 5) * 2 - 4;
    cCtx.fillStyle = shiftColor(palette[seq[col]], jitter);
    cCtx.fillRect(x, y, w, w);

    cCtx.fillStyle = 'rgba(255,255,255,0.08)';
    cCtx.fillRect(x, y, w, 3);

    const roughVal = 68 + ((col * 7) % 18);
    rCtx.fillStyle = `rgb(${roughVal},${roughVal},${roughVal})`;
    rCtx.fillRect(x, y, w, w);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = 8;

  return { map, roughnessMap };
}

/**
 * Generates corrugated steel deck texture for the 3F underside (matching Photo 65ad1824).
 */
export function createCorrugatedDeckTexture() {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#aba698';
  ctx.fillRect(0, 0, w, h);

  // Corrugated ribs
  for (let x = 0; x < w; x += 16) {
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(x, 0, 5, h);
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.fillRect(x + 5, 0, 4, h);
  }

  // Subtle seam & weathering lines
  ctx.fillStyle = 'rgba(95, 75, 50, 0.14)';
  ctx.fillRect(0, 126, w, 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 3);
  return tex;
}

/**
 * Generates a live baseball broadcast screen texture for hanging concourse TVs.
 */
export function createBroadcastTVTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 144;
  const ctx = canvas.getContext('2d');

  // Outfield green & infield dirt
  ctx.fillStyle = '#479448';
  ctx.fillRect(0, 0, 256, 144);
  ctx.fillStyle = '#c48d5a';
  ctx.beginPath();
  ctx.ellipse(128, 120, 95, 45, 0, 0, Math.PI * 2);
  ctx.fill();

  // Pitcher silhouette
  ctx.fillStyle = '#e8ecf2';
  ctx.fillRect(123, 52, 10, 26);
  ctx.fillStyle = '#1d3f7a';
  ctx.fillRect(123, 46, 10, 7);

  // Bottom broadcast scorebug bar
  ctx.fillStyle = 'rgba(12, 22, 44, 0.9)';
  ctx.fillRect(10, 118, 236, 18);
  ctx.fillStyle = '#3b82f6';
  ctx.fillRect(10, 118, 48, 18);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 10px sans-serif';
  ctx.fillText('FBG  3  |  0  OPP   5下', 16, 131);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a transparent diamond/square safety-net texture for the outer skylight canopy.
 */
export function createSafetyNetTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, size, size);
  ctx.strokeStyle = 'rgba(28, 34, 42, 0.55)';
  ctx.lineWidth = 2.5;

  // Diagonal safety-net mesh
  for (let i = -size; i <= size * 2; i += 16) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + size, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i, size);
    ctx.lineTo(i + size, 0);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 6);
  return tex;
}

/**
 * Generates vertical walnut wood plank texture for under-stair kiosk walls (Photo 789b0648).
 */
export function createWoodPlankTexture() {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#745335';
  ctx.fillRect(0, 0, w, h);

  const planks = 8;
  const pw = w / planks;
  for (let p = 0; p < planks; p++) {
    const x = p * pw;
    const shade = ((p * 17) % 5) * 4 - 8;
    ctx.fillStyle = shiftColor('#785638', shade);
    ctx.fillRect(x + 1, 0, pw - 2, h);

    // Subtle vertical wood grain
    ctx.fillStyle = 'rgba(40, 24, 12, 0.16)';
    for (let g = 0; g < 6; g++) {
      const gx = x + 4 + ((p * 13 + g * 7) % (pw - 6));
      ctx.fillRect(gx, 0, 1.5, h);
    }

    // Plank seam
    ctx.fillStyle = 'rgba(25, 14, 6, 0.45)';
    ctx.fillRect(x, 0, 2, h);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  return tex;
}

/**
 * Generates the full baseball field texture (mowed grass stripes, infield dirt diamond,
 * warning track, white foul lines, batter's boxes, bases, and grass markings).
 */
export function createBaseballFieldTexture() {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Base outfield grass with mowed diagonal/vertical stripes
  ctx.fillStyle = '#3f843f';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.055)';
  for (let x = 0; x < size; x += 28) {
    ctx.fillRect(x, 0, 14, size);
  }

  // Home plate pixel coordinates (field centered at x=512, home plate near y=820)
  const hx = 512;
  const hy = 820;
  const baseDist = 148;

  // Deep red-brown outfield warning track along the blue outfield wall
  ctx.strokeStyle = '#9a4332';
  ctx.lineWidth = 28;
  ctx.beginPath();
  ctx.arc(hx, hy, 465, Math.PI * 1.24, Math.PI * 1.76);
  ctx.stroke();

  // Red-brown dirt infield arc & warning track along foul lines
  ctx.fillStyle = '#b47c4f';
  ctx.beginPath();
  ctx.arc(hx, hy - 140, 220, Math.PI * 1.12, Math.PI * 1.88);
  ctx.lineTo(hx + 45, hy + 25);
  ctx.lineTo(hx - 45, hy + 25);
  ctx.closePath();
  ctx.fill();

  // Inner grass diamond
  ctx.fillStyle = '#438c43';
  ctx.beginPath();
  ctx.moveTo(hx, hy - 14);
  ctx.lineTo(hx + baseDist - 18, hy - baseDist);
  ctx.lineTo(hx, hy - baseDist * 2 + 18);
  ctx.lineTo(hx - baseDist + 18, hy - baseDist);
  ctx.closePath();
  ctx.fill();

  // Home plate dirt circle & pitcher's mound
  ctx.fillStyle = '#b47c4f';
  ctx.beginPath();
  ctx.arc(hx, hy, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(hx, hy - baseDist, 24, 0, Math.PI * 2);
  ctx.fill();

  // White foul lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.lineTo(hx - 480, hy - 480);
  ctx.moveTo(hx, hy);
  ctx.lineTo(hx + 480, hy - 480);
  ctx.stroke();

  // White bases (1B, 2B, 3B, Home)
  ctx.fillStyle = '#ffffff';
  for (const [bx, by] of [
    [hx + baseDist, hy - baseDist],
    [hx, hy - baseDist * 2],
    [hx - baseDist, hy - baseDist],
    [hx, hy],
  ]) {
    ctx.fillRect(bx - 5, by - 5, 10, 10);
  }

  // Batter's boxes & Catcher's box around home plate
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(hx - 16, hy - 10, 9, 20);
  ctx.strokeRect(hx + 7, hy - 10, 9, 20);
  ctx.strokeRect(hx - 8, hy + 12, 16, 14);

  // 1st-Base & 3rd-Base Coach's Boxes (指導教練站立區) on the home-plate side of 1B/3B
  for (const sign of [-1, 1]) {
    ctx.save();
    ctx.translate(hx + sign * (baseDist + 4), hy - (baseDist - 36));
    ctx.rotate(sign * (Math.PI / 4));
    ctx.strokeRect(-9, -18, 18, 36);
    ctx.restore();
  }

  // Official "G" logo is rendered as a transparent decal in geo/infield.js

  // "momo" & "台灣大哥大" placed along the foul-line grass clear of the coach's boxes
  ctx.save();
  ctx.translate(hx + 72, hy - 38);
  ctx.rotate(-Math.PI / 4);
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.fillText('momo', 0, 0);
  ctx.restore();

  ctx.save();
  ctx.translate(hx - 108, hy - 72);
  ctx.rotate(Math.PI / 4);
  ctx.font = 'bold 17px "Noto Sans TC", sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.fillText('台灣大哥大', 0, 0);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Generates concrete texture for beams, pillars, and outer walls.
 */
export function createConcreteTexture(baseHex = '#b8b9b5', gridLines = false) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 2400; i++) {
    const x = (i * 73) % size;
    const y = (i * 137) % size;
    const alpha = i % 2 === 0 ? 0.035 : 0.025;
    ctx.fillStyle = i % 2 === 0 ? `rgba(0,0,0,${alpha})` : `rgba(255,255,255,${alpha})`;
    ctx.fillRect(x, y, 2, 2);
  }

  if (gridLines) {
    ctx.strokeStyle = 'rgba(0,0,0,0.12)';
    ctx.lineWidth = 1;
    for (let p = 0; p < size; p += 32) {
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Generates tactile paving texture (導盲磚).
 */
export function createTactileTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#a3a5a1';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#7e807c';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, size - 2, size - 2);

  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const cx = c * 32 + 16;
      const cy = r * 32 + 16;
      ctx.fillStyle = '#c1c3be';
      ctx.beginPath();
      ctx.arc(cx, cy, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#777975';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Generates an off-white / warm eggshell oil-based painted concrete texture for pillars.
 * Smooth semi-gloss roller texture without harsh grid seams.
 */
export function createOilPaintedPillarTexture(baseHex = '#dbd8cf') {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Warm off-white oil-paint base (not pure stark white)
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // Subtle vertical roller-pass sheen streaks
  for (let i = 0; i < 48; i++) {
    const x = (i * 43) % size;
    const w = 14 + (i % 5) * 6;
    const isLight = i % 2 === 0;
    ctx.fillStyle = isLight ? 'rgba(255, 253, 248, 0.035)' : 'rgba(130, 126, 118, 0.025)';
    ctx.fillRect(x, 0, w, size);
  }

  // Fine paint-roller stipple micro-texture (seamless wrap)
  for (let i = 0; i < 5600; i++) {
    const x = (i * 97) % size;
    const y = (i * 193) % size;
    const isLight = i % 3 !== 0;
    ctx.fillStyle = isLight ? 'rgba(255, 255, 252, 0.045)' : 'rgba(110, 108, 102, 0.03)';
    ctx.fillRect(x, y, 2, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

function shiftColor(hex, amount) {
  const num = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, (num >> 16) + amount));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0xff) + amount));
  const b = Math.min(255, Math.max(0, (num & 0xff) + amount));
  return `rgb(${r},${g},${b})`;
}
