import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { PILLAR_PAIRS, STADIUM_LAYOUT } from './layout.js';
import { createOverheadSignTexture } from '../posters.js';

/**
 * Builds the 6 symmetric 3F staircases right alongside the outer pillar line:
 * - Right 7-8 (bay 21): climbs from 右8 -> 右7 (dir = -1), so looking from 右8 toward home plate shows front steps
 * - Right 10-11 (bay 24): climbs from 右10 -> 右11 (dir = +1), facing outward
 * - Right 13-14 (bay 27): climbs from 右13 -> 右14 (dir = +1), facing outward
 * - Symmetric on Left side (bays 7, 4, 1)
 */
export function buildStairs(scene, materials) {
  const group = new THREE.Group();

  const stainlessMat = new THREE.MeshStandardMaterial({
    color: 0xa6adb5,
    roughness: 0.32,
    metalness: 0.78,
  });

  const railMat = new THREE.MeshStandardMaterial({
    color: 0x8b939c,
    roughness: 0.38,
    metalness: 0.72,
  });

  const yellowTileMat = new THREE.MeshStandardMaterial({
    color: 0xc2ab2d,
    roughness: 0.55,
  });

  const stairConfigs = [
    // 1st-base side (Right)
    { bayIdx: 21, dir: -1 }, // 右8 -> 右7
    { bayIdx: 24, dir: 1 },  // 右10 -> 右11
    { bayIdx: 27, dir: 1 },  // 右13 -> 右14
    // 3rd-base side (Left, symmetric)
    { bayIdx: 7, dir: 1 },   // 左8 -> 左7
    { bayIdx: 4, dir: -1 },  // 左10 -> 左11
    { bayIdx: 1, dir: -1 },  // 左13 -> 左14
  ];

  for (const cfg of stairConfigs) {
    const p0 = PILLAR_PAIRS[cfg.bayIdx];
    const p1 = PILLAR_PAIRS[cfg.bayIdx + 1];
    if (!p0 || !p1) continue;

    const stair = createSingleStaircase(
      p0,
      p1,
      cfg.dir,
      materials,
      stainlessMat,
      railMat,
      false, // all 6 staircases house unified under-stair kiosks
      cfg.bayIdx < 14 ? '3F 左側看台 · C1–C13 區' : '3F 右側看台 · D1–D13 區'
    );
    group.add(stair);
  }

  // Continuous Restroom & Behind-Staircase Facade Walls (Right 8-11 [22,23,24] & Left 8-11 [6,5,4], Photo b61f7f7a)
  const tileWallMat = new THREE.MeshStandardMaterial({ color: 0xd4d6d2, roughness: 0.72 });
  const ventMat = new THREE.MeshStandardMaterial({ color: 0xaeb2aa, roughness: 0.65 });
  const extPlacements = [];
  const soffitTealMat = new THREE.MeshStandardMaterial({ color: 0x3b8b88, roughness: 0.65 });

  // Vertical wood-slat texture
  const woodCanvas = document.createElement('canvas');
  woodCanvas.width = 256;
  woodCanvas.height = 256;
  const wCtx = woodCanvas.getContext('2d');
  wCtx.fillStyle = '#7c5331';
  wCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 16) {
    wCtx.fillStyle = '#5a3a1e';
    wCtx.fillRect(x, 0, 4, 256);
    wCtx.fillStyle = '#8e623c';
    wCtx.fillRect(x + 4, 0, 4, 256);
  }
  const woodTex = new THREE.CanvasTexture(woodCanvas);
  woodTex.wrapS = THREE.RepeatWrapping;
  woodTex.wrapT = THREE.RepeatWrapping;
  woodTex.repeat.set(6, 1);
  woodTex.colorSpace = THREE.SRGBColorSpace;
  const woodSlatMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.78 });

  // Glass-block grid texture
  const gbCanvas = document.createElement('canvas');
  gbCanvas.width = 256;
  gbCanvas.height = 256;
  const gbCtx = gbCanvas.getContext('2d');
  gbCtx.fillStyle = '#6f8786';
  gbCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    for (let x = 0; x < 256; x += 32) {
      gbCtx.fillStyle = '#8ea8a6';
      gbCtx.fillRect(x + 3, y + 3, 26, 26);
      gbCtx.fillStyle = 'rgba(255,255,255,0.22)';
      gbCtx.fillRect(x + 6, y + 6, 10, 10);
    }
  }
  const gbTex = new THREE.CanvasTexture(gbCanvas);
  gbTex.wrapS = THREE.RepeatWrapping;
  gbTex.wrapT = THREE.RepeatWrapping;
  gbTex.repeat.set(1.2, 1.5);
  gbTex.colorSpace = THREE.SRGBColorSpace;
  const glassBlockMat = new THREE.MeshStandardMaterial({
    map: gbTex,
    roughness: 0.25,
    metalness: 0.15,
  });

  // Semi-circular dark-brown Men's (♂) & Women's (♀) restroom icon textures
  // flatOnLeft = true -> flat edge at u=0 (left), arc curving right; false -> flat edge at u=1 (right), arc curving left
  const makeWcSignMat = (isWomen, flatOnLeft) => {
    const wcCanvas = document.createElement('canvas');
    wcCanvas.width = 256;
    wcCanvas.height = 256;
    const wcCtx = wcCanvas.getContext('2d');
    wcCtx.clearRect(0, 0, 256, 256);
    wcCtx.fillStyle = '#2d241e';
    wcCtx.beginPath();
    if (flatOnLeft) {
      wcCtx.arc(0, 128, 124, -Math.PI / 2, Math.PI / 2);
    } else {
      wcCtx.arc(256, 128, 124, Math.PI / 2, Math.PI * 1.5);
    }
    wcCtx.fill();
    const cx = flatOnLeft ? 58 : 198;
    wcCtx.fillStyle = '#ffffff';
    wcCtx.beginPath();
    wcCtx.arc(cx, 78, 15, 0, Math.PI * 2);
    wcCtx.fill();
    if (isWomen) {
      wcCtx.beginPath();
      wcCtx.moveTo(cx, 99);
      wcCtx.lineTo(cx - 24, 165);
      wcCtx.lineTo(cx + 24, 165);
      wcCtx.closePath();
      wcCtx.fill();
      wcCtx.fillRect(cx - 13, 165, 10, 35);
      wcCtx.fillRect(cx + 3, 165, 10, 35);
    } else {
      wcCtx.fillRect(cx - 17, 99, 34, 58);
      wcCtx.fillRect(cx - 15, 157, 12, 42);
      wcCtx.fillRect(cx + 3, 157, 12, 42);
    }
    const wcTex = new THREE.CanvasTexture(wcCanvas);
    wcTex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshBasicMaterial({ map: wcTex, transparent: true });
  };

  const wcWomenFlatLeftMat = makeWcSignMat(true, true);
  const wcWomenFlatRightMat = makeWcSignMat(true, false);
  const wcMenFlatLeftMat = makeWcSignMat(false, true);
  const wcMenFlatRightMat = makeWcSignMat(false, false);

  for (const bayIdx of [21, 22, 23, 24, 7, 6, 5, 4]) {
    const p0 = PILLAR_PAIRS[bayIdx];
    const p1 = PILLAR_PAIRS[bayIdx + 1];
    const n0 = p0.outNormal;
    const n1 = p1.outNormal;
    const wallLen = Math.hypot(p1.outer.x - p0.outer.x, p1.outer.z - p0.outer.z);
    const angle = Math.atan2(p1.outer.x - p0.outer.x, p1.outer.z - p0.outer.z);

    // Continuous outer back wall (+2.45m outward, full bay width, y = 0 .. 4.45m)
    // Connects 7-8 stairs -> 8-10 restrooms -> 10-11 stairs -> 11-12 building seamlessly
    const backGroup = new THREE.Group();
    const bMid = {
      x: (p0.outer.x + n0.x * 2.45 + p1.outer.x + n1.x * 2.45) * 0.5,
      z: (p0.outer.z + n0.z * 2.45 + p1.outer.z + n1.z * 2.45) * 0.5,
    };
    backGroup.position.set(bMid.x, 0, bMid.z);
    backGroup.rotation.y = angle;

    const fullWall = new THREE.Mesh(new THREE.BoxGeometry(0.24, 5.45, wallLen + 0.35), tileWallMat);
    fullWall.position.set(0, 2.725, 0);
    backGroup.add(fullWall);

    // Vertical wood-slat privacy wall in restroom & stair-backing bays
    if (bayIdx !== 21 && bayIdx !== 7) {
      const woodWall = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.85, wallLen * 0.94), woodSlatMat);
      woodWall.position.set(0.16, 1.425, 0);
      backGroup.add(woodWall);
    }

    // Symmetric Restroom Bays: Women's (23 Right, 5 Left) & Men's (22 Right, 6 Left)
    const isWomenBay = bayIdx === 23 || bayIdx === 5;
    const isMenBay = bayIdx === 22 || bayIdx === 6;
    if (isWomenBay || isMenBay) {
      const frontOff = 0.95; // +1.50m outward from outer pillars
      // Mirror solid glass-block side toward center pillar (右9/左9) & wood-slat entrance toward outer/inner stairs
      let dirSign;
      if (isWomenBay) {
        dirSign = bayIdx === 23 ? -1 : 1; // toward 右9 (p0) / 左9 (p1)
      } else {
        dirSign = bayIdx === 22 ? 1 : -1; // toward 右9 (p1) / 左9 (p0)
      }

      // Thin teal ceiling soffit tucked at y = 4.48m
      const soffit = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.08, wallLen + 0.35), soffitTealMat);
      soffit.position.set(1.2, 4.48, 0);
      backGroup.add(soffit);

      // Continuous upper wall above wood-slat recess (y = 2.85 .. 4.45)
      const upperLintel = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.65, wallLen + 0.2), tileWallMat);
      upperLintel.position.set(frontOff, 3.65, 0);
      backGroup.add(upperLintel);

      // Solid wall + glass-block window + vent + fire extinguishers on the pillar-9 half
      const solidW = wallLen * 0.48;
      const solidZ = dirSign * (wallLen * 0.26);
      const facade = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.85, solidW), tileWallMat);
      facade.position.set(frontOff, 1.425, solidZ);
      backGroup.add(facade);

      const gb = new THREE.Mesh(new THREE.BoxGeometry(0.26, 2.1, 1.75), glassBlockMat);
      gb.position.set(frontOff, 1.15, solidZ - dirSign * (solidW * 0.14));
      backGroup.add(gb);

      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.7, 1.0), ventMat);
      vent.position.set(frontOff, 2.05, solidZ + dirSign * (solidW * 0.22));
      backGroup.add(vent);

      for (const fzOff of [solidZ + dirSign * (solidW * 0.22), solidZ + dirSign * (solidW * 0.28)]) {
        extPlacements.push({ parent: backGroup, x: frontOff + 0.18, y: 0, z: fzOff });
      }

      // Partition stub + semi-circular Women's (♀) / Men's (♂) restroom sign
      const stub = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.25, 1.55), tileWallMat);
      stub.position.set(frontOff, 1.125, -dirSign * 0.55);
      backGroup.add(stub);

      // When dirSign === -1, entrance edge is at +Z (u=0 -> flatOnLeft = true); when dirSign === 1, entrance edge is at -Z (u=1 -> flatOnLeft = false)
      const flatOnLeft = dirSign < 0;
      const wcMat = isWomenBay
        ? flatOnLeft ? wcWomenFlatLeftMat : wcWomenFlatRightMat
        : flatOnLeft ? wcMenFlatLeftMat : wcMenFlatRightMat;
      const wcSign = new THREE.Mesh(
        new THREE.PlaneGeometry(1.55, 1.55),
        wcMat
      );
      wcSign.rotation.y = Math.PI / 2;
      wcSign.position.set(frontOff + 0.12, 1.25, -dirSign * 0.55);
      backGroup.add(wcSign);
    }

    group.add(backGroup);
  }

  // Load CC-BY fire extinguisher model (azzajess) and place at restroom wall pairs
  if (extPlacements.length > 0) {
    const gltfLoader = new GLTFLoader();
    gltfLoader.setMeshoptDecoder(MeshoptDecoder);
    gltfLoader.load(
      `${import.meta.env.BASE_URL}assets/models/fire_extinguisher_ccby_azzajess.glb`,
      (gltf) => {
        const root = gltf.scene;
        root.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);
        const scale = size.y > 0.001 ? 0.58 / size.y : 1;

        const proto = new THREE.Group();
        root.scale.multiplyScalar(scale);
        root.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
        proto.add(root);

        for (const loc of extPlacements) {
          const ext = proto.clone();
          ext.position.set(loc.x, loc.y, loc.z);
          ext.rotation.y = Math.PI * 0.5;
          loc.parent.add(ext);
        }
      },
      undefined,
      () => {}
    );
  }

  scene.add(group);
  return group;
}

function createSingleStaircase(p0, p1, dir, materials, stainlessMat, railMat, showPlinth = true, zoneLabel = '') {
  const stairGroup = new THREE.Group();

  const startEdge = dir > 0 ? p0 : p1;
  const endEdge = dir > 0 ? p1 : p0;

  // Hug right alongside the outer pillar line (+1.05m outward)
  const outOffset = 1.05 / STADIUM_LAYOUT.concourseWidth;
  const a = lerpPt(startEdge.inner, startEdge.outer, 1 + outOffset);
  const b = lerpPt(endEdge.inner, endEdge.outer, 1 + outOffset);

  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const runLen = Math.min(5.4, Math.hypot(dx, dz) - 1.6);
  const angle = Math.atan2(dx, dz);

  // Determine which local X sign points INWARD toward the concourse / 3F deck
  const midInN = {
    x: -(p0.outNormal.x + p1.outNormal.x) * 0.5,
    z: -(p0.outNormal.z + p1.outNormal.z) * 0.5,
  };
  const inwardSign = (midInN.x * Math.cos(angle) + midInN.z * (-Math.sin(angle))) >= 0 ? 1 : -1;

  const origin = lerpPt(a, b, 0.5);
  stairGroup.position.set(origin.x, 0, origin.z);
  stairGroup.rotation.y = angle;

  const stairWidth = 1.75;
  const midRise = 2.95;
  const upperRise = 4.55;
  const steps1 = 14;
  const stepRise1 = midRise / steps1;
  const stepRun1 = runLen / steps1;

  // 1. Flight 1: Concrete steps climbing from -Z (bottom entrance) toward +Z (mid-landing at y = 2.4m)
  const stepGeo1 = new THREE.BoxGeometry(stairWidth, stepRise1, stepRun1 + 0.04);
  for (let s = 0; s < steps1; s++) {
    const step = new THREE.Mesh(stepGeo1, materials.concreteMat);
    const zLocal = -runLen * 0.5 + (s + 0.5) * stepRun1;
    const yLocal = (s + 0.5) * stepRise1;
    step.position.set(0, yLocal + 0.08, zLocal);
    step.castShadow = true;
    step.receiveShadow = true;
    stairGroup.add(step);
  }

  // Mid-landing slab (y = 2.4m)
  const landingDepth = 1.65;
  const landingZ = runLen * 0.5 + landingDepth * 0.5;
  const landing = new THREE.Mesh(
    new THREE.BoxGeometry(stairWidth + 0.2, 0.22, landingDepth),
    materials.concreteMat
  );
  landing.position.set(0, midRise - 0.11, landingZ);
  stairGroup.add(landing);

  // Double metal railing gate across the mid-landing (Photo ac7e5b06)
  for (const gx of [-stairWidth * 0.24, stairWidth * 0.24]) {
    const gateFrame = new THREE.Mesh(new THREE.BoxGeometry(stairWidth * 0.44, 0.95, 0.05), railMat);
    gateFrame.position.set(gx, midRise + 0.48, runLen * 0.5 + 0.18);
    stairGroup.add(gateFrame);
  }

  // 2. Flight 1 sloped stringers & 5-bar handrails
  const slopeAngle1 = Math.atan2(midRise, runLen);
  const slopeLen1 = Math.hypot(runLen, midRise);

  const stringerGeo = new THREE.BoxGeometry(0.1, 0.28, slopeLen1);
  for (const sx of [-stairWidth * 0.5 - 0.04, stairWidth * 0.5 + 0.04]) {
    const stringer = new THREE.Mesh(stringerGeo, materials.concreteMat);
    stringer.position.set(sx, midRise * 0.5 - 0.02, 0);
    stringer.rotation.x = -slopeAngle1;
    stairGroup.add(stringer);
  }

  const postGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.98, 8);
  const railGeo1 = new THREE.CylinderGeometry(0.024, 0.024, slopeLen1, 8);
  for (const rx of [-stairWidth * 0.5 - 0.04, stairWidth * 0.5 + 0.04]) {
    for (const frac of [0.05, 0.35, 0.65, 0.95]) {
      const zLocal = -runLen * 0.5 + frac * runLen;
      const yLocal = frac * midRise;
      const post = new THREE.Mesh(postGeo, railMat);
      post.position.set(rx, yLocal + 0.49, zLocal);
      stairGroup.add(post);
    }
    for (const ryOffset of [0.28, 0.52, 0.74, 0.96]) {
      const rail = new THREE.Mesh(railGeo1, railMat);
      rail.position.set(rx, midRise * 0.5 + ryOffset, 0);
      rail.rotation.x = Math.PI / 2 - slopeAngle1;
      stairGroup.add(rail);
    }
  }

  // 3. Flight 2: Upper flight turning 90° INWARD over the concourse up to 3F deck (y = 4.55m, Photo a8aebe07)
  const upperRun = 4.4;
  const upperSteps = 11;
  const rise2 = upperRise - midRise;
  const stepRise2 = rise2 / upperSteps;
  const stepRun2 = upperRun / upperSteps;
  const startX2 = inwardSign * (stairWidth * 0.5);

  const stepGeo2 = new THREE.BoxGeometry(stepRun2 + 0.04, stepRise2, landingDepth - 0.12);
  for (let s = 0; s < upperSteps; s++) {
    const step = new THREE.Mesh(stepGeo2, materials.concreteMat);
    const xLocal = startX2 + inwardSign * ((s + 0.5) * stepRun2);
    const yLocal = midRise + (s + 0.5) * stepRise2;
    step.position.set(xLocal, yLocal, landingZ);
    step.castShadow = true;
    step.receiveShadow = true;
    stairGroup.add(step);
  }

  // Central steel spine I-beam underneath Flight 2 (Photo a8aebe07)
  const slopeAngle2 = Math.atan2(rise2, upperRun);
  const slopeLen2 = Math.hypot(upperRun, rise2);
  const spineBeam = new THREE.Mesh(new THREE.BoxGeometry(slopeLen2, 0.24, 0.22), materials.steelMat);
  spineBeam.position.set(startX2 + inwardSign * (upperRun * 0.5), midRise + rise2 * 0.5 - 0.18, landingZ);
  spineBeam.rotation.z = inwardSign * slopeAngle2;
  stairGroup.add(spineBeam);

  // Handrails along both sides of Flight 2
  const railGeo2 = new THREE.CylinderGeometry(0.024, 0.024, slopeLen2, 8);
  for (const rz of [landingZ - (landingDepth - 0.12) * 0.5, landingZ + (landingDepth - 0.12) * 0.5]) {
    for (const frac of [0.1, 0.5, 0.9]) {
      const post = new THREE.Mesh(postGeo, railMat);
      post.position.set(startX2 + inwardSign * (frac * upperRun), midRise + frac * rise2 + 0.49, rz);
      stairGroup.add(post);
    }
    for (const ryOffset of [0.45, 0.94]) {
      const rail = new THREE.Mesh(railGeo2, railMat);
      rail.position.set(startX2 + inwardSign * (upperRun * 0.5), midRise + rise2 * 0.5 + ryOffset, rz);
      rail.rotation.z = Math.PI * 0.5 + inwardSign * slopeAngle2;
      stairGroup.add(rail);
    }
  }

  return stairGroup;
}

function lerpPt(p, q, t) {
  return { x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t };
}
