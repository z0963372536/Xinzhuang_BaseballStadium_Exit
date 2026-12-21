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

  const canopySpotAnchors = stadiumHooks.canopySpotAnchors || [];
  const ledRibbonMat = stadiumHooks.ledRibbonMat || null;
  const fubonBlue = new THREE.Color(0x2563eb);
  const fubonCyan = new THREE.Color(0x38bdf8);
  const brightWhite = new THREE.Color(0xffffff);
  let canopyPeakOpacity = 0.85;

  // Soft-edged directional spotlight wash texture (larger bright core, smooth radial fade)
  const washCanvas = document.createElement('canvas');
  washCanvas.width = 128;
  washCanvas.height = 128;
  const wCtx = washCanvas.getContext('2d');
  const wGrad = wCtx.createRadialGradient(64, 24, 12, 64, 58, 72);
  wGrad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  wGrad.addColorStop(0.38, 'rgba(255, 255, 255, 0.78)');
  wGrad.addColorStop(0.72, 'rgba(255, 255, 255, 0.28)');
  wGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  wCtx.fillStyle = wGrad;
  wCtx.fillRect(0, 0, 128, 128);
  const spotWashTex = new THREE.CanvasTexture(washCanvas);

  const canopyWashes = [];
  let fixtureBarMesh = null;
  if (canopySpotAnchors.length > 0) {
    const washGeo = new THREE.PlaneGeometry(1, 1);
    // Rotate so canvas top (v=1, hotspot) sits at -Z (outMid fixture edge) and fades toward +Z (frontMid)
    washGeo.rotateX(-Math.PI / 2);

    for (const anchor of canopySpotAnchors) {
      const wMat = new THREE.MeshBasicMaterial({
        map: spotWashTex,
        color: 0x1d4ed8,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const wash = new THREE.Mesh(washGeo, wMat);
      const midX = (anchor.outMid.x + anchor.frontMid.x) * 0.5;
      const midZ = (anchor.outMid.z + anchor.frontMid.z) * 0.5;
      const washLen = Math.hypot(
        anchor.frontMid.x - anchor.outMid.x,
        anchor.frontMid.z - anchor.outMid.z
      );
      wash.position.set(midX, anchor.archPeakY - 0.28, midZ);
      wash.scale.set(anchor.spanLen * 0.96, 1, washLen * 0.95);
      wash.lookAt(anchor.frontMid.x, anchor.archPeakY - 0.28, anchor.frontMid.z);
      group.add(wash);
      canopyWashes.push({ bayIdx: anchor.bayIdx, mat: wMat });
    }

    // Minimal LED fixture source bars right at the outer truss edge of each canopy bay (1 InstancedMesh)
    const barGeo = new THREE.BoxGeometry(0.62, 0.14, 0.14);
    const barMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    fixtureBarMesh = new THREE.InstancedMesh(barGeo, barMat, canopySpotAnchors.length);
    fixtureBarMesh.castShadow = false;
    fixtureBarMesh.receiveShadow = false;
    fixtureBarMesh.frustumCulled = false;
    for (let k = 0; k < canopySpotAnchors.length; k++) {
      const a = canopySpotAnchors[k];
      dummy.position.set(a.outMid.x, a.outMid.y, a.outMid.z);
      dummy.lookAt(a.frontMid.x, a.outMid.y, a.frontMid.z);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      fixtureBarMesh.setMatrixAt(k, dummy.matrix);
      fixtureBarMesh.setColorAt(k, fubonBlue);
    }
    fixtureBarMesh.instanceMatrix.needsUpdate = true;
    if (fixtureBarMesh.instanceColor) fixtureBarMesh.instanceColor.needsUpdate = true;
    group.add(fixtureBarMesh);
  }

  group.userData.getCanopyPeakOpacity = () => canopyPeakOpacity;
  group.userData.setCanopyPeakOpacity = (val) => {
    canopyPeakOpacity = Math.max(0.2, Math.min(1.0, Number(val) || 0.85));
  };

  group.userData.resetVisuals = () => {
    for (const w of canopyWashes) {
      w.mat.opacity = 0;
    }
    if (ledRibbonMat) {
      ledRibbonMat.color.setHex(0x0c111a);
      ledRibbonMat.emissive.setHex(0x000000);
      ledRibbonMat.emissiveIntensity = 0;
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

    // Symmetric canopy spotlight-wash wave from both wings (bay 1 & 27) inward toward Home Plate (bay 14)
    const tmpCol = new THREE.Color();
    for (let k = 0; k < canopyWashes.length; k++) {
      const w = canopyWashes[k];
      const distFromCenter = Math.abs(w.bayIdx - 14);
      const waveVal = Math.sin(nowSec * 4.2 + distFromCenter * 0.52);
      const pulse = 0.5 + 0.5 * waveVal;
      const isWhiteBeat = Math.sin(nowSec * 2.1 + distFromCenter * 0.25) > 0.45;
      const col = isWhiteBeat ? brightWhite : (distFromCenter % 2 === 0 ? fubonBlue : fubonCyan);
      w.mat.color.copy(col);
      w.mat.opacity = 0.12 + pulse * Math.max(0, canopyPeakOpacity - 0.12);
      if (fixtureBarMesh) {
        tmpCol.copy(col).multiplyScalar(0.45 + pulse * 0.55);
        fixtureBarMesh.setColorAt(k, tmpCol);
      }
    }
    if (fixtureBarMesh && fixtureBarMesh.instanceColor) {
      fixtureBarMesh.instanceColor.needsUpdate = true;
    }

    // 3F LED Ribbon Fascia subtle Fubon blue / white pulse
    if (ledRibbonMat) {
      const ribPulse = 0.5 + 0.5 * Math.sin(nowSec * 4.2);
      const ribWhite = Math.sin(nowSec * 2.1) > 0.35;
      ledRibbonMat.emissive.copy(ribWhite ? brightWhite : fubonBlue);
      ledRibbonMat.emissiveIntensity = 0.22 + ribPulse * 0.65;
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
