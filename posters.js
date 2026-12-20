import * as THREE from 'three';

/**
 * Creates a blue-and-white stadium section sign texture matching Photo 4 ("A6 | ROW 1-18 排").
 */
export function createSectionSignTexture(code, rowRange = '1-18', arrowDir = 'right') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  // Deep Guardians navy-blue background
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#193b78');
  grad.addColorStop(1, '#112a59');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  const arrowX = arrowDir === 'left' ? 105 : 407;
  const divX = arrowDir === 'left' ? 190 : 322;
  const textX = arrowDir === 'left' ? 335 : 177;

  // White circle with navy directional arrow
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(arrowX, 128, 46, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#15346b';
  ctx.beginPath();
  if (arrowDir === 'left') {
    ctx.moveTo(arrowX - 24, 128);
    ctx.lineTo(arrowX + 4, 101);
    ctx.lineTo(arrowX + 4, 117);
    ctx.lineTo(arrowX + 24, 117);
    ctx.lineTo(arrowX + 24, 139);
    ctx.lineTo(arrowX + 4, 139);
    ctx.lineTo(arrowX + 4, 155);
  } else {
    ctx.moveTo(arrowX + 24, 128);
    ctx.lineTo(arrowX - 4, 101);
    ctx.lineTo(arrowX - 4, 117);
    ctx.lineTo(arrowX - 24, 117);
    ctx.lineTo(arrowX - 24, 139);
    ctx.lineTo(arrowX - 4, 139);
    ctx.lineTo(arrowX - 4, 155);
  }
  ctx.closePath();
  ctx.fill();

  // Crisp vertical white divider line
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(divX, 46);
  ctx.lineTo(divX, 210);
  ctx.stroke();

  // Section code (e.g. A6, B1)
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = 'bold 94px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
  ctx.fillText(code, textX, 134);

  // Row range ("ROW 1-18 排")
  ctx.fillStyle = '#e2edff';
  ctx.font = '600 28px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
  ctx.fillText(`ROW ${rowRange} 排`, textX, 190);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Creates overhead directional hanging sign texture (e.g. "三壘側洗手間 · C1-13 | A2-13").
 */
export function createOverheadSignTexture(leftLabel, rightLabel) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#132a57';
  ctx.fillRect(0, 0, 1024, 192);

  ctx.strokeStyle = '#6ea0f5';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 1016, 184);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 48px "Noto Sans TC", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(leftLabel, 48, 114);

  ctx.fillStyle = '#dbeafe';
  ctx.font = '600 42px "Noto Sans TC", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(rightLabel, 976, 114);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createThreeSectionSignTexture(drawFn) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#132a57';
  ctx.fillRect(0, 0, 1024, 192);

  ctx.strokeStyle = '#6ea0f5';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 1016, 184);

  const drawCircleIcon = (cx, cy, r, drawGlyph) => {
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#132a57';
    ctx.fillStyle = '#132a57';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    drawGlyph(cx, cy, r);
    ctx.restore();
  };

  const drawUpArrow = (cx, cy) => {
    ctx.beginPath();
    ctx.moveTo(cx, cy + 16);
    ctx.lineTo(cx, cy - 15);
    ctx.moveTo(cx - 12, cy - 3);
    ctx.lineTo(cx, cy - 16);
    ctx.lineTo(cx + 12, cy - 3);
    ctx.stroke();
  };

  const drawRightArrow = (cx, cy) => {
    ctx.beginPath();
    ctx.moveTo(cx - 16, cy);
    ctx.lineTo(cx + 15, cy);
    ctx.moveTo(cx + 3, cy - 12);
    ctx.lineTo(cx + 16, cy);
    ctx.lineTo(cx + 3, cy + 12);
    ctx.stroke();
  };

  const drawLeftArrow = (cx, cy) => {
    ctx.beginPath();
    ctx.moveTo(cx + 16, cy);
    ctx.lineTo(cx - 15, cy);
    ctx.moveTo(cx - 3, cy - 12);
    ctx.lineTo(cx - 16, cy);
    ctx.lineTo(cx - 3, cy + 12);
    ctx.stroke();
  };

  const drawStairsGlyph = (cx, cy) => {
    ctx.beginPath();
    ctx.moveTo(cx - 16, cy + 14);
    ctx.lineTo(cx - 6, cy + 14);
    ctx.lineTo(cx - 6, cy + 5);
    ctx.lineTo(cx + 4, cy + 5);
    ctx.lineTo(cx + 4, cy - 4);
    ctx.lineTo(cx + 14, cy - 4);
    ctx.lineTo(cx + 14, cy - 13);
    ctx.stroke();
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(cx - 13, cy - 1);
    ctx.lineTo(cx - 1, cy - 13);
    ctx.moveTo(cx - 8, cy - 13);
    ctx.lineTo(cx - 1, cy - 13);
    ctx.lineTo(cx - 1, cy - 6);
    ctx.stroke();
  };

  const drawDivider = (x) => {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, 34);
    ctx.lineTo(x, 158);
    ctx.stroke();
  };

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  drawFn(ctx, { drawCircleIcon, drawUpArrow, drawRightArrow, drawLeftArrow, drawStairsGlyph, drawDivider });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Creates the 3-section Xinzhuang Stadium overhead sign at B6:
 * - reverse = false (looking toward outfield): ↑ B6 - B11 | D1 - D13 (stairs) | 洗手間 →
 * - reverse = true  (looking toward home plate): ← 洗手間 | (stairs) D1 - D13 | B6 - B1 ↑
 */
export function createB6StairSignTexture(reverse = false) {
  return createThreeSectionSignTexture((ctx, { drawCircleIcon, drawUpArrow, drawRightArrow, drawLeftArrow, drawStairsGlyph, drawDivider }) => {
    if (!reverse) {
      drawCircleIcon(68, 96, 30, drawUpArrow);
      ctx.font = 'bold 48px "Noto Sans TC", sans-serif';
      ctx.fillText('B6 - B11', 114, 98);
      drawDivider(352);

      ctx.fillText('D1 - D13', 382, 98);
      drawCircleIcon(642, 96, 30, drawStairsGlyph);
      drawDivider(702);

      ctx.font = 'bold 46px "Noto Sans TC", sans-serif';
      ctx.fillText('洗手間', 732, 98);
      drawCircleIcon(944, 96, 30, drawRightArrow);
    } else {
      drawCircleIcon(68, 96, 30, drawLeftArrow);
      ctx.font = 'bold 46px "Noto Sans TC", sans-serif';
      ctx.fillText('洗手間', 114, 98);
      drawDivider(290);

      drawCircleIcon(342, 96, 30, drawStairsGlyph);
      ctx.font = 'bold 48px "Noto Sans TC", sans-serif';
      ctx.fillText('D1 - D13', 392, 98);
      drawDivider(650);

      ctx.fillText('B6 - B1', 686, 98);
      drawCircleIcon(944, 96, 30, drawUpArrow);
    }
  });
}

/**
 * Creates the 3-section Xinzhuang Stadium overhead sign at B7:
 * - reverse = false (looking toward outfield): ↑ B7 - B11 | (blank) | D1 - D13 (stairs)
 * - reverse = true  (looking toward home plate): (stairs) D1 - D13 | ↑ 洗手間 | B7 - B1 ↑
 */
export function createB7StairSignTexture(reverse = false) {
  return createThreeSectionSignTexture((ctx, { drawCircleIcon, drawUpArrow, drawStairsGlyph, drawDivider }) => {
    if (!reverse) {
      drawCircleIcon(68, 96, 30, drawUpArrow);
      ctx.font = 'bold 48px "Noto Sans TC", sans-serif';
      ctx.fillText('B7 - B11', 114, 98);
      drawDivider(356);
      // Middle section intentionally blank
      drawDivider(638);

      ctx.fillText('D1 - D13', 670, 98);
      drawCircleIcon(944, 96, 30, drawStairsGlyph);
    } else {
      drawCircleIcon(68, 96, 30, drawStairsGlyph);
      ctx.font = 'bold 48px "Noto Sans TC", sans-serif';
      ctx.fillText('D1 - D13', 114, 98);
      drawDivider(366);

      drawCircleIcon(412, 96, 30, drawUpArrow);
      ctx.font = 'bold 46px "Noto Sans TC", sans-serif';
      ctx.fillText('洗手間', 456, 98);
      drawDivider(642);

      ctx.font = 'bold 48px "Noto Sans TC", sans-serif';
      ctx.fillText('B7 - B1', 680, 98);
      drawCircleIcon(944, 96, 30, drawUpArrow);
    }
  });
}

/**
 * Creates a symmetric 3-section Xinzhuang Stadium sign for concourse bays
 * (A3/A5/A7 on Left wing, B5 on Right wing) with accurate arrow directions.
 */
export function createWingSectionSignTexture({ left, mid, right }) {
  return createThreeSectionSignTexture((ctx, icons) => {
    const drawCell = (cell, xStart, xEnd, isFirst) => {
      if (!cell) return;
      const { icon, label, iconPos = 'left', fontSize = 46 } = cell;
      const iconFn =
        icon === 'up'
          ? icons.drawUpArrow
          : icon === 'left'
            ? icons.drawLeftArrow
            : icon === 'right'
              ? icons.drawRightArrow
              : icon === 'stairs'
                ? icons.drawStairsGlyph
                : null;

      const cxLeft = xStart + 44;
      const cxRight = xEnd - 44;
      ctx.font = `bold ${fontSize}px "Noto Sans TC", sans-serif`;

      if (iconFn && iconPos === 'left') {
        icons.drawCircleIcon(cxLeft, 96, 30, iconFn);
        ctx.fillText(label, cxLeft + 46, 98);
      } else if (iconFn && iconPos === 'right') {
        ctx.fillText(label, isFirst ? 44 : xStart + 24, 98);
        icons.drawCircleIcon(cxRight, 96, 30, iconFn);
      } else {
        ctx.fillText(label, xStart + 24, 98);
      }
    };

    drawCell(left, 24, 356, true);
    icons.drawDivider(356);
    drawCell(mid, 356, 668, false);
    icons.drawDivider(668);
    drawCell(right, 668, 988, false);
  });
}

/**
 * Creates the wide Home-Plate Grand Entrance overhead sign (side: 'left' | 'right'):
 * - 'left'  (Photo 0fadc794): [stairs] D1-D13 ← B1-B11   A1-A11 → C1-C13 [stairs] | ↑ 出口
 * - 'right' (Photo 41405f1e): ↑ 出口 | [stairs] D1-D13 ← B1-B11   A1-A11 → C1-C13 [stairs]
 */
export function createEntranceGateSignTexture(side) {
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#132a57';
  ctx.fillRect(0, 0, 1280, 192);
  ctx.strokeStyle = '#6ea0f5';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 1272, 184);

  const drawCircleIcon = (cx, cy, r, drawGlyph) => {
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#132a57';
    ctx.fillStyle = '#132a57';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    drawGlyph(cx, cy);
    ctx.restore();
  };

  const drawUp = (cx, cy) => {
    ctx.beginPath();
    ctx.moveTo(cx, cy + 13);
    ctx.lineTo(cx, cy - 12);
    ctx.moveTo(cx - 10, cy - 2);
    ctx.lineTo(cx, cy - 13);
    ctx.lineTo(cx + 10, cy - 2);
    ctx.stroke();
  };
  const drawLeft = (cx, cy) => {
    ctx.beginPath();
    ctx.moveTo(cx + 13, cy);
    ctx.lineTo(cx - 12, cy);
    ctx.moveTo(cx - 2, cy - 10);
    ctx.lineTo(cx - 13, cy);
    ctx.lineTo(cx - 2, cy + 10);
    ctx.stroke();
  };
  const drawRight = (cx, cy) => {
    ctx.beginPath();
    ctx.moveTo(cx - 13, cy);
    ctx.lineTo(cx + 12, cy);
    ctx.moveTo(cx + 2, cy - 10);
    ctx.lineTo(cx + 13, cy);
    ctx.lineTo(cx + 2, cy + 10);
    ctx.stroke();
  };
  const drawStairs = (cx, cy) => {
    ctx.beginPath();
    ctx.moveTo(cx - 13, cy + 11);
    ctx.lineTo(cx - 5, cy + 11);
    ctx.lineTo(cx - 5, cy + 4);
    ctx.lineTo(cx + 3, cy + 4);
    ctx.lineTo(cx + 3, cy - 3);
    ctx.lineTo(cx + 12, cy - 3);
    ctx.lineTo(cx + 12, cy - 11);
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 11, cy - 1);
    ctx.lineTo(cx - 1, cy - 11);
    ctx.moveTo(cx - 7, cy - 11);
    ctx.lineTo(cx - 1, cy - 11);
    ctx.lineTo(cx - 1, cy - 5);
    ctx.stroke();
  };

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  const drawMainBlock = (x0) => {
    drawCircleIcon(x0 + 32, 96, 25, drawStairs);
    ctx.font = 'bold 38px "Noto Sans TC", sans-serif';
    ctx.fillText('D1-D13', x0 + 68, 98);
    drawCircleIcon(x0 + 234, 96, 25, drawLeft);
    ctx.fillText('B1-B11', x0 + 270, 98);

    // Center gap between B1-B11 and A1-A11
    ctx.fillText('A1-A11', x0 + 470, 98);
    drawCircleIcon(x0 + 634, 96, 25, drawRight);
    ctx.fillText('C1-C13', x0 + 670, 98);
    drawCircleIcon(x0 + 834, 96, 25, drawStairs);
  };

  const drawExitBlock = (x0) => {
    drawCircleIcon(x0 + 34, 96, 26, drawUp);
    ctx.font = 'bold 44px "Noto Sans TC", sans-serif';
    ctx.fillText('出口', x0 + 76, 98);
  };

  const drawDiv = (x) => {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, 34);
    ctx.lineTo(x, 158);
    ctx.stroke();
  };

  if (side === 'left') {
    drawMainBlock(30);
    drawDiv(920);
    drawExitBlock(964);
  } else {
    drawExitBlock(34);
    drawDiv(274);
    drawMainBlock(320);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Creates a vertical Fubon Guardians pillar branding texture.
 */
export function createGuardiansPillarTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#142952';
  ctx.fillRect(0, 0, 256, 1024);

  ctx.fillStyle = '#1e4287';
  ctx.fillRect(0, 0, 24, 1024);
  ctx.fillRect(232, 0, 24, 1024);

  ctx.save();
  ctx.translate(128, 512);
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = 'bold 54px "Noto Sans TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FUBON GUARDIANS', 0, 0);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Creates the red-and-white vertical "小心飛球 注意安全" warning sticker for pillars.
 */
export function createWatchBallStickerTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 360;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#f2f3f5';
  ctx.fillRect(0, 0, 160, 360);

  // Red top header
  ctx.fillStyle = '#b92b27';
  ctx.fillRect(0, 0, 160, 44);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('WATCH OUT FOR BALL', 80, 27);

  // Vertical red Chinese text
  ctx.fillStyle = '#b92b27';
  ctx.font = 'bold 38px "Noto Sans TC", sans-serif';
  const leftChars = ['小', '心', '飛', '球'];
  const rightChars = ['注', '意', '安', '全'];
  for (let i = 0; i < 4; i++) {
    ctx.fillText(rightChars[i], 46, 98 + i * 48);
    ctx.fillText(leftChars[i], 114, 98 + i * 48);
  }

  // Blue wheelchair accessibility icon at bottom
  ctx.fillStyle = '#1d56a8';
  ctx.fillRect(14, 278, 132, 70);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 42px sans-serif';
  ctx.fillText('♿', 80, 328);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
