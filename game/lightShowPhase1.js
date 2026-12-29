import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

/**
 * Phase 1 + Phase 2 Light Show:
 * - Two synced low-poly InstancedMeshes (head + torso/shoulders) for ~750 fans
 * - Lightweight Math.sin vertical bobbing + a single THREE.Points sea of flashing
 *   blue/white cheering glow points (no real-time PointLights added).
 */
export function createLightShowFans(seatAnchors = [], targetCount = 750, stadiumHooks = {}) {
  const group = new THREE.Group();
  group.visible = false;

  const upperAnchors = stadiumHooks.upperFanSeatAnchors || [];
  const lowerCount = Math.min(targetCount, seatAnchors.length);
  const upperCount = Math.min(420, upperAnchors.length);
  const selectedAnchors = [];
  if (lowerCount > 0) {
    const stride = seatAnchors.length / lowerCount;
    for (let i = 0; i < lowerCount; i++) {
      selectedAnchors.push(seatAnchors[Math.min(seatAnchors.length - 1, Math.floor(i * stride))]);
    }
  }
  if (upperCount > 0) {
    const uStride = upperAnchors.length / upperCount;
    for (let i = 0; i < upperCount; i++) {
      selectedAnchors.push(upperAnchors[Math.min(upperAnchors.length - 1, Math.floor(i * uStride))]);
    }
  }
  const count = selectedAnchors.length;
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
  for (let i = 0; i < count; i++) {
    const anchor = selectedAnchors[i];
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

  // Outfield light sea: pure Points (no body meshes for far-field performance)
  const outfieldAnchors = stadiumHooks.outfieldLightAnchors || [];
  const outCount = outfieldAnchors.length;
  const outPositions = new Float32Array(outCount * 3);
  const outColors = new Float32Array(outCount * 3);
  const outFans = [];
  for (let i = 0; i < outCount; i++) {
    const a = outfieldAnchors[i];
    const rotY = a.rotY + (Math.random() - 0.5) * 0.18;
    const rightX = Math.cos(rotY);
    const rightZ = -Math.sin(rotY);
    const shoulderY = a.y + 0.56;
    const speed = 2.6 + Math.random() * 0.9;
    const armLength = 0.44 + Math.random() * 0.18;
    const phase = Math.random() * Math.PI * 2;
    const lCol = lightPalette[Math.floor(Math.random() * lightPalette.length)];
    outPositions[i * 3] = a.x;
    outPositions[i * 3 + 1] = shoulderY + armLength;
    outPositions[i * 3 + 2] = a.z;
    outColors[i * 3] = lCol.r;
    outColors[i * 3 + 1] = lCol.g;
    outColors[i * 3 + 2] = lCol.b;
    outFans.push({
      shoulderX: a.x,
      shoulderY,
      shoulderZ: a.z,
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
  let outPosAttr = null;
  let outColAttr = null;
  if (outCount > 0) {
    const outGeo = new THREE.BufferGeometry();
    outPosAttr = new THREE.BufferAttribute(outPositions, 3);
    outColAttr = new THREE.BufferAttribute(outColors, 3);
    outGeo.setAttribute('position', outPosAttr);
    outGeo.setAttribute('color', outColAttr);
    const outMat = new THREE.PointsMaterial({
      size: 1.15,
      map: glowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const outfieldPoints = new THREE.Points(outGeo, outMat);
    outfieldPoints.frustumCulled = false;
    group.add(outfieldPoints);
  }

  // Ground spotlight glow patches (zero real-time lights, polygonOffset + depthWrite:false to prevent z-fighting)
  const softSpotSpecs = [
    { color: 0xf8fafc, w: 18, h: 14, baseX: -18, baseZ: -86, ampX: 8, ampZ: 6, speed: 0.48, phase: 0.0, converge: true },
    { color: 0xa5f3fc, w: 20, h: 16, baseX: 18, baseZ: -88, ampX: 8, ampZ: 6, speed: 0.44, phase: 1.1, converge: true },
    { color: 0xe0f2fe, w: 22, h: 18, baseX: -28, baseZ: -112, ampX: 10, ampZ: 8, speed: 0.36, phase: 2.2, converge: false },
    { color: 0xbae6fd, w: 22, h: 18, baseX: 28, baseZ: -114, ampX: 10, ampZ: 8, speed: 0.38, phase: 3.1, converge: false },
    { color: 0xf8fafc, w: 16, h: 14, baseX: 0, baseZ: -124, ampX: 12, ampZ: 6, speed: 0.42, phase: 4.0, converge: false },
    { color: 0xa5f3fc, w: 18, h: 15, baseX: -10, baseZ: -74, ampX: 6, ampZ: 5, speed: 0.52, phase: 4.9, converge: false },
    { color: 0xe0f2fe, w: 18, h: 15, baseX: 12, baseZ: -76, ampX: 6, ampZ: 5, speed: 0.5, phase: 5.6, converge: false },
    { color: 0xbae6fd, w: 20, h: 16, baseX: 0, baseZ: -100, ampX: 9, ampZ: 7, speed: 0.4, phase: 1.8, converge: false },
  ];
  const softSpotPatches = softSpotSpecs.map((spec) => {
    const pMat = new THREE.MeshBasicMaterial({
      map: glowTex,
      color: spec.color,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const patch = new THREE.Mesh(new THREE.PlaneGeometry(spec.w, spec.h), pMat);
    patch.rotation.x = -Math.PI / 2;
    patch.position.set(spec.baseX, -6.35, spec.baseZ);
    patch.castShadow = false;
    patch.receiveShadow = false;
    group.add(patch);
    return { mesh: patch, mat: pMat, spec };
  });

  // 5 elongated electric-blue / bright cyan-green sweeping streak patches
  const sweepSpecs = [
    { color: 0x2563eb, w: 9, h: 36, baseZ: -86, ampX: 32, ampZ: 10, rotY: 0.32, phase: 0.0 },
    { color: 0x6ee7b7, w: 8, h: 34, baseZ: -92, ampX: 30, ampZ: 12, rotY: -0.35, phase: 1.3 },
    { color: 0x38bdf8, w: 9, h: 38, baseZ: -104, ampX: 34, ampZ: 10, rotY: 0.26, phase: 2.6 },
    { color: 0xa7f3d0, w: 7, h: 30, baseZ: -78, ampX: 24, ampZ: 8, rotY: -0.28, phase: 3.9 },
    { color: 0x2563eb, w: 10, h: 36, baseZ: -116, ampX: 36, ampZ: 10, rotY: 0.4, phase: 5.1 },
  ];
  const sweepPatches = sweepSpecs.map((spec) => {
    const pMat = new THREE.MeshBasicMaterial({
      map: glowTex,
      color: spec.color,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const patch = new THREE.Mesh(new THREE.PlaneGeometry(spec.w, spec.h), pMat);
    patch.rotation.order = 'YXZ';
    patch.rotation.x = -Math.PI / 2;
    patch.rotation.y = spec.rotY;
    patch.position.set(0, -6.34, spec.baseZ);
    patch.castShadow = false;
    patch.receiveShadow = false;
    group.add(patch);
    return { mesh: patch, mat: pMat, spec };
  });

  // 空中掃射雷射／探照光束（低面數 openEnded ConeGeometry + 垂直漸層貼圖，零即時光源）
  const beamCanvas = document.createElement('canvas');
  beamCanvas.width = 16;
  beamCanvas.height = 128;
  const bCtx = beamCanvas.getContext('2d');
  const bGrad = bCtx.createLinearGradient(0, 0, 0, 128);
  bGrad.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  bGrad.addColorStop(0.18, 'rgba(255,255,255,0.65)');
  bGrad.addColorStop(0.55, 'rgba(255,255,255,0.22)');
  bGrad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  bCtx.fillStyle = bGrad;
  bCtx.fillRect(0, 0, 16, 128);
  const beamTex = new THREE.CanvasTexture(beamCanvas);
  beamTex.colorSpace = THREE.SRGBColorSpace;

  const canopyBeamGeo = new THREE.ConeGeometry(3.2, 72, 12, 1, true);
  canopyBeamGeo.translate(0, -36, 0);
  canopyBeamGeo.rotateX(-Math.PI / 2);

  const towerBeamGeo = new THREE.ConeGeometry(4.2, 115, 12, 1, true);
  towerBeamGeo.translate(0, -57.5, 0);
  towerBeamGeo.rotateX(-Math.PI / 2);

  const beamPalette = [0x00a8ff, 0x38e8ff, 0xd8f3ff, 0x1e90ff];
  const beamList = [];

  const canopyAnchors = stadiumHooks.canopySpotAnchors || [];
  const selectedBays = [4, 6, 8, 20, 22, 24];
  selectedBays.forEach((bayIdx, i) => {
    const anchor = canopyAnchors.find((a) => a.bayIdx === bayIdx);
    if (!anchor) return;
    const is3B = bayIdx <= 14;
    const mat = new THREE.MeshBasicMaterial({
      map: beamTex,
      color: beamPalette[i % beamPalette.length],
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(canopyBeamGeo, mat);
    mesh.position.set(anchor.frontMid.x, anchor.frontMid.y - 0.6, anchor.frontMid.z);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    group.add(mesh);
    beamList.push({
      mesh,
      mat,
      baseX: is3B ? -4 + (i % 3) * 6 : 4 - (i % 3) * 6,
      baseZ: -64 - (i % 3) * 14,
      ampX: 16,
      ampZ: 14,
      phase: i * 1.15,
      baseOpacity: 0.18,
      peakOpacity: 0.30,
    });
  });

  const towerOrigins = [
    { x: -38, y: 25.6, z: -166, baseX: -10, baseZ: -86, phase: 0.4, color: 0x00a8ff },
    { x: -36, y: 25.0, z: -166, baseX: 8, baseZ: -74, phase: 2.1, color: 0xd8f3ff },
    { x: 34, y: 25.6, z: -166, baseX: 10, baseZ: -86, phase: 3.7, color: 0x38e8ff },
    { x: 32, y: 25.0, z: -166, baseX: -8, baseZ: -74, phase: 5.2, color: 0x1e90ff },
  ];
  towerOrigins.forEach((t) => {
    const mat = new THREE.MeshBasicMaterial({
      map: beamTex,
      color: t.color,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(towerBeamGeo, mat);
    mesh.position.set(t.x, t.y, t.z);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    group.add(mesh);
    beamList.push({
      mesh,
      mat,
      baseX: t.baseX,
      baseZ: t.baseZ,
      ampX: 22,
      ampZ: 16,
      phase: t.phase,
      baseOpacity: 0.20,
      peakOpacity: 0.34,
    });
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

  // Outfield right scoreboard 512x256 dynamic CanvasTexture ("60 TSENG JYUN-YUE", throttled ~22 FPS)
  const rightSbMesh = stadiumHooks.rightScoreboardMesh || null;
  const origRightSbMat = rightSbMesh ? rightSbMesh.material : null;
  const sbCanvas = document.createElement('canvas');
  sbCanvas.width = 512;
  sbCanvas.height = 256;
  const sbCtx = sbCanvas.getContext('2d');
  const sbTex = new THREE.CanvasTexture(sbCanvas);
  sbTex.colorSpace = THREE.SRGBColorSpace;
  const sbAnimMat = new THREE.MeshBasicMaterial({
    map: sbTex,
    toneMapped: false,
    fog: false,
  });
  let lastSbDraw = -1;

  // Light Show BGM (./assets/lightsohw.mp3) single-play + ended/fallback auto-restore
  const onLightShowEnded = typeof stadiumHooks.onLightShowEnded === 'function' ? stadiumHooks.onLightShowEnded : null;
  const lightShowAudio = new Audio('./assets/lightsohw.mp3');
  lightShowAudio.loop = false;
  lightShowAudio.preload = 'auto';
  lightShowAudio.volume = 0;
  stadiumHooks.registerAudioForUnlock?.(lightShowAudio);
  const TARGET_BGM_VOLUME = 0.7;
  const DEFAULT_FALLBACK_MS = 72000;
  let audioWanted = false;
  let fadeOutTimer = null;
  let fallbackTimer = null;

  function clearFallbackTimer() {
    if (fallbackTimer !== null) {
      clearTimeout(fallbackTimer);
      fallbackTimer = null;
    }
  }

  function finishLightShow() {
    if (!audioWanted) return;
    stopLightShowAudio();
    if (onLightShowEnded) onLightShowEnded();
  }

  function scheduleFallbackTimer() {
    clearFallbackTimer();
    const durMs =
      Number.isFinite(lightShowAudio.duration) && lightShowAudio.duration > 1
        ? Math.ceil(lightShowAudio.duration * 1000) + 500
        : DEFAULT_FALLBACK_MS;
    fallbackTimer = setTimeout(finishLightShow, durMs);
  }

  lightShowAudio.addEventListener('ended', finishLightShow);
  lightShowAudio.addEventListener('loadedmetadata', () => {
    if (audioWanted) scheduleFallbackTimer();
  });

  function unlockAndPlayBgm() {
    if (!audioWanted) return;
    if (lightShowAudio.paused) {
      lightShowAudio.play().catch(() => {
        // Blocked by mobile/browser autoplay policy; fallback timer will still end & restore cleanly
      });
    }
  }

  window.addEventListener('pointerdown', unlockAndPlayBgm, { passive: true });
  window.addEventListener('touchstart', unlockAndPlayBgm, { passive: true });
  window.addEventListener('keydown', unlockAndPlayBgm, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      if (audioWanted && !lightShowAudio.paused) lightShowAudio.pause();
    } else if (document.visibilityState === 'visible') {
      unlockAndPlayBgm();
    }
  });
  window.addEventListener('focus', unlockAndPlayBgm);

  function startLightShowAudio() {
    if (fadeOutTimer !== null) {
      clearInterval(fadeOutTimer);
      fadeOutTimer = null;
    }
    if (!audioWanted) {
      audioWanted = true;
      lightShowAudio.volume = 0;
      lightShowAudio.currentTime = 0;
      scheduleFallbackTimer();
      unlockAndPlayBgm();
    }
  }

  function stopLightShowAudio() {
    audioWanted = false;
    clearFallbackTimer();
    if (fadeOutTimer !== null) {
      clearInterval(fadeOutTimer);
      fadeOutTimer = null;
    }
    if (lightShowAudio.paused || lightShowAudio.volume <= 0.02) {
      lightShowAudio.pause();
      lightShowAudio.currentTime = 0;
      lightShowAudio.volume = 0;
      return;
    }
    fadeOutTimer = setInterval(() => {
      if (audioWanted) {
        clearInterval(fadeOutTimer);
        fadeOutTimer = null;
        return;
      }
      const nextVol = lightShowAudio.volume - 0.1;
      if (nextVol <= 0.02) {
        clearInterval(fadeOutTimer);
        fadeOutTimer = null;
        lightShowAudio.pause();
        lightShowAudio.currentTime = 0;
        lightShowAudio.volume = 0;
      } else {
        lightShowAudio.volume = nextVol;
      }
    }, 35);
  }

  function drawRightScoreboard(nowSec, _cycleT) {
    const W = 512;
    const H = 256;
    const sbT = nowSec % 9.0;

    if (sbT < 2.5) {
      // Stage 1 (0.0..2.5s): Rich royal blue + top/bottom scrolling cyan-blue "TSENG JYUN-YUE" + giant sharp white "60" in front
      const bg = sbCtx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0.0, '#072268');
      bg.addColorStop(0.5, '#1249b8');
      bg.addColorStop(1.0, '#072268');
      sbCtx.fillStyle = bg;
      sbCtx.fillRect(0, 0, W, H);

      sbCtx.save();
      sbCtx.font = 'italic 800 32px "Noto Sans TC", Arial, sans-serif';
      sbCtx.textBaseline = 'middle';
      sbCtx.textAlign = 'left';
      sbCtx.fillStyle = '#38bdf8';
      const label = 'TSENG JYUN-YUE   •   TSENG JYUN-YUE   •   TSENG JYUN-YUE';
      const scrollTop = (sbT * 65) % 340;
      const scrollBot = (-sbT * 65) % 340;
      sbCtx.fillText(label, -340 + scrollTop, 48);
      sbCtx.fillText(label, -340 + (scrollBot < 0 ? scrollBot + 340 : scrollBot), 208);
      sbCtx.restore();

      sbCtx.save();
      sbCtx.textAlign = 'center';
      sbCtx.textBaseline = 'middle';
      sbCtx.font = 'italic 900 184px "Noto Sans TC", Arial, sans-serif';
      sbCtx.lineWidth = 10;
      sbCtx.strokeStyle = '#030d26';
      sbCtx.strokeText('60', W * 0.5, H * 0.53);
      sbCtx.fillStyle = '#ffffff';
      sbCtx.fillText('60', W * 0.5, H * 0.53);
      sbCtx.restore();
    } else if (sbT < 4.5) {
      // Stage 2 (2.5..4.5s): Electric blue gradient + "CLOSER" slamming from scale 2.8 -> 1.0
      const t2 = sbT - 2.5;
      const bg = sbCtx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0.0, '#0a2c82');
      bg.addColorStop(0.5, '#1565e0');
      bg.addColorStop(1.0, '#0ea5e9');
      sbCtx.fillStyle = bg;
      sbCtx.fillRect(0, 0, W, H);

      // Minimal diagonal electric-cyan streaks + outlined echo
      sbCtx.save();
      sbCtx.strokeStyle = 'rgba(125, 211, 252, 0.25)';
      sbCtx.lineWidth = 3;
      for (let s = 0; s < 4; s++) {
        const sx = ((t2 * 420 + s * 150) % (W + 180)) - 90;
        sbCtx.beginPath();
        sbCtx.moveTo(sx, 0);
        sbCtx.lineTo(sx - 80, H);
        sbCtx.stroke();
      }
      sbCtx.textAlign = 'center';
      sbCtx.textBaseline = 'middle';
      sbCtx.font = 'italic 900 104px "Noto Sans TC", Arial, sans-serif';
      sbCtx.lineWidth = 2;
      sbCtx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
      sbCtx.strokeText('CLOSER', W * 0.5, H * 0.52);
      sbCtx.restore();

      const p = Math.min(1, t2 / 0.45);
      const easeOut = 1 - Math.pow(1 - p, 3);
      const scale = 2.8 - 1.8 * easeOut;
      const impact = p >= 1.0 && t2 < 0.65 ? (1 - (t2 - 0.45) / 0.2) : 0;

      if (impact > 0) {
        sbCtx.fillStyle = `rgba(224, 242, 254, ${impact * 0.35})`;
        sbCtx.fillRect(0, 0, W, H);
      }

      sbCtx.save();
      sbCtx.translate(W * 0.5, H * 0.52);
      sbCtx.scale(scale, scale);
      sbCtx.textAlign = 'center';
      sbCtx.textBaseline = 'middle';
      sbCtx.font = 'italic 900 104px "Noto Sans TC", Arial, sans-serif';
      sbCtx.shadowColor = 'rgba(56, 189, 248, 0.9)';
      sbCtx.shadowBlur = 12;
      sbCtx.lineWidth = 6;
      sbCtx.strokeStyle = '#041234';
      sbCtx.strokeText('CLOSER', 0, 0);
      sbCtx.fillStyle = '#ffffff';
      sbCtx.fillText('CLOSER', 0, 0);
      sbCtx.restore();
    } else if (sbT < 6.5) {
      // Stage 3 (4.5..6.5s): "60" with 3 multi-layered flashing concentric blue frames
      const t3 = sbT - 4.5;
      sbCtx.fillStyle = '#030d26';
      sbCtx.fillRect(0, 0, W, H);

      const step = Math.floor(t3 * 9.0);
      const frames = [
        { inset: 14, colA: '#0b327d', colB: '#1d4ed8', lw: 10 },
        { inset: 34, colA: '#1d4ed8', colB: '#0ea5e9', lw: 8 },
        { inset: 54, colA: '#0ea5e9', colB: '#bae6fd', lw: 6 },
      ];
      frames.forEach((fr, idx) => {
        const active = (step + idx) % 2 === 0;
        const pulse = active ? 1.0 : 0.42;
        sbCtx.save();
        sbCtx.globalAlpha = pulse;
        sbCtx.strokeStyle = active ? fr.colB : fr.colA;
        sbCtx.lineWidth = fr.lw;
        sbCtx.strokeRect(fr.inset, fr.inset * 0.6, W - fr.inset * 2, H - fr.inset * 1.2);
        if (idx === 2 && active) {
          sbCtx.fillStyle = 'rgba(14, 165, 233, 0.22)';
          sbCtx.fillRect(fr.inset, fr.inset * 0.6, W - fr.inset * 2, H - fr.inset * 1.2);
        }
        sbCtx.restore();
      });

      sbCtx.save();
      sbCtx.textAlign = 'center';
      sbCtx.textBaseline = 'middle';
      sbCtx.font = 'italic 900 168px "Noto Sans TC", Arial, sans-serif';
      sbCtx.shadowColor = 'rgba(56, 189, 248, 0.9)';
      sbCtx.shadowBlur = 14;
      sbCtx.lineWidth = 8;
      sbCtx.strokeStyle = '#030d26';
      sbCtx.strokeText('60', W * 0.5, H * 0.53);
      sbCtx.fillStyle = '#ffffff';
      sbCtx.fillText('60', W * 0.5, H * 0.53);
      sbCtx.restore();
    } else {
      // Stage 4 (6.5..9.0s): "FIGHT FOR ALL" with 3 concentric outward strokeText() ripples
      const t4 = sbT - 6.5;
      const bg = sbCtx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0.0, '#08256e');
      bg.addColorStop(0.5, '#1357c9');
      bg.addColorStop(1.0, '#0ea5e9');
      sbCtx.fillStyle = bg;
      sbCtx.fillRect(0, 0, W, H);

      // 3 concentric expanding strokeText() ripples (scale 1.0 -> 1.45, alpha 0.8 -> 0)
      const rippleColors = ['#38bdf8', '#7dd3fc', '#0ea5e9'];
      for (let r = 0; r < 3; r++) {
        const rp = (t4 * 0.9 + r / 3) % 1.0;
        const rScale = 1.0 + rp * 0.45;
        const rAlpha = (1.0 - rp) * 0.8;
        sbCtx.save();
        sbCtx.globalAlpha = rAlpha;
        sbCtx.translate(W * 0.5, H * 0.5);
        sbCtx.scale(rScale, rScale);
        sbCtx.textAlign = 'center';
        sbCtx.textBaseline = 'middle';
        sbCtx.font = 'italic 900 58px "Noto Sans TC", Arial, sans-serif';
        sbCtx.strokeStyle = rippleColors[r];
        sbCtx.lineWidth = 3;
        sbCtx.strokeText('FIGHT FOR ALL', 0, 0);
        sbCtx.restore();
      }

      // Crisp unscaled solid pure-white foreground "FIGHT FOR ALL"
      sbCtx.save();
      sbCtx.translate(W * 0.5, H * 0.5);
      sbCtx.textAlign = 'center';
      sbCtx.textBaseline = 'middle';
      sbCtx.font = 'italic 900 58px "Noto Sans TC", Arial, sans-serif';
      sbCtx.shadowColor = 'rgba(56, 189, 248, 0.95)';
      sbCtx.shadowBlur = 12;
      sbCtx.lineWidth = 5;
      sbCtx.strokeStyle = '#061a4a';
      sbCtx.strokeText('FIGHT FOR ALL', 0, 0);
      sbCtx.fillStyle = '#ffffff';
      sbCtx.fillText('FIGHT FOR ALL', 0, 0);
      sbCtx.restore();

      // Smooth white flash / fade at end (2.15..2.5s) before looping back to Stage 1
      if (t4 > 2.15) {
        const endFade = (t4 - 2.15) / 0.35;
        sbCtx.fillStyle = `rgba(224, 242, 254, ${Math.min(0.85, endFade * 0.85)})`;
        sbCtx.fillRect(0, 0, W, H);
      }
    }

    sbTex.needsUpdate = true;
  }

  // Outfield left scoreboard: 60-TSENGJYUN-YUE_lightShow.png + lightweight sweep overlay plane
  const leftSbMesh = stadiumHooks.leftScoreboardMesh || null;
  const origLeftSbMat = leftSbMesh ? leftSbMesh.material : null;
  const leftSbPhotoTex = new THREE.TextureLoader().load('./assets/60-TSENGJYUN-YUE_lightShow.png');
  leftSbPhotoTex.colorSpace = THREE.SRGBColorSpace;
  leftSbPhotoTex.wrapS = THREE.RepeatWrapping;
  leftSbPhotoTex.wrapT = THREE.ClampToEdgeWrapping;
  const leftSbPhotoMat = new THREE.MeshBasicMaterial({
    map: leftSbPhotoTex,
    color: 0xffffff,
    toneMapped: false,
    fog: false,
  });

  const swCanvas = document.createElement('canvas');
  swCanvas.width = 128;
  swCanvas.height = 64;
  const swCtx = swCanvas.getContext('2d');
  const swGrad = swCtx.createLinearGradient(0, 0, 128, 32);
  swGrad.addColorStop(0.0, 'rgba(186, 230, 253, 0.0)');
  swGrad.addColorStop(0.38, 'rgba(186, 230, 253, 0.0)');
  swGrad.addColorStop(0.5, 'rgba(224, 242, 254, 0.85)');
  swGrad.addColorStop(0.62, 'rgba(56, 189, 248, 0.0)');
  swGrad.addColorStop(1.0, 'rgba(56, 189, 248, 0.0)');
  swCtx.fillStyle = swGrad;
  swCtx.fillRect(0, 0, 128, 64);
  const leftSweepTex = new THREE.CanvasTexture(swCanvas);
  leftSweepTex.colorSpace = THREE.SRGBColorSpace;
  leftSweepTex.wrapS = THREE.RepeatWrapping;
  leftSweepTex.wrapT = THREE.ClampToEdgeWrapping;

  const leftSweepMat = new THREE.MeshBasicMaterial({
    map: leftSweepTex,
    transparent: true,
    opacity: 0.36,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
    fog: false,
  });
  let leftSweepMesh = null;
  if (leftSbMesh) {
    leftSweepMesh = new THREE.Mesh(leftSbMesh.geometry, leftSweepMat);
    leftSweepMesh.position.set(
      leftSbMesh.position.x,
      leftSbMesh.position.y,
      leftSbMesh.position.z + 0.06
    );
    leftSweepMesh.castShadow = false;
    leftSweepMesh.receiveShadow = false;
    group.add(leftSweepMesh);
  }

  // 52.0s..66.0s Mound Finale: Spotlight + Rosin Bag Toss + Windup + 66.0s High-Speed Fastball at Player
  const moundGroup = new THREE.Group();
  moundGroup.visible = false;
  group.add(moundGroup);

  const moundLight = new THREE.PointLight(0xdbeafe, 0, 22, 1.5);
  moundLight.castShadow = false;
  moundLight.position.set(0, 1.2, -80.4);
  moundGroup.add(moundLight);

  const mpCanvas = document.createElement('canvas');
  mpCanvas.width = 64;
  mpCanvas.height = 64;
  const mpCtx = mpCanvas.getContext('2d');
  const mpGrad = mpCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  mpGrad.addColorStop(0.0, 'rgba(224, 242, 254, 0.85)');
  mpGrad.addColorStop(0.45, 'rgba(125, 211, 252, 0.35)');
  mpGrad.addColorStop(1.0, 'rgba(125, 211, 252, 0.0)');
  mpCtx.fillStyle = mpGrad;
  mpCtx.fillRect(0, 0, 64, 64);
  const moundPoolMat = new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(mpCanvas),
    transparent: true,
    opacity: 0.75,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const moundPoolMesh = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 9.5), moundPoolMat);
  moundPoolMesh.rotation.x = -Math.PI / 2;
  moundPoolMesh.position.set(0, -6.34, -80.4);
  moundPoolMesh.castShadow = false;
  moundPoolMesh.receiveShadow = false;
  moundGroup.add(moundPoolMesh);

  let moundPitcherPivot = new THREE.Group();
  moundPitcherPivot.position.set(0, -6.4, -80.4);
  moundPitcherPivot.visible = false;
  moundGroup.add(moundPitcherPivot);
  let moundPitcherInner = null;

  const gltfLoader = new GLTFLoader();
  gltfLoader.setMeshoptDecoder(MeshoptDecoder);
  gltfLoader.load(
    `${import.meta.env.BASE_URL}assets/models/baseball_man_ccby_3DKK.glb`,
    (gltf) => {
      const root = gltf.scene;
      root.updateMatrixWorld(true);
      const box = new THREE.Box3();
      root.traverse((o) => {
        if (o.isMesh) {
          o.frustumCulled = false;
          o.castShadow = false;
          o.receiveShadow = false;
          box.expandByObject(o);
        }
      });
      if (box.isEmpty()) box.setFromObject(root);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const scale = size.y > 0.001 ? 1.88 / size.y : 1;
      root.scale.multiplyScalar(scale);
      root.rotation.y = Math.PI;
      root.position.set(center.x * scale, -box.min.y * scale, center.z * scale);
      moundPitcherInner = root;
      moundPitcherPivot.add(root);
    },
    undefined,
    () => {}
  );

  // Rosin bag + soft white powder puff
  const rosinBag = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.08, 0.18),
    new THREE.MeshBasicMaterial({ color: 0xf8fafc })
  );
  rosinBag.castShadow = false;
  rosinBag.visible = false;
  moundGroup.add(rosinBag);

  const rosinCount = 14;
  const rosinPos = new Float32Array(rosinCount * 3);
  const rosinSeeds = Array.from({ length: rosinCount }, () => ({
    vx: (Math.random() - 0.5) * 0.7,
    vy: 0.4 + Math.random() * 0.8,
    vz: (Math.random() - 0.5) * 0.7,
  }));
  const rosinGeo = new THREE.BufferGeometry();
  const rosinAttr = new THREE.BufferAttribute(rosinPos, 3);
  rosinGeo.setAttribute('position', rosinAttr);
  const rosinMat = new THREE.PointsMaterial({
    size: 0.28,
    map: glowTex,
    color: 0xf8fafc,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const rosinPoints = new THREE.Points(rosinGeo, rosinMat);
  rosinPoints.frustumCulled = false;
  rosinPoints.visible = false;
  moundGroup.add(rosinPoints);

  // Fastball + speed trail (reuses net_gone_baseballs baseball_ccby_hammaadakhtar proto)
  const fastballGroup = new THREE.Group();
  fastballGroup.visible = false;
  group.add(fastballGroup);
  let fastballMesh = null;

  const trailGeo = new THREE.ConeGeometry(0.14, 2.6, 8, 1, true);
  trailGeo.translate(0, -1.3, 0);
  trailGeo.rotateX(Math.PI / 2);
  const fastballTrail = new THREE.Mesh(
    trailGeo,
    new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  fastballTrail.castShadow = false;
  fastballGroup.add(fastballTrail);

  group.userData.setBaseballProto = (protoBall) => {
    if (fastballMesh || !protoBall) return;
    fastballMesh = protoBall.clone();
    fastballMesh.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = false;
        o.receiveShadow = false;
      }
    });
    fastballGroup.add(fastballMesh);
  };

  let activeElapsed = 0;
  let pitchFired = false;
  let moundSubFired = false;
  let ballActive = false;
  let ballT = 0;
  const pitchStart = new THREE.Vector3(0.32, -4.65, -79.2);
  const pitchTarget = new THREE.Vector3(0, 1.55, -16);

  group.userData.resetVisuals = () => {
    ribbonApplied = false;
    prevNowSec = null;
    lastSbDraw = -1;
    activeElapsed = 0;
    pitchFired = false;
    moundSubFired = false;
    ballActive = false;
    ballT = 0;
    moundGroup.visible = false;
    moundPitcherPivot.visible = false;
    moundLight.intensity = 0;
    rosinBag.visible = false;
    rosinPoints.visible = false;
    fastballGroup.visible = false;
    moundPitcherPivot.position.set(0, -6.4, -80.4);
    moundPitcherPivot.rotation.set(0, 0, 0);
    moundPitcherPivot.scale.set(1, 1, 1);
    ribbonTex.offset.x = 0;
    leftSbPhotoTex.offset.x = 0;
    leftSbPhotoMat.color.setHex(0xffffff);
    if (rightSbMesh && origRightSbMat) {
      rightSbMesh.material = origRightSbMat;
    }
    if (leftSbMesh && origLeftSbMat) {
      leftSbMesh.material = origLeftSbMat;
    }
    stopLightShowAudio();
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
  const tmpCol = new THREE.Color();
  const isMobileLightShow =
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    window.matchMedia?.('(pointer: coarse)').matches;
  const sbDrawInterval = isMobileLightShow ? 0.06 : 0.045;
  group.userData.updateFans = (nowSec, playerPos = null) => {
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

    if (outCount > 0) {
      for (let i = 0; i < outCount; i++) {
        const f = outFans[i];
        const theta = Math.sin(nowSec * f.speed + f.phase) * maxAngle;
        const arcX = Math.sin(theta) * f.armLength;
        const arcY = Math.cos(theta) * f.armLength;
        outPositions[i * 3] = f.shoulderX + f.rightX * arcX;
        outPositions[i * 3 + 1] = f.shoulderY + arcY;
        outPositions[i * 3 + 2] = f.shoulderZ + f.rightZ * arcX;

        const twinkle = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(nowSec * 5.8 + f.phase * 2.3));
        outColors[i * 3] = f.r * twinkle;
        outColors[i * 3 + 1] = f.g * twinkle;
        outColors[i * 3 + 2] = f.b * twinkle;
      }
      outPosAttr.needsUpdate = true;
      outColAttr.needsUpdate = true;
    }

    // 3-stage light show cycle (13s total):
    // A (0-7s): slow breathing wave; B (7-11s): fast alternating chase; C (11-13s): full-bright climax -> smooth fade
    const dt = prevNowSec === null ? 0.016 : Math.min(0.05, Math.max(0, nowSec - prevNowSec));
    prevNowSec = nowSec;
    const cycleT = nowSec % 13.0;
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

    // Synced ground spotlight & sweep patches across grass and dirt (Stage A: slow drift, B: fast sweep, C: climax converge)
    const isPhaseB = cycleT >= 7.0 && cycleT < 11.0;
    const isPhaseC = cycleT >= 11.0;
    const cFade = isPhaseC
      ? (cycleT - 11.0 < 1.2 ? 1.0 : Math.max(0, 1 - (cycleT - 12.2) / 0.8))
      : 0;
    const convergeT = cFade * cFade * (3 - 2 * cFade);

    for (const sp of softSpotPatches) {
      const { spec } = sp;
      const driftX = spec.baseX + Math.sin(nowSec * spec.speed + spec.phase) * spec.ampX;
      const driftZ = spec.baseZ + Math.cos(nowSec * spec.speed * 0.85 + spec.phase) * spec.ampZ;
      if (spec.converge && convergeT > 0) {
        // Converge smoothly toward pitcher's mound (0, -80.4) during Stage C climax
        sp.mesh.position.x = THREE.MathUtils.lerp(driftX, 0, convergeT * 0.85);
        sp.mesh.position.z = THREE.MathUtils.lerp(driftZ, -80.4, convergeT * 0.85);
      } else {
        sp.mesh.position.x = driftX;
        sp.mesh.position.z = driftZ;
      }
      const breath = 0.5 + 0.5 * Math.sin(nowSec * (isPhaseB ? 5.2 : 1.8) + spec.phase);
      sp.mat.opacity = isPhaseC
        ? 0.24 + convergeT * 0.36
        : isPhaseB
          ? 0.14 + breath * 0.26
          : 0.16 + breath * 0.18;
    }

    const sweepRate = isPhaseB ? 1.85 : isPhaseC ? 1.4 : 0.65;
    for (const sw of sweepPatches) {
      const { spec } = sw;
      sw.mesh.position.x = Math.sin(nowSec * sweepRate + spec.phase) * spec.ampX;
      sw.mesh.position.z = spec.baseZ + Math.cos(nowSec * sweepRate * 0.7 + spec.phase) * spec.ampZ;
      const pulseRate = isPhaseB ? 7.5 : 2.6;
      const swPulse = 0.5 + 0.5 * Math.sin(nowSec * pulseRate + spec.phase * 1.4);
      sw.mat.opacity = isPhaseC
        ? 0.26 + convergeT * 0.34
        : isPhaseB
          ? 0.18 + swPulse * 0.34
          : 0.10 + swPulse * 0.16;
    }

    const beamRate = isPhaseB ? 1.75 : isPhaseC ? 1.2 : 0.52;
    for (const b of beamList) {
      const sweepX = b.baseX + Math.sin(nowSec * beamRate + b.phase) * b.ampX;
      const sweepZ = b.baseZ + Math.cos(nowSec * beamRate * 0.75 + b.phase) * b.ampZ;
      const targetX = isPhaseC ? sweepX * (1 - convergeT * 0.78) : sweepX;
      const targetZ = isPhaseC ? sweepZ + (-80.4 - sweepZ) * (convergeT * 0.78) : sweepZ;
      b.mesh.lookAt(targetX, -6.4, targetZ);

      const bPulse = 0.5 + 0.5 * Math.sin(nowSec * (isPhaseB ? 6.5 : 2.2) + b.phase);
      b.mat.opacity = isPhaseC
        ? Math.min(0.35, b.peakOpacity + convergeT * 0.04)
        : isPhaseB
          ? b.baseOpacity + bPulse * (b.peakOpacity - b.baseOpacity)
          : 0.15 + bPulse * (b.baseOpacity - 0.11);
    }

    // BGM start + smooth fade-in to TARGET_BGM_VOLUME
    if (!audioWanted) startLightShowAudio();
    if (audioWanted && !lightShowAudio.paused && lightShowAudio.volume < TARGET_BGM_VOLUME) {
      lightShowAudio.volume = Math.min(TARGET_BGM_VOLUME, lightShowAudio.volume + dt * 0.7);
    }

    // 52.0s..66.0s+ Mound Finale synced to audio currentTime (with elapsed fallback)
    activeElapsed += dt;
    const songT =
      !lightShowAudio.paused && lightShowAudio.currentTime > 0
        ? lightShowAudio.currentTime
        : activeElapsed;

    if (songT >= 52.0) {
      if (!moundSubFired) {
        moundSubFired = true;
        stadiumHooks.onSubBassHit?.();
      }
      moundGroup.visible = true;
      moundPitcherPivot.visible = true;
      const pX = playerPos ? playerPos.x : 0;
      const pZ = playerPos ? playerPos.z : -16;
      const baseYaw = Math.atan2(pX - 0, pZ - -80.4);

      // Default spotlight & pool on mound; tighten & intensify during 63.5..66.0s
      let focusT = 0;
      if (songT >= 63.5 && songT < 66.0) {
        focusT = (songT - 63.5) / 2.5;
      } else if (songT >= 66.0) {
        focusT = 1.0;
      }
      moundLight.intensity = 24 + focusT * 20;
      moundPoolMesh.scale.setScalar(1.0 - focusT * 0.35);
      moundPoolMat.opacity = 0.65 + focusT * 0.25;

      // 52.4s..55.5s: Rosin bag gentle toss & powder puff
      if (songT >= 52.4 && songT < 55.5) {
        const rt = (songT - 52.4) / 2.2;
        if (rt <= 1.0) {
          rosinBag.visible = true;
          rosinBag.position.set(0.28, -5.2 + Math.sin(rt * Math.PI) * 0.95, -80.0);
          rosinBag.rotation.x += dt * 7;
          rosinBag.rotation.z += dt * 5;
        } else {
          rosinBag.visible = false;
        }
        const puffT = Math.max(0, (songT - 52.8) / 2.5);
        rosinPoints.visible = puffT > 0 && puffT < 1;
        rosinMat.opacity = (1 - puffT) * 0.72;
        for (let i = 0; i < rosinCount; i++) {
          const s = rosinSeeds[i];
          rosinPos[i * 3] = 0.28 + s.vx * puffT;
          rosinPos[i * 3 + 1] = -5.1 + s.vy * puffT - puffT * puffT * 0.6;
          rosinPos[i * 3 + 2] = -80.0 + s.vz * puffT;
        }
        rosinAttr.needsUpdate = true;
      } else {
        rosinBag.visible = false;
        rosinPoints.visible = false;
      }

      // 52.0s..63.5s: High-leg-kick stance with gentle breathing bob; 63.5s..66.0s: Lean back -> fast lunge forward
      if (songT < 63.5) {
        const breath = Math.sin(songT * 2.4) * 0.025;
        moundPitcherPivot.position.set(0, -6.4 + breath, -80.4);
        moundPitcherPivot.rotation.set(0, baseYaw, 0);
        moundPitcherPivot.scale.set(1, 1, 1);
      } else if (songT < 65.2) {
        // 63.5..65.2s: Lean back & crouch slightly to coil
        const tBack = (songT - 63.5) / 1.7;
        const ease = Math.sin(tBack * Math.PI * 0.5);
        moundPitcherPivot.position.set(0, -6.4 - 0.1 * ease, -80.4 - 0.18 * ease);
        moundPitcherPivot.rotation.set(-0.22 * ease, baseYaw + 0.28 * ease, 0);
        moundPitcherPivot.scale.set(1, 1 - 0.06 * ease, 1);
      } else if (songT < 66.0) {
        // 65.2..66.0s: Explosive forward lunge & pitch release
        const tFwd = (songT - 65.2) / 0.8;
        const snap = tFwd * tFwd;
        moundPitcherPivot.position.set(0, -6.5 + 0.08 * snap, -80.58 + 0.95 * snap);
        moundPitcherPivot.rotation.set(-0.22 + 0.56 * snap, baseYaw + 0.28 - 0.65 * snap, 0.08 * snap);
        moundPitcherPivot.scale.set(1, 0.94 + 0.06 * snap, 1);
      } else {
        // Follow-through pose
        moundPitcherPivot.position.set(0, -6.42, -79.63);
        moundPitcherPivot.rotation.set(0.34, baseYaw - 0.37, 0.08);
        moundPitcherPivot.scale.set(1, 1, 1);
      }

      // 66.0s: Fire single normal-sized fastball straight at player camera
      if (songT >= 66.0 && !pitchFired) {
        pitchFired = true;
        stadiumHooks.onSubBassHit?.();
        ballActive = true;
        ballT = 0;
        pitchStart.set(0.38, -4.65, -79.4);
        pitchTarget.set(pX, 1.55, pZ);
        fastballGroup.visible = true;
      }

      if (ballActive) {
        ballT = Math.min(1.0, ballT + dt / 0.32);
        fastballGroup.position.lerpVectors(pitchStart, pitchTarget, ballT);
        fastballGroup.lookAt(pitchTarget);
        if (fastballMesh) {
          fastballMesh.rotation.x += dt * 28;
        }
        if (ballT >= 1.0) {
          ballActive = false;
          fastballGroup.visible = false;
          stadiumHooks.onFastballImpact?.();
        }
      }
    }

    // Throttled (~22 FPS) right outfield scoreboard CanvasTexture update
    if (rightSbMesh) {
      if (rightSbMesh.material !== sbAnimMat) {
        rightSbMesh.material = sbAnimMat;
        rightSbMesh.castShadow = false;
        rightSbMesh.receiveShadow = false;
      }
      if (lastSbDraw < 0 || nowSec - lastSbDraw >= sbDrawInterval) {
        lastSbDraw = nowSec;
        drawRightScoreboard(nowSec, cycleT);
      }
    }

    // Left outfield scoreboard: bright photo + sweep overlay + Phase B/C pulse & brief glitch
    if (leftSbMesh) {
      if (leftSbMesh.material !== leftSbPhotoMat) {
        leftSbMesh.material = leftSbPhotoMat;
        leftSbMesh.castShadow = false;
        leftSbMesh.receiveShadow = false;
      }
      // Diagonal sweep every ~2.5s across screen
      const sweepPhase = (nowSec % 2.6) / 2.6;
      leftSweepTex.offset.x = 0.65 - sweepPhase * 1.3;
      leftSweepMat.opacity = isPhaseC ? 0.52 : isPhaseB ? 0.42 : 0.30;

      if (isPhaseB || isPhaseC) {
        const lPulse = 0.5 + 0.5 * Math.sin(nowSec * (isPhaseB ? 11.0 : 14.0));
        const boost = isPhaseC ? 1.08 + 0.14 * lPulse : 0.96 + 0.16 * lPulse;
        leftSbPhotoMat.color.setRGB(boost, boost, boost);
        // Brief horizontal glitch jitter occasionally
        const glitchTick = Math.sin(nowSec * 37.0) * Math.sin(nowSec * 19.0);
        leftSbPhotoTex.offset.x = glitchTick > 0.86 ? (Math.sin(nowSec * 97.0) * 0.028) : 0;
      } else {
        leftSbPhotoMat.color.setHex(0xffffff);
        leftSbPhotoTex.offset.x = 0;
      }
    }
  };

  return group;
}
