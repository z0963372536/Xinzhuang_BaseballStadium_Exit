import * as THREE from 'three';

/**
 * Phase 1 + Phase 2 Light Show:
 * - Two synced low-poly InstancedMeshes (head + torso/shoulders) for ~750 fans
 * - Lightweight Math.sin vertical bobbing + a single THREE.Points sea of flashing
 *   blue/white cheering glow points (no real-time PointLights added).
 */
export function createLightShowFans(seatAnchors = [], targetCount = 750, stadiumHooks = {}) {
  const group = new THREE.Group();
  group.visible = false;

  const count = Math.min(targetCount, seatAnchors.length);
  if (count <= 0) return group;

  // Low-poly torso/shoulders + low-poly head sphere
  const torsoGeo = new THREE.CapsuleGeometry(0.17, 0.36, 2, 6);
  torsoGeo.scale(1.18, 1.0, 0.72);
  torsoGeo.translate(0, 0.35, 0);

  const headGeo = new THREE.SphereGeometry(0.125, 6, 5);

  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.92,
    metalness: 0.0,
    envMapIntensity: 0.35,
    emissive: new THREE.Color(0x162238),
    emissiveIntensity: 0.45,
  });

  const torsoMesh = new THREE.InstancedMesh(torsoGeo, mat, count);
  const headMesh = new THREE.InstancedMesh(headGeo, mat, count);
  for (const m of [torsoMesh, headMesh]) {
    m.castShadow = false;
    m.receiveShadow = false;
    m.frustumCulled = false;
    group.add(m);
  }

  // Muted dark-blue and dim slate-gray-white palette for fan bodies
  const bodyPalette = [
    new THREE.Color(0x162d59),
    new THREE.Color(0x1e3f7a),
    new THREE.Color(0x284e8f),
    new THREE.Color(0x526075),
    new THREE.Color(0x7c8899),
  ];

  // Bright blue/cyan/white palette for hand-held cheering light Points
  const lightPalette = [
    new THREE.Color(0x38bdf8),
    new THREE.Color(0x60a5fa),
    new THREE.Color(0xe0f2fe),
    new THREE.Color(0x93c5fd),
  ];

  // Soft radial glow sprite for THREE.Points cheering lights
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = 32;
  glowCanvas.height = 32;
  const gCtx = glowCanvas.getContext('2d');
  const grad = gCtx.createRadialGradient(16, 16, 1, 16, 16, 16);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.35, 'rgba(255, 255, 255, 0.75)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  gCtx.fillStyle = grad;
  gCtx.fillRect(0, 0, 32, 32);
  const glowTex = new THREE.CanvasTexture(glowCanvas);

  const ptPositions = new Float32Array(count * 3);
  const ptColors = new Float32Array(count * 3);
  const fans = [];

  const dummy = new THREE.Object3D();
  const stride = seatAnchors.length / count;
  for (let i = 0; i < count; i++) {
    const anchor = seatAnchors[Math.min(seatAnchors.length - 1, Math.floor(i * stride))];
    const hScale = 0.92 + Math.random() * 0.2;
    const baseY = anchor.y + 0.04;
    const rotY = anchor.rotY + (Math.random() - 0.5) * 0.18;
    const phase = Math.random() * Math.PI * 2;

    dummy.position.set(anchor.x, baseY, anchor.z);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.set(1, hScale, 1);
    dummy.updateMatrix();
    torsoMesh.setMatrixAt(i, dummy.matrix);

    dummy.position.set(anchor.x, baseY + 0.78 * hScale, anchor.z);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    headMesh.setMatrixAt(i, dummy.matrix);

    const bodyCol = bodyPalette[Math.floor(Math.random() * bodyPalette.length)];
    torsoMesh.setColorAt(i, bodyCol);
    headMesh.setColorAt(i, bodyCol);

    // Shoulder/upper-chest pivot slightly forward toward the field for rainbow-arc waving
    const fwdX = Math.sin(rotY);
    const fwdZ = Math.cos(rotY);
    const rightX = Math.cos(rotY);
    const rightZ = -Math.sin(rotY);
    const shoulderX = anchor.x + fwdX * 0.22;
    const shoulderZ = anchor.z + fwdZ * 0.22;
    const shoulderY = baseY + 0.56 * hScale;
    const speed = 2.6 + Math.random() * 0.9;
    const armLength = 0.38 + Math.random() * 0.16;

    ptPositions[i * 3] = shoulderX;
    ptPositions[i * 3 + 1] = shoulderY + armLength;
    ptPositions[i * 3 + 2] = shoulderZ;

    const lCol = lightPalette[Math.floor(Math.random() * lightPalette.length)];
    ptColors[i * 3] = lCol.r;
    ptColors[i * 3 + 1] = lCol.g;
    ptColors[i * 3 + 2] = lCol.b;

    fans.push({
      x: anchor.x,
      baseY,
      z: anchor.z,
      rotY,
      hScale,
      shoulderX,
      shoulderY,
      shoulderZ,
      rightX,
      rightZ,
      speed,
      armLength,
      phase,
      r: lCol.r,
      g: lCol.g,
      b: lCol.b,
    });
  }

  for (const m of [torsoMesh, headMesh]) {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }

  const ptGeo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(ptPositions, 3);
  const colAttr = new THREE.BufferAttribute(ptColors, 3);
  ptGeo.setAttribute('position', posAttr);
  ptGeo.setAttribute('color', colAttr);

  const ptMat = new THREE.PointsMaterial({
    size: 0.42,
    map: glowTex,
    vertexColors: true,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const cheerPoints = new THREE.Points(ptGeo, ptMat);
  cheerPoints.frustumCulled = false;
  group.add(cheerPoints);

  // 3 additive spotlight glow patches sweeping smoothly across the infield grass (no real-time lights)
  const fieldPatchSpecs = [
    { color: 0x2563eb, size: 32, sx: 26, sz: 18, speedX: 0.72, speedZ: 0.54, phase: 0.0 },
    { color: 0x38bdf8, size: 28, sx: 24, sz: 20, speedX: 0.65, speedZ: 0.48, phase: 2.1 },
    { color: 0xf8fafc, size: 24, sx: 20, sz: 16, speedX: 0.84, speedZ: 0.62, phase: 4.2 },
  ];
  const fieldPatches = fieldPatchSpecs.map((spec) => {
    const pMat = new THREE.MeshBasicMaterial({
      map: glowTex,
      color: spec.color,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const patch = new THREE.Mesh(new THREE.PlaneGeometry(spec.size, spec.size), pMat);
    patch.rotation.x = -Math.PI / 2;
    patch.position.set(0, -6.36, -84);
    group.add(patch);
    return { mesh: patch, mat: pMat, spec };
  });

  const canopyBayMats = stadiumHooks.canopyBayMats || [];
  const canopySpotAnchors = stadiumHooks.canopySpotAnchors || [];
  const ledRibbonMat = stadiumHooks.ledRibbonMat || null;
  const fubonBlue = new THREE.Color(0x2563eb);
  const fubonCyan = new THREE.Color(0x38bdf8);
  const brightWhite = new THREE.Color(0xe0f2fe);

  // Gradient emissiveMap for the curved canopy bays:
  // v=0 (bottom of canvas, y=128) is the steel-truss side (brightest), fading smoothly to black at v=1 (y=0)
  const emCanvas = document.createElement('canvas');
  emCanvas.width = 128;
  emCanvas.height = 128;
  const eCtx = emCanvas.getContext('2d');
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, 128, 128);
  const eGrad = eCtx.createRadialGradient(64, 118, 10, 64, 72, 82);
  eGrad.addColorStop(0.0, '#ffffff');
  eGrad.addColorStop(0.4, '#b8b8b8');
  eGrad.addColorStop(0.75, '#404040');
  eGrad.addColorStop(1.0, '#000000');
  eCtx.fillStyle = eGrad;
  eCtx.fillRect(0, 0, 128, 128);
  const canopyEmissiveTex = new THREE.CanvasTexture(emCanvas);

  for (const entry of canopyBayMats) {
    entry.mat.emissiveMap = canopyEmissiveTex;
    entry.mat.needsUpdate = true;
  }

  // Minimal LED fixture source bars right at the outer truss edge of each canopy bay (1 InstancedMesh)
  let fixtureBarMesh = null;
  if (canopySpotAnchors.length > 0) {
    const barGeo = new THREE.BoxGeometry(0.62, 0.14, 0.14);
    const barMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    fixtureBarMesh = new THREE.InstancedMesh(barGeo, barMat, canopySpotAnchors.length);
    fixtureBarMesh.castShadow = false;
    fixtureBarMesh.receiveShadow = false;
    fixtureBarMesh.frustumCulled = false;
    for (let k = 0; k < canopySpotAnchors.length; k++) {
      const a = canopySpotAnchors[k];
      dummy.position.set(a.outMid.x, a.outMid.y - 0.16, a.outMid.z);
      dummy.lookAt(a.frontMid.x, a.outMid.y - 0.16, a.frontMid.z);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      fixtureBarMesh.setMatrixAt(k, dummy.matrix);
      fixtureBarMesh.setColorAt(k, fubonBlue);
    }
    fixtureBarMesh.instanceMatrix.needsUpdate = true;
    if (fixtureBarMesh.instanceColor) fixtureBarMesh.instanceColor.needsUpdate = true;
    group.add(fixtureBarMesh);
  }

  // High-res 2048x128 CanvasTexture for 3F Ribbon LED ("60 TSENG JYUN-YUE")
  const ribCanvas = document.createElement('canvas');
  ribCanvas.width = 2048;
  ribCanvas.height = 128;
  const rCtx = ribCanvas.getContext('2d');

  // Vivid royal-blue to electric-blue horizontal gradient background
  const rGrad = rCtx.createLinearGradient(0, 0, 2048, 0);
  rGrad.addColorStop(0.0, '#0e286e');
  rGrad.addColorStop(0.28, '#1d4ed8');
  rGrad.addColorStop(0.5, '#0ea5e9');
  rGrad.addColorStop(0.75, '#1d4ed8');
  rGrad.addColorStop(1.0, '#0e286e');
  rCtx.fillStyle = rGrad;
  rCtx.fillRect(0, 0, 2048, 128);

  // 3 sleek horizontal "head-bright, tail-fade" laser beams (~8%-11% of 128px height)
  const laserBeams = [
    { x: 140, y: 18, len: 520, h: 10 },
    { x: 860, y: 60, len: 620, h: 13 },
    { x: 1380, y: 98, len: 480, h: 10 },
  ];
  for (const lb of laserBeams) {
    const lGrad = rCtx.createLinearGradient(lb.x, 0, lb.x + lb.len, 0);
    lGrad.addColorStop(0.0, 'rgba(56, 189, 248, 0.0)');
    lGrad.addColorStop(0.45, 'rgba(56, 189, 248, 0.28)');
    lGrad.addColorStop(0.85, 'rgba(186, 230, 253, 0.82)');
    lGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0.96)');
    rCtx.fillStyle = lGrad;
    rCtx.fillRect(lb.x, lb.y, lb.len, lb.h);
  }

  // Sharp bold italic white number & name (~75% of 128px height) with restrained glow
  rCtx.font = 'italic 900 94px "Noto Sans TC", Arial, sans-serif';
  rCtx.textAlign = 'center';
  rCtx.textBaseline = 'middle';
  rCtx.shadowColor = 'rgba(56, 189, 248, 0.65)';
  rCtx.shadowBlur = 6;
  rCtx.lineWidth = 4;
  rCtx.strokeStyle = '#071430';
  rCtx.strokeText('60   TSENG JYUN-YUE', 1024, 65);
  rCtx.fillStyle = '#ffffff';
  rCtx.fillText('60   TSENG JYUN-YUE', 1024, 65);
  rCtx.shadowBlur = 0;

  const ribbonTex = new THREE.CanvasTexture(ribCanvas);
  ribbonTex.colorSpace = THREE.SRGBColorSpace;
  ribbonTex.wrapS = THREE.RepeatWrapping;
  ribbonTex.wrapT = THREE.ClampToEdgeWrapping;
  let ribbonApplied = false;
  let prevNowSec = null;

  group.userData.resetVisuals = () => {
    ribbonApplied = false;
    prevNowSec = null;
    ribbonTex.offset.x = 0;
    for (const entry of canopyBayMats) {
      entry.mat.color.setHex(0x6b7d9c);
      entry.mat.emissive.setHex(0x16294d);
      entry.mat.emissiveIntensity = 0.04;
    }
    if (ledRibbonMat) {
      ledRibbonMat.map = null;
      ledRibbonMat.emissiveMap = null;
      ledRibbonMat.color.setHex(0x0c111a);
      ledRibbonMat.emissive.setHex(0x000000);
      ledRibbonMat.emissiveIntensity = 0;
      ledRibbonMat.needsUpdate = true;
    }
  };

  const maxAngle = 0.88; // ~50 deg each side -> rainbow wiper arc
  group.userData.updateFans = (nowSec) => {
    for (let i = 0; i < count; i++) {
      const f = fans[i];
      const bob = Math.sin(nowSec * 3.0 + f.phase) * 0.022;
      const y = f.baseY + bob;

      dummy.position.set(f.x, y, f.z);
      dummy.rotation.set(0, f.rotY, 0);
      dummy.scale.set(1, f.hScale, 1);
      dummy.updateMatrix();
      torsoMesh.setMatrixAt(i, dummy.matrix);

      dummy.position.set(f.x, y + 0.78 * f.hScale, f.z);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      headMesh.setMatrixAt(i, dummy.matrix);

      // Shoulder-pivot rainbow arc: theta = sin(t * speed + phase) * maxAngle
      const theta = Math.sin(nowSec * f.speed + f.phase) * maxAngle;
      const arcX = Math.sin(theta) * f.armLength;
      const arcY = Math.cos(theta) * f.armLength;
      ptPositions[i * 3] = f.shoulderX + f.rightX * arcX;
      ptPositions[i * 3 + 1] = f.shoulderY + bob + arcY;
      ptPositions[i * 3 + 2] = f.shoulderZ + f.rightZ * arcX;

      const twinkle = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(nowSec * 5.8 + f.phase * 2.3));
      ptColors[i * 3] = f.r * twinkle;
      ptColors[i * 3 + 1] = f.g * twinkle;
      ptColors[i * 3 + 2] = f.b * twinkle;
    }
    torsoMesh.instanceMatrix.needsUpdate = true;
    headMesh.instanceMatrix.needsUpdate = true;
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;

    // 3-stage light show cycle (13s total):
    // A (0-7s): slow breathing wave; B (7-11s): fast alternating chase; C (11-13s): full-bright climax -> smooth fade
    const dt = prevNowSec === null ? 0.016 : Math.min(0.05, Math.max(0, nowSec - prevNowSec));
    prevNowSec = nowSec;
    const cycleT = nowSec % 13.0;
    const tmpCol = new THREE.Color();
    let ribScrollSpeed = 0.28;
    let ribInt = 0.85;

    if (cycleT < 7.0) {
      // Phase A: Slow smooth breathing wave from wings toward Home Plate
      for (let k = 0; k < canopyBayMats.length; k++) {
        const entry = canopyBayMats[k];
        const distFromCenter = Math.abs(entry.bayIdx - 14);
        const wave = 0.5 + 0.5 * Math.sin(cycleT * 2.2 - distFromCenter * 0.48);
        const isWhite = Math.sin(cycleT * 1.1 - distFromCenter * 0.24) > 0.35;
        const col = isWhite ? brightWhite : (distFromCenter % 2 === 0 ? fubonBlue : fubonCyan);
        entry.mat.emissive.copy(col);
        entry.mat.emissiveIntensity = 0.16 + wave * 1.15;
        if (fixtureBarMesh && k < canopySpotAnchors.length) {
          tmpCol.copy(col).multiplyScalar(0.4 + wave * 0.6);
          fixtureBarMesh.setColorAt(k, tmpCol);
        }
      }
      const ribWave = 0.5 + 0.5 * Math.sin(cycleT * 2.2);
      ribScrollSpeed = 0.22;
      ribInt = 1.15 + ribWave * 0.45;
    } else if (cycleT < 11.0) {
      // Phase B: Fast crisp alternating two-color pulse (every bay alternates blue & white)
      const bTime = cycleT - 7.0;
      const beatVal = bTime * 4.5;
      const step = Math.floor(beatVal);
      const sharpOn = (beatVal % 1) < 0.65 ? 1.0 : 0.25;
      for (let k = 0; k < canopyBayMats.length; k++) {
        const entry = canopyBayMats[k];
        const isWhite = (entry.bayIdx + step) % 2 === 0;
        const col = isWhite ? brightWhite : fubonBlue;
        entry.mat.emissive.copy(col);
        entry.mat.emissiveIntensity = isWhite ? 0.35 + sharpOn * 1.35 : 0.25 + (1 - sharpOn * 0.5) * 0.95;
        if (fixtureBarMesh && k < canopySpotAnchors.length) {
          tmpCol.copy(col).multiplyScalar(0.45 + sharpOn * 0.55);
          fixtureBarMesh.setColorAt(k, tmpCol);
        }
      }
      ribScrollSpeed = 0.42;
      ribInt = 1.2 + sharpOn * 0.55;
    } else {
      // Phase C: Full-bright climax hold (1.2s) then smooth fade-down (0.8s) into Phase A
      const cTime = cycleT - 11.0;
      const fade = cTime < 1.2 ? 1.0 : Math.max(0, 1 - (cTime - 1.2) / 0.8);
      const smoothFade = fade * fade * (3 - 2 * fade);
      for (let k = 0; k < canopyBayMats.length; k++) {
        const entry = canopyBayMats[k];
        const col = entry.bayIdx % 2 === 0 ? brightWhite : fubonCyan;
        entry.mat.emissive.copy(col);
        entry.mat.emissiveIntensity = 0.18 + smoothFade * 1.65;
        if (fixtureBarMesh && k < canopySpotAnchors.length) {
          tmpCol.copy(col).multiplyScalar(0.35 + smoothFade * 0.65);
          fixtureBarMesh.setColorAt(k, tmpCol);
        }
      }
      ribScrollSpeed = 0.22 + smoothFade * 0.44;
      ribInt = 1.15 + smoothFade * 0.7;
    }

    if (fixtureBarMesh && fixtureBarMesh.instanceColor) {
      fixtureBarMesh.instanceColor.needsUpdate = true;
    }

    if (ledRibbonMat) {
      if (!ribbonApplied) {
        ribbonApplied = true;
        ledRibbonMat.map = ribbonTex;
        ledRibbonMat.emissiveMap = ribbonTex;
        ledRibbonMat.color.setHex(0xffffff);
        ledRibbonMat.emissive.setHex(0xffffff);
        ledRibbonMat.needsUpdate = true;
      }
      ribbonTex.offset.x = (ribbonTex.offset.x - dt * ribScrollSpeed) % 1;
      ledRibbonMat.emissiveIntensity = ribInt;
    }

    // Slow sweeping ground spotlight glow patches on the infield grass
    for (const fp of fieldPatches) {
      const { spec } = fp;
      fp.mesh.position.x = Math.sin(nowSec * spec.speedX + spec.phase) * spec.sx;
      fp.mesh.position.z = -84 + Math.cos(nowSec * spec.speedZ + spec.phase) * spec.sz;
      const glowPulse = 0.5 + 0.5 * Math.sin(nowSec * 3.2 + spec.phase);
      fp.mat.opacity = 0.14 + glowPulse * 0.22;
    }
  };

  return group;
}
