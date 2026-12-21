import * as THREE from 'three';

/**
 * Phase 1 Light Show: builds a single low-poly InstancedMesh of ~200 fan silhouettes
 * distributed across the infield stands with random blue/white colors and shadows disabled.
 */
export function createLightShowFans(seatAnchors = [], targetCount = 200) {
  const count = Math.min(targetCount, seatAnchors.length);
  if (count <= 0) {
    const empty = new THREE.Group();
    empty.visible = false;
    return empty;
  }

  // Minimal low-poly silhouette (5-sided tapered torso+head capsule-like cylinder: ~20 tris/fan)
  const geo = new THREE.CylinderGeometry(0.14, 0.22, 1.05, 5, 1, false);
  geo.translate(0, 0.525, 0);

  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.frustumCulled = false;
  mesh.visible = false;

  const palette = [
    new THREE.Color(0x2563eb),
    new THREE.Color(0x38bdf8),
    new THREE.Color(0xf8fafc),
    new THREE.Color(0x93c5fd),
  ];

  const dummy = new THREE.Object3D();
  const stride = seatAnchors.length / count;
  for (let i = 0; i < count; i++) {
    const anchor = seatAnchors[Math.min(seatAnchors.length - 1, Math.floor(i * stride))];
    dummy.position.set(anchor.x, anchor.y + 0.05, anchor.z);
    dummy.rotation.set(0, anchor.rotY, 0);
    const hScale = 0.92 + Math.random() * 0.22;
    dummy.scale.set(1, hScale, 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, palette[Math.floor(Math.random() * palette.length)]);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

  return mesh;
}
