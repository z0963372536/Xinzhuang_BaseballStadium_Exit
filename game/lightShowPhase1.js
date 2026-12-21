import * as THREE from 'three';

/**
 * Phase 1 Light Show: builds two synced low-poly InstancedMeshes (head + torso/shoulders)
 * for ~750 fan silhouettes tightly packed across every infield seating row,
 * with muted dark-blue / slate-gray shading (no paper-cutout glow) and shadows disabled.
 */
export function createLightShowFans(seatAnchors = [], targetCount = 750) {
  const group = new THREE.Group();
  group.visible = false;

  const count = Math.min(targetCount, seatAnchors.length);
  if (count <= 0) return group;

  // Low-poly torso/shoulders (capsule scaled slightly wider in X for shoulders) + low-poly head sphere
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

  // Muted dark-blue and dim slate-gray-white palette (no harsh pure white/neon glow)
  const palette = [
    new THREE.Color(0x162d59),
    new THREE.Color(0x1e3f7a),
    new THREE.Color(0x284e8f),
    new THREE.Color(0x526075),
    new THREE.Color(0x7c8899),
  ];

  const dummy = new THREE.Object3D();
  const stride = seatAnchors.length / count;
  for (let i = 0; i < count; i++) {
    const anchor = seatAnchors[Math.min(seatAnchors.length - 1, Math.floor(i * stride))];
    const hScale = 0.92 + Math.random() * 0.2;
    const baseY = anchor.y + 0.04;

    dummy.position.set(anchor.x, baseY, anchor.z);
    dummy.rotation.set(0, anchor.rotY + (Math.random() - 0.5) * 0.18, 0);
    dummy.scale.set(1, hScale, 1);
    dummy.updateMatrix();
    torsoMesh.setMatrixAt(i, dummy.matrix);

    dummy.position.set(anchor.x, baseY + 0.78 * hScale, anchor.z);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    headMesh.setMatrixAt(i, dummy.matrix);

    const col = palette[Math.floor(Math.random() * palette.length)];
    torsoMesh.setColorAt(i, col);
    headMesh.setColorAt(i, col);
  }

  for (const m of [torsoMesh, headMesh]) {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }

  return group;
}
