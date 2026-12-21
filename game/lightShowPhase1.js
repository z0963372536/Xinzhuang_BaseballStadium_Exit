import * as THREE from 'three';

/**
 * Phase 1 + Phase 2 Light Show:
 * - Two synced low-poly InstancedMeshes (head + torso/shoulders) for ~750 fans
 * - Lightweight Math.sin vertical bobbing + a single THREE.Points sea of flashing
 *   blue/white cheering glow points (no real-time PointLights added).
 */
export function createLightShowFans(seatAnchors = [], targetCount = 750) {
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

    // Place cheering light point slightly in front of the fan's raised hand
    const lx = anchor.x + Math.sin(rotY) * 0.24 + Math.cos(rotY) * 0.14;
    const lz = anchor.z + Math.cos(rotY) * 0.24 - Math.sin(rotY) * 0.14;
    const lBaseY = baseY + 0.68 * hScale;
    ptPositions[i * 3] = lx;
    ptPositions[i * 3 + 1] = lBaseY;
    ptPositions[i * 3 + 2] = lz;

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
      lBaseY,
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

  group.userData.updateFans = (nowSec) => {
    for (let i = 0; i < count; i++) {
      const f = fans[i];
      const bob = Math.sin(nowSec * 4.2 + f.phase) * 0.075;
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

      // Hand cheering point bobs slightly higher & twinkles in intensity
      ptPositions[i * 3 + 1] = f.lBaseY + bob * 1.4;
      const twinkle = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(nowSec * 6.5 + f.phase * 2.3));
      ptColors[i * 3] = f.r * twinkle;
      ptColors[i * 3 + 1] = f.g * twinkle;
      ptColors[i * 3 + 2] = f.b * twinkle;
    }
    torsoMesh.instanceMatrix.needsUpdate = true;
    headMesh.instanceMatrix.needsUpdate = true;
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
  };

  return group;
}
