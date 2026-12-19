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
