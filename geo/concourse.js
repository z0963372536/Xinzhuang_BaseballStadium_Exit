import * as THREE from 'three';
import { PILLAR_PAIRS, STADIUM_LAYOUT } from './layout.js';
import { createSafetyNetTexture } from '../art/textures.js';
import { createOverheadSignTexture, createB7StairSignTexture, createWingSectionSignTexture } from '../posters.js';

/**
 * Lays the 20x20 tartan main floor at y = 0 from inner pillar line -> outer pillar line,
 * extends mosaic flooring outward behind the outer pillars (from R6/L6 outward),
 * and builds the half-solid / half-netted skylight roof.
 */
export function buildConcourse(scene, materials) {
  const group = new THREE.Group();
  const { ceilingHeight, tilesAcross, tileSize } = STADIUM_LAYOUT;

  const ceilMat = materials.ceilingPaintMat || new THREE.MeshStandardMaterial({
    map: materials.ceilingPaintTex || null,
    color: materials.ceilingPaintTex ? 0xa8bad4 : 0x9aa8bc,
    roughness: 0.45,
    metalness: 0.0,
    envMapIntensity: 0.0,
    emissiveMap: materials.ceilingPaintTex || null,
    emissive: new THREE.Color(0x7c90ad),
    emissiveIntensity: 0.36,
    side: THREE.DoubleSide,
  });

  const netMat = new THREE.MeshStandardMaterial({
    map: createSafetyNetTexture(),
    transparent: true,
    alphaTest: 0.05,
    roughness: 0.6,
    side: THREE.DoubleSide,
  });

  const repeatsAcross = tilesAcross / 20; // 3.15 repeats (63 tiles from inner -> outer)
  const unitUvScale = 1 / (tileSize * 20); // 1 repeat per 2.40m

  for (let i = 0; i < PILLAR_PAIRS.length - 1; i++) {
    const p0 = PILLAR_PAIRS[i];
    const p1 = PILLAR_PAIRS[i + 1];
    const isBend = p0.segIndex !== p1.segIndex;
    // Left 6 is index 9, Right 6 is index 20 -> outer half-translucent ceiling for i <= 8 or i >= 20
    const isHalfTranslucent = i <= 8 || i >= 20;

    // 1. Main floor laid from inner (V=0) -> outer (V=3.15) at y = 0
    if (isBend) {
      group.add(
        makePlanarFloorQuad(
          p0.inner,
          p1.inner,
          p1.outer,
          p0.outer,
          0,
          materials.floorMat,
          unitUvScale
        )
      );
    } else {
      const innerSpan = Math.hypot(p1.inner.x - p0.inner.x, p1.inner.z - p0.inner.z);
      const repeatsAlong = innerSpan * unitUvScale;
      group.add(
        makeFloorQuadMesh(
          p0.inner,
          p1.inner,
          p1.outer,
          p0.outer,
          0,
          materials.floorMat,
          repeatsAlong,
          repeatsAcross
        )
      );
    }

    // 1b. Extend mosaic floor outward (+11.2m under 11-12 deep tiled building, +6.5m at grand entrance 13-15, +6.2m at 5-6 gate bays, +4.6m under recessed shops, +3.0m elsewhere)
    const extDist =
      i === 3 || i === 25
        ? 11.2
        : i >= 13 && i <= 15
          ? 6.5
          : i === 9 || i === 19
            ? 6.2
            : i === 8 || i === 10 || i === 12 || i === 18 || i === 20
              ? 4.6
              : 3.0;
    const ext0 = { x: p0.outer.x + p0.outNormal.x * extDist, z: p0.outer.z + p0.outNormal.z * extDist };
    const ext1 = { x: p1.outer.x + p1.outNormal.x * extDist, z: p1.outer.z + p1.outNormal.z * extDist };
    group.add(makePlanarFloorQuad(p0.outer, p1.outer, ext1, ext0, 0, materials.floorMat, unitUvScale));

    // 2. Ceiling: solid concrete indoors (L6..center..R6); half-solid / half-netted skylight from R6/L6 outward
    if (isHalfTranslucent) {
      const mid0 = lerpPt(p0.inner, p0.outer, 0.55);
      const mid1 = lerpPt(p1.inner, p1.outer, 0.55);
      const ext0 = { x: p0.outer.x + p0.outNormal.x * 2.4, z: p0.outer.z + p0.outNormal.z * 2.4 };
      const ext1 = { x: p1.outer.x + p1.outNormal.x * 2.4, z: p1.outer.z + p1.outNormal.z * 2.4 };

      group.add(makeQuadMesh(p0.inner, p1.inner, mid1, mid0, ceilingHeight, ceilMat, true));

      const isStairBay = i === 1 || i === 4 || i === 7 || i === 21 || i === 24 || i === 27;
      if (!isStairBay) {
        // Sloped safety-net skylight climbing from mid (y=4.5) up to outer shop wall (y=5.45)
        group.add(
          makeSlopedQuad(
            { x: mid0.x, y: ceilingHeight, z: mid0.z },
            { x: mid1.x, y: ceilingHeight, z: mid1.z },
            { x: ext1.x, y: ceilingHeight + 0.95, z: ext1.z },
            { x: ext0.x, y: ceilingHeight + 0.95, z: ext0.z },
            netMat
          )
        );

        // Sloped steel roof beams along the skylight edges + X-shaped cross-bracing (Photo 82c5a295)
        const addSkylightBeam = (aPt, ay, bPt, by, w = 0.14, h = 0.2) => {
          const sV = new THREE.Vector3(aPt.x, ay, aPt.z);
          const eV = new THREE.Vector3(bPt.x, by, bPt.z);
          const vec = new THREE.Vector3().subVectors(eV, sV);
          const len = vec.length();
          if (len < 0.05) return;
          const beam = new THREE.Mesh(new THREE.BoxGeometry(w, h, len), materials.steelMat);
          beam.position.copy(sV).addScaledVector(vec, 0.5);
          beam.lookAt(eV);
          group.add(beam);
        };

        const yLow = ceilingHeight - 0.08;
        const yHigh = ceilingHeight + 0.87;
        addSkylightBeam(mid0, yLow, ext0, yHigh, 0.16, 0.22);
        addSkylightBeam(mid1, yLow, ext1, yHigh, 0.16, 0.22);
        addSkylightBeam(mid0, yLow, mid1, yLow, 0.16, 0.22);
        addSkylightBeam(ext0, yHigh, ext1, yHigh, 0.16, 0.22);
        // X-bracing diagonals
        addSkylightBeam(mid0, yLow, ext1, yHigh, 0.13, 0.18);
        addSkylightBeam(mid1, yLow, ext0, yHigh, 0.13, 0.18);
      }
    } else {
      // Extend indoor solid ceiling +2.4m outward to cover Info Desk, G STORE, and connecting walls seamlessly
      const cExt0 = { x: p0.outer.x + p0.outNormal.x * 2.4, z: p0.outer.z + p0.outNormal.z * 2.4 };
      const cExt1 = { x: p1.outer.x + p1.outNormal.x * 2.4, z: p1.outer.z + p1.outNormal.z * 2.4 };
      group.add(makeQuadMesh(p0.inner, p1.inner, cExt1, cExt0, ceilingHeight, ceilMat, true));
    }

    // 2b. Longitudinal beams connecting inner-to-inner and outer-to-outer pillars across every bay
    const beamMat = materials.pillarPaintMat || materials.concreteMat;
    for (const [aPt, bPt] of [
      [p0.inner, p1.inner],
      [p0.outer, p1.outer],
    ]) {
      const bdx = bPt.x - aPt.x;
      const bdz = bPt.z - aPt.z;
      const bLen = Math.hypot(bdx, bdz);
      if (bLen > 0.2) {
        const lBeam = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.40, bLen), beamMat);
        lBeam.position.set((aPt.x + bPt.x) * 0.5, ceilingHeight - 0.22, (aPt.z + bPt.z) * 0.5);
        lBeam.rotation.y = Math.atan2(bdx, bdz);
        group.add(lBeam);
      }
    }

    // 3. Fluorescent light strips are mounted along both sides of the concrete cross-beams below (Step 4)
  }

  // 4. Overhead cross-beams & 6x5 pillar strips sitting ON TOP at y = 0.005 (covering seams)
  const stripWidth = tileSize * 6; // 0.72m (6 tiles wide)
  const stripRepeatsAcross = tilesAcross / 5; // 12.6 units = 63 tiles

  const stripMat = materials.darkStripMat.clone();
  stripMat.map = materials.darkStripMat.map.clone();
  stripMat.map.repeat.set(1, 1);
  stripMat.map.needsUpdate = true;
  stripMat.roughnessMap = materials.darkStripMat.roughnessMap.clone();
  stripMat.roughnessMap.repeat.set(1, 1);
  stripMat.roughnessMap.needsUpdate = true;

  const offTubeMat = new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.6 });
  const corridorBeamLights = [];

  for (let i = 0; i < PILLAR_PAIRS.length; i++) {
    const p = PILLAR_PAIRS[i];
    const span = Math.hypot(p.outer.x - p.inner.x, p.outer.z - p.inner.z);
    const mid = lerpPt(p.inner, p.outer, 0.5);
    const angle = Math.atan2(p.outer.x - p.inner.x, p.outer.z - p.inner.z);

    const beam = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.44, span),
      materials.pillarPaintMat || materials.concreteMat
    );
    beam.position.set(mid.x, ceilingHeight - 0.22, mid.z);
    beam.rotation.y = angle;
    group.add(beam);

    // Fluorescent light fixtures mounted along BOTH sides of the concrete cross-beam (post-game duty lights every 3rd beam)
    const isSolidBay = i >= 9 && i <= 19;
    // Sparse after-hours duty lights: Home Plate (14, 15), mid-wings (7, 22), and outfield ends (0, 29)
    const isDutyLightOn = i === 0 || i === 7 || i === 14 || i === 15 || i === 22 || i === 29;
    const tubeMat = isDutyLightOn ? materials.lightStripMat : offTubeMat;
    const perpX = Math.cos(angle);
    const perpZ = -Math.sin(angle);
    const beamTubeGeo = new THREE.BoxGeometry(0.14, 0.07, 1.85);
    const fracs = isSolidBay ? [0.28, 0.72] : [0.28];
    const beamTubes = [];
    for (const side of [-0.42, 0.42]) {
      for (const frac of fracs) {
        const lp = lerpPt(p.inner, p.outer, frac);
        const tube = new THREE.Mesh(beamTubeGeo, tubeMat);
        tube.position.set(lp.x + perpX * side, ceilingHeight - 0.05, lp.z + perpZ * side);
        tube.rotation.y = angle;
        group.add(tube);
        beamTubes.push(tube);
      }
    }
    const isHomeBeacon = i === 14 || i === 15;
    const poolLight = new THREE.SpotLight(
      0xf0f4fa,
      isDutyLightOn ? (isHomeBeacon ? 22 : 7) : 0,
      isHomeBeacon ? 14 : 11,
      isHomeBeacon ? Math.PI * 0.42 : Math.PI * 0.4,
      0.85,
      1.5
    );
    poolLight.visible = isDutyLightOn;
    poolLight.position.set(mid.x, ceilingHeight - 0.15, mid.z);
    poolLight.target.position.set(mid.x, 0, mid.z);
    group.add(poolLight);
    group.add(poolLight.target);
    corridorBeamLights.push({
      index: i,
      isFixedOn: isDutyLightOn,
      tubes: beamTubes,
      spot: poolLight,
      mid,
      angle,
      span,
    });

    // Overhead hanging directional signs on selected concourse cross-beams (Photos d9fa092b / a47bddb6 / 63b2058f)
    if (i === 4 || i === 7 || i === 8 || i === 13 || i === 16 || i === 22 || i === 25) {
      let towardHomeLeft, towardHomeRight, towardOutLeft, towardOutRight;
      if (i === 13) {
        // Looking toward home plate (Photo a47bddb6)
        towardHomeLeft = '← A1   |   ↑ B1-11 · E · D';
        towardHomeRight = 'Exit →';
        // Looking toward outfield / 3B wing (Photo 63b2058f)
        towardOutLeft = '← 洗手間   |   ↑ C1-13 · A2-13';
        towardOutRight = 'A1 →';
      } else if (i === 16) {
        towardHomeLeft = '← Exit   |   ↑ A1-13 · C';
        towardHomeRight = 'B1 →';
        towardOutLeft = '← B1   |   ↑ D1-13 · B2-11 · E';
        towardOutRight = '洗手間 →';
      } else if (i < 14) {
        towardHomeLeft = '← 服務台 · 電梯';
        towardHomeRight = '↑ A1–A11 · C1–C13';
        towardOutLeft = '2F A1–A11 區  ↑ 看台';
        towardOutRight = '3F C1–C13 區  樓梯 →';
      } else {
        towardHomeLeft = '↑ B1–B11 · D1–D13';
        towardHomeRight = '服務台 · 電梯 →';
        towardOutLeft = '2F B1–B11 區  ↑ 看台';
        towardOutRight = '3F D1–D13 區  樓梯 →';
      }

      const WING_SIGN_CONFIGS = {
        4: {
          out: {
            left: { icon: 'stairs', label: 'C1 - C13', iconPos: 'left' },
            mid: null,
            right: { icon: 'up', label: 'A7 - A11', iconPos: 'right' },
          },
          home: {
            left: { icon: 'up', label: 'A7 - A1', iconPos: 'left' },
            mid: { icon: 'up', label: '洗手間', iconPos: 'left', fontSize: 44 },
            right: { icon: 'stairs', label: 'C1 - C13', iconPos: 'right' },
          },
        },
        7: {
          out: {
            left: { icon: 'left', label: '洗手間', iconPos: 'left', fontSize: 44 },
            mid: { icon: 'stairs', label: 'C1 - C13', iconPos: 'left' },
            right: { icon: 'up', label: 'A5 - A11', iconPos: 'right' },
          },
          home: {
            left: { icon: 'up', label: 'A5 - A1', iconPos: 'left' },
            mid: { icon: 'stairs', label: 'C1 - C13', iconPos: 'right' },
            right: { icon: 'right', label: '洗手間', iconPos: 'right', fontSize: 44 },
          },
        },
        8: {
          out: {
            left: { icon: 'left', label: '洗手間', iconPos: 'left', fontSize: 44 },
            mid: { icon: 'stairs', label: 'C1 - C13', iconPos: 'left' },
            right: { icon: 'up', label: 'A4 - A11', iconPos: 'right' },
          },
          home: {
            left: { icon: 'up', label: 'A4 - A1', iconPos: 'left' },
            mid: { icon: 'stairs', label: 'C1 - C13', iconPos: 'right' },
            right: { icon: 'right', label: '洗手間', iconPos: 'right', fontSize: 44 },
          },
        },
        13: {
          out: {
            left: { icon: 'up', label: '洗手間', iconPos: 'left', fontSize: 44 },
            mid: { icon: 'up', label: 'A2-11·C', iconPos: 'left', fontSize: 40 },
            right: { icon: 'right', label: 'A1', iconPos: 'right' },
          },
          home: {
            left: { icon: 'left', label: 'A1', iconPos: 'left' },
            mid: { icon: 'up', label: 'B1-11·D', iconPos: 'left', fontSize: 40 },
            right: { icon: 'right', label: '出口', iconPos: 'right', fontSize: 44 },
          },
        },
        16: {
          out: {
            left: { icon: 'left', label: 'B1', iconPos: 'left' },
            mid: { icon: 'up', label: 'B2-11·D', iconPos: 'left', fontSize: 40 },
            right: { icon: 'up', label: '洗手間', iconPos: 'right', fontSize: 44 },
          },
          home: {
            left: { icon: 'left', label: '出口', iconPos: 'left', fontSize: 44 },
            mid: { icon: 'up', label: 'A1-11·C', iconPos: 'left', fontSize: 40 },
            right: { icon: 'right', label: 'B1', iconPos: 'right' },
          },
        },
        22: {
          out: {
            left: { icon: 'up', label: 'B5 - B11', iconPos: 'left' },
            mid: { icon: 'stairs', label: 'D1 - D13', iconPos: 'right' },
            right: { icon: 'right', label: '洗手間', iconPos: 'right', fontSize: 44 },
          },
          home: {
            left: { icon: 'left', label: '洗手間', iconPos: 'left', fontSize: 44 },
            mid: { icon: 'stairs', label: 'D1 - D13', iconPos: 'left' },
            right: { icon: 'up', label: 'B5 - B1', iconPos: 'right' },
          },
        },
      };

      const wingCfg = WING_SIGN_CONFIGS[i];
      const homeTex =
        i === 25
          ? createB7StairSignTexture(true)
          : wingCfg
            ? createWingSectionSignTexture(wingCfg.home)
            : createOverheadSignTexture(towardHomeLeft, towardHomeRight);
      const outTex =
        i === 25
          ? createB7StairSignTexture(false)
          : wingCfg
            ? createWingSectionSignTexture(wingCfg.out)
            : createOverheadSignTexture(towardOutLeft, towardOutRight);
      const edgeMat = new THREE.MeshBasicMaterial({ color: 0x132a57 });
      const homeMat = new THREE.MeshBasicMaterial({ map: homeTex });
      const outMat = new THREE.MeshBasicMaterial({ map: outTex });

      // Local +X of signBox rotated by angle is (cos(angle), 0, -sin(angle))
      const lx = Math.cos(angle);
      const lz = -Math.sin(angle);
      const toHomeX = PILLAR_PAIRS[14].outer.x - p.outer.x;
      const toHomeZ = PILLAR_PAIRS[14].outer.z - p.outer.z;
      const plusXFacesHome = lx * toHomeX + lz * toHomeZ >= 0;

      const signPos = lerpPt(p.inner, p.outer, 0.56);
      // A viewer standing at home plate looking toward the outfield sees the face whose normal points toward home plate
      const signBox = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.56, 3.4),
        [
          plusXFacesHome ? outMat : homeMat,
          plusXFacesHome ? homeMat : outMat,
          edgeMat,
          edgeMat,
          edgeMat,
          edgeMat,
        ]
      );
      signBox.position.set(signPos.x, 3.72, signPos.z);
      signBox.rotation.y = angle;
      group.add(signBox);
    }

    const strip = makeStripMesh(p.inner, p.outer, stripWidth, stripRepeatsAcross, stripMat);
    group.add(strip);
  }

  // Randomly turn on 3 extra downward SpotLights on each wing after the game starts
  group.userData.randomizeCorridorLights = () => {
    const leftPool = [];
    const rightPool = [];
    for (const entry of corridorBeamLights) {
      if (entry.isFixedOn) continue;
      entry.spot.intensity = 0;
      entry.spot.visible = false;
      for (const t of entry.tubes) t.material = offTubeMat;
      if (entry.index >= 1 && entry.index <= 12) leftPool.push(entry);
      else if (entry.index >= 17 && entry.index <= 28) rightPool.push(entry);
    }
    const pickRandom = (arr, count) => {
      const copy = arr.slice();
      for (let k = copy.length - 1; k > 0; k--) {
        const r = Math.floor(Math.random() * (k + 1));
        [copy[k], copy[r]] = [copy[r], copy[k]];
      }
      return copy.slice(0, count);
    };
    for (const chosen of [...pickRandom(leftPool, 3), ...pickRandom(rightPool, 3)]) {
      chosen.spot.visible = true;
      chosen.spot.intensity = 10;
      for (const t of chosen.tubes) t.material = materials.lightStripMat;
    }
    for (const entry of corridorBeamLights) {
      entry.spot.userData.baseIntensity = entry.spot.intensity;
    }
  };

  // Soft cool-white floor glow decals for mobile normal state (replaces expensive extra SpotLights)
  const mpCanvas = document.createElement('canvas');
  mpCanvas.width = 64;
  mpCanvas.height = 64;
  const mpCtx = mpCanvas.getContext('2d');
  const mpGrad = mpCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  mpGrad.addColorStop(0.0, 'rgba(226, 236, 250, 0.42)');
  mpGrad.addColorStop(0.45, 'rgba(200, 218, 244, 0.16)');
  mpGrad.addColorStop(1.0, 'rgba(180, 205, 240, 0.0)');
  mpCtx.fillStyle = mpGrad;
  mpCtx.fillRect(0, 0, 64, 64);
  const mobilePoolMat = new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(mpCanvas),
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const mobilePoolGeo = new THREE.PlaneGeometry(7.2, 7.2);
  const mobilePoolGroup = new THREE.Group();
  mobilePoolGroup.visible = false;
  group.add(mobilePoolGroup);
  for (const idx of [2, 5, 9, 12, 17, 20, 24, 27]) {
    const entry = corridorBeamLights[idx];
    if (!entry) continue;
    const pool = new THREE.Mesh(mobilePoolGeo, mobilePoolMat);
    pool.position.set(entry.mid.x, 0.015, entry.mid.z);
    pool.rotation.x = -Math.PI / 2;
    pool.castShadow = false;
    pool.receiveShadow = false;
    mobilePoolGroup.add(pool);
  }

  group.userData.setMobileCorridorBoost = (boost, factor = 1.9) => {
    mobilePoolGroup.visible = !!boost;
    mobilePoolMat.opacity = Math.min(0.88, Math.max(0.15, 0.28 * factor));
    for (const entry of corridorBeamLights) {
      const sp = entry.spot;
      if (sp.userData.baseIntensity === undefined) {
        sp.userData.baseIntensity = sp.intensity;
      }
      if (boost) {
        if (entry.isFixedOn) {
          // Cap home-plate beacon so elevator lobby isn't overexposed; keep gentle A11-style pool
          const isHome = entry.index === 14 || entry.index === 15;
          sp.intensity = isHome ? 10 : Math.min(11, sp.userData.baseIntensity * 1.15);
        } else {
          // Turn off extra random SpotLights on mobile (replaced by zero-cost floor glow decals)
          sp.intensity = 0;
        }
      } else {
        sp.intensity = sp.userData.baseIntensity;
      }
    }
  };

  // Soft red ceiling-glow planes under active corridor tubes (shown only during red_lights anomaly)
  const redGlowCanvas = document.createElement('canvas');
  redGlowCanvas.width = 64;
  redGlowCanvas.height = 64;
  const rgCtx = redGlowCanvas.getContext('2d');
  const rgGrad = rgCtx.createRadialGradient(32, 32, 2, 32, 32, 32);
  rgGrad.addColorStop(0.0, 'rgba(255, 34, 34, 0.55)');
  rgGrad.addColorStop(0.5, 'rgba(204, 17, 17, 0.22)');
  rgGrad.addColorStop(1.0, 'rgba(180, 10, 10, 0.0)');
  rgCtx.fillStyle = rgGrad;
  rgCtx.fillRect(0, 0, 64, 64);
  const redGlowTex = new THREE.CanvasTexture(redGlowCanvas);
  const redGlowMat = new THREE.MeshBasicMaterial({
    map: redGlowTex,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const redGlowGeo = new THREE.PlaneGeometry(5.6, 5.6);
  const redGlowGroup = new THREE.Group();
  redGlowGroup.visible = false;
  group.add(redGlowGroup);

  group.userData.setCorridorRedMode = (isRed) => {
    while (redGlowGroup.children.length > 0) {
      redGlowGroup.remove(redGlowGroup.children[0]);
    }
    redGlowGroup.visible = isRed;
    for (const entry of corridorBeamLights) {
      const sp = entry.spot;
      if (isRed) {
        if (sp.userData.origColorHex === undefined) {
          sp.userData.origColorHex = sp.color.getHex();
        }
        sp.userData.origIntensity = sp.intensity;
        sp.color.setHex(0xff2222);
        if (sp.visible && sp.intensity > 0) {
          sp.intensity = sp.userData.origIntensity * 1.55;
          const glow = new THREE.Mesh(redGlowGeo, redGlowMat);
          glow.position.set(entry.mid.x, ceilingHeight - 0.14, entry.mid.z);
          glow.rotation.x = Math.PI / 2;
          glow.castShadow = false;
          glow.receiveShadow = false;
          redGlowGroup.add(glow);
        }
      } else {
        if (sp.userData.origColorHex !== undefined) {
          sp.color.setHex(sp.userData.origColorHex);
        }
        if (sp.userData.origIntensity !== undefined) {
          sp.intensity = sp.userData.origIntensity;
        }
      }
    }
  };

  scene.add(group);
  return group;
}

function makeFloorQuadMesh(in0, in1, out1, out0, y, mat, repeatsAlong, repeatsAcross) {
  const positions = new Float32Array([
    in0.x, y, in0.z,
    in1.x, y, in1.z,
    out1.x, y, out1.z,
    out0.x, y, out0.z,
  ]);
  const uvs = new Float32Array([
    0, 0,
    repeatsAlong, 0,
    repeatsAlong, repeatsAcross,
    0, repeatsAcross,
  ]);
  const indices = [0, 3, 1, 1, 3, 2];

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

function makePlanarFloorQuad(a, b, c, d, y, mat, uvScale) {
  const positions = new Float32Array([
    a.x, y, a.z,
    b.x, y, b.z,
    c.x, y, c.z,
    d.x, y, d.z,
  ]);

  const ex = b.x - a.x;
  const ez = b.z - a.z;
  const len = Math.hypot(ex, ez) || 1;
  const ux = ex / len;
  const uz = ez / len;
  const vx = -uz;
  const vz = ux;

  const proj = (pt) => {
    const dx = pt.x - a.x;
    const dz = pt.z - a.z;
    return [(dx * ux + dz * uz) * uvScale, (dx * vx + dz * vz) * uvScale];
  };

  const [ua, va] = proj(a);
  const [ub, vb] = proj(b);
  const [uc, vc] = proj(c);
  const [ud, vd] = proj(d);

  const uvs = new Float32Array([ua, va, ub, vb, uc, vc, ud, vd]);
  // Triangle (0,3,1) = (a, d, b) has Y-normal = (d.z-a.z)*(b.x-a.x) - (d.x-a.x)*(b.z-a.z)
  const normalY = (d.z - a.z) * (b.x - a.x) - (d.x - a.x) * (b.z - a.z);
  const indices = normalY >= 0 ? [0, 3, 1, 1, 3, 2] : [0, 1, 3, 1, 2, 3];

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

function makeStripMesh(pIn, pOut, width, repeatsAcross, mat) {
  const dx = pOut.x - pIn.x;
  const dz = pOut.z - pIn.z;
  const len = Math.hypot(dx, dz) || 1;
  const px = (-dz / len) * (width * 0.5);
  const pz = (dx / len) * (width * 0.5);

  const positions = new Float32Array([
    pIn.x - px, 0.005, pIn.z - pz,
    pIn.x + px, 0.005, pIn.z + pz,
    pOut.x + px, 0.005, pOut.z + pz,
    pOut.x - px, 0.005, pOut.z - pz,
  ]);
  const uvs = new Float32Array([
    0, 0,
    1, 0,
    1, repeatsAcross,
    0, repeatsAcross,
  ]);
  const indices = [0, 1, 3, 1, 2, 3];

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

function makeSlopedQuad(a, b, c, d, mat) {
  const positions = new Float32Array([
    a.x, a.y, a.z,
    b.x, b.y, b.z,
    c.x, c.y, c.z,
    d.x, d.y, d.z,
  ]);
  const uvs = new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]);
  const indices = [0, 1, 3, 1, 2, 3];

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat);
}

function makeQuadMesh(a, b, c, d, y, mat, faceDown) {
  const positions = new Float32Array([
    a.x, y, a.z,
    b.x, y, b.z,
    c.x, y, c.z,
    d.x, y, d.z,
  ]);
  const uvs = new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]);
  const indices = faceDown ? [0, 1, 3, 1, 2, 3] : [0, 3, 1, 1, 3, 2];

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = !faceDown;
  return mesh;
}

function lerpPt(p, q, t) {
  return { x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t };
}
