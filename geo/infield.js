import * as THREE from 'three';
import { PILLAR_PAIRS, STADIUM_LAYOUT } from './layout.js';
import {
  createCorrugatedDeckTexture,
  createBroadcastTVTexture,
  createBaseballFieldTexture,
  createWoodPlankTexture,
  createSafetyNetTexture,
} from '../art/textures.js';
import { createOverheadSignTexture } from '../posters.js';

/**
 * Builds:
 * 1. The baseball diamond & green outfield grass below (y = -5.0)
 * 2. Molded stadium seats (seat pan + angled backrest + leg post) via InstancedMesh
 * 3. Lowered 3F overhang with corrugated steel underside, true 3-part I-beam ribs,
 *    bolted gusset plates, longitudinal purlins, and concourse-facing broadcast TVs.
 */
export function buildInfield(scene, materials) {
  const group = new THREE.Group();
  const fieldY = -6.4;
  const homeZ = -62;

  // 1. Baseball Field with mowed grass stripes, dirt diamond, foul lines & grass logos
  const fieldPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(210, 210),
    new THREE.MeshStandardMaterial({ map: createBaseballFieldTexture(), roughness: 0.88 })
  );
  fieldPlane.rotation.x = -Math.PI / 2;
  // Home plate in texture is at y=820/1024 -> offset +62.5m from texture center
  fieldPlane.position.set(0, fieldY, homeZ - 62.5);
  group.add(fieldPlane);

  // Official transparent white "G" logo on the grass behind home plate (black background keyed out)
  const gDecalMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.85,
    transparent: true,
    alphaTest: 0.12,
  });
  const gImg = new Image();
  gImg.onload = () => {
    const c = document.createElement('canvas');
    c.width = gImg.width;
    c.height = gImg.height;
    const ctx = c.getContext('2d');
    ctx.drawImage(gImg, 0, 0);
    const imgData = ctx.getImageData(0, 0, c.width, c.height);
    const d = imgData.data;
    for (let k = 0; k < d.length; k += 4) {
      const lum = (d[k] + d[k + 1] + d[k + 2]) / 3;
      if (lum < 110) {
        d[k + 3] = 0;
      } else {
        d[k] = 244;
        d[k + 1] = 246;
        d[k + 2] = 248;
      }
    }
    ctx.putImageData(imgData, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    gDecalMat.map = t;
    gDecalMat.needsUpdate = true;
  };
  gImg.src = './assets/g-logo-white.png';

  const gDecal = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 5.8), gDecalMat);
  gDecal.rotation.x = -Math.PI / 2;
  gDecal.position.set(0, fieldY + 0.025, homeZ + 14.5);
  group.add(gDecal);

  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x164488,
    roughness: 0.65,
    side: THREE.DoubleSide,
  });
  const outfieldWall = new THREE.Mesh(
    new THREE.CylinderGeometry(96, 96, 3.8, 48, 1, true, Math.PI * 0.72, Math.PI * 0.56),
    wallMat
  );
  outfieldWall.position.set(0, fieldY + 1.9, homeZ);
  group.add(outfieldWall);

  // Yellow Foul Poles positioned back at the outfield wall corners (past the infield seating ends)
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xe6c229, roughness: 0.4 });
  for (const sign of [-1, 1]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 20, 12), poleMat);
    pole.position.set(sign * 68, fieldY + 10, homeZ - 68);
    group.add(pole);
  }

  // Stadium Outfield Light Towers (燈柱) flanking the scoreboards & outer bleachers
  const sbFrameMat = new THREE.MeshStandardMaterial({ color: 0x18202c, roughness: 0.6 });
  const sbScreenMat = new THREE.MeshStandardMaterial({ color: 0x0d121a, roughness: 0.45, metalness: 0.2 });
  group.userData.sbScreenMat = sbScreenMat;
  group.userData.origSbMap = null;
  const sbLegMat = new THREE.MeshStandardMaterial({ color: 0x3b424d, roughness: 0.6 });
  const towerPoleMat = new THREE.MeshStandardMaterial({ color: 0x767f8a, roughness: 0.5, metalness: 0.5 });
  const lightBankMat = new THREE.MeshBasicMaterial({ color: 0x3b4554 });
  const outfieldLightTowers = [];
  group.userData.outfieldLightTowers = outfieldLightTowers;
  for (const lt of [
    { x: -38, z: homeZ - 104, h: 32, w: 6.2, lh: 3.4 }, // Left main tower
    { x: 34, z: homeZ - 104, h: 32, w: 6.2, lh: 3.4 },  // Right main tower
  ]) {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.45, lt.h, 10), towerPoleMat);
    mast.position.set(lt.x, fieldY + lt.h * 0.5, lt.z);
    group.add(mast);

    const head = new THREE.Mesh(new THREE.BoxGeometry(lt.w, lt.lh, 0.7), sbFrameMat);
    head.position.set(lt.x, fieldY + lt.h, lt.z);
    head.lookAt(0, fieldY + 2, homeZ);
    group.add(head);

    const bulbs = new THREE.Mesh(new THREE.PlaneGeometry(lt.w - 0.5, lt.lh - 0.4), lightBankMat);
    bulbs.position.set(0, 0, 0.38);
    head.add(bulbs);
    outfieldLightTowers.push({ bulbs, origMat: lightBankMat, x: lt.x, y: fieldY + lt.h, z: lt.z });
  }

  // Center-field dark-green Batter's Eye (中外野打擊視覺區) + upper lattice frame
  const battersEye = new THREE.Mesh(
    new THREE.BoxGeometry(11, 11.5, 4.5),
    new THREE.MeshStandardMaterial({ color: 0x2d4a39, roughness: 0.85 })
  );
  battersEye.position.set(0, fieldY + 5.75, homeZ - 101);
  group.add(battersEye);

  const latticeMat = new THREE.MeshStandardMaterial({
    color: 0x222830,
    map: createSafetyNetTexture(),
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
  });
  const lattice = new THREE.Mesh(new THREE.PlaneGeometry(14, 6.0), latticeMat);
  lattice.position.set(0, fieldY + 14.5, homeZ - 101);
  group.add(lattice);

  // Raised Twin Outfield Scoreboards (Left: wider 22m + 3 flagpoles + "富邦人壽 | 新莊棒球場", Right: 17m + "台北富邦銀行 | 台灣大哥大")
  const leftSponsorMat = new THREE.MeshBasicMaterial({
    map: createOverheadSignTexture('富邦人壽', '新莊棒球場'),
  });
  const rightSponsorMat = new THREE.MeshBasicMaterial({
    map: createOverheadSignTexture('台北富邦銀行', '台灣大哥大'),
  });

  for (const cfg of [
    { sx: -21, w: 22, h: 9.6, spMat: leftSponsorMat, hasFlags: true },
    { sx: 18, w: 17, h: 10.5, spMat: rightSponsorMat, hasFlags: false },
  ]) {
    const sb = new THREE.Mesh(new THREE.BoxGeometry(cfg.w, cfg.h, 0.9), sbFrameMat);
    sb.position.set(cfg.sx, fieldY + 15.2, homeZ - 106);
    group.add(sb);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(cfg.w - 1.2, cfg.h - 1.1), sbScreenMat);
    scr.position.set(cfg.sx, fieldY + 15.2, homeZ - 105.5);
    group.add(scr);
    if (cfg.sx > 0) group.userData.rightScoreboardMesh = scr;
    else group.userData.leftScoreboardMesh = scr;

    const spBar = new THREE.Mesh(new THREE.BoxGeometry(cfg.w, 2.2, 0.8), cfg.spMat);
    spBar.position.set(cfg.sx, fieldY + 9.2, homeZ - 105.8);
    group.add(spBar);

    for (const lx of [-cfg.w * 0.32, cfg.w * 0.32]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.9, 11.0, 0.9), sbLegMat);
      leg.position.set(cfg.sx + lx, fieldY + 5.5, homeZ - 106.5);
      group.add(leg);
    }

    // 3 Flagpoles rising above the left scoreboard (center pole slightly taller)
    if (cfg.hasFlags) {
      const flagpoleMat = new THREE.MeshStandardMaterial({ color: 0xd0d5dd, metalness: 0.6, roughness: 0.35 });
      const flagColors = [0x9e2a2b, 0x1e40af, 0xe2e8f0];
      const poleOffsets = [-2.4, 0, 2.4];
      const poleHeights = [5.2, 6.4, 5.2];

      for (let f = 0; f < 3; f++) {
        const fh = poleHeights[f];
        const fx = cfg.sx - 2.0 + poleOffsets[f];
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, fh, 8), flagpoleMat);
        pole.position.set(fx, fieldY + 15.2 + cfg.h * 0.5 + fh * 0.5, homeZ - 106);
        group.add(pole);

        const flag = new THREE.Mesh(
          new THREE.PlaneGeometry(1.5, 0.95),
          new THREE.MeshStandardMaterial({ color: flagColors[f], side: THREE.DoubleSide })
        );
        flag.position.set(fx + 0.75, fieldY + 15.2 + cfg.h * 0.5 + fh - 0.55, homeZ - 106);
        group.add(flag);
      }
    }
  }

  // Raised Wooden Cheering Stage (應援舞台) in front of the lower seating bowl
  const stageMat = new THREE.MeshStandardMaterial({
    color: 0xe6c89c,
    map: createWoodPlankTexture(),
    roughness: 0.68,
    side: THREE.DoubleSide,
  });
  const stageRailMat = new THREE.MeshStandardMaterial({ color: 0x1d232c, roughness: 0.5 });
  const warningTrackMat = new THREE.MeshStandardMaterial({
    color: 0x9a4332,
    roughness: 0.92,
    side: THREE.DoubleSide,
  });

  // 2. Materials & Molded Seat Geometry
  const riserMat = (materials ? materials.concreteMat.clone() : new THREE.MeshStandardMaterial({ color: 0x9ea2a6 }));
  riserMat.side = THREE.DoubleSide;
  const deckUnderMat = new THREE.MeshStandardMaterial({
    map: createCorrugatedDeckTexture(),
    roughness: 0.78,
    metalness: 0.15,
    side: THREE.DoubleSide,
  });
  const strutMat = new THREE.MeshStandardMaterial({ color: 0xa29a89, roughness: 0.48, metalness: 0.42 });
  const flangeMat = new THREE.MeshStandardMaterial({ color: 0xb6ae9c, roughness: 0.45, metalness: 0.48 });
  const tvFrameMat = new THREE.MeshStandardMaterial({ color: 0x161a20, roughness: 0.4, metalness: 0.5 });
  const tvScreenMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  group.userData.overheadTvScreenMat = tvScreenMat;

  // 3F Ribbon LED Fascia (powered off for after-hours closed stadium)
  const ledRibbonMat = new THREE.MeshStandardMaterial({
    color: 0x0c111a,
    emissive: new THREE.Color(0x000000),
    emissiveIntensity: 0,
    roughness: 0.55,
    metalness: 0.35,
    side: THREE.DoubleSide,
  });
  group.userData.ledRibbonMat = ledRibbonMat;

  const seatGeo = createMoldedSeatGeometry();
  const blueSeatMat = new THREE.MeshStandardMaterial({ color: 0x1b4f9c, roughness: 0.45 });
  const redSeatMat = new THREE.MeshStandardMaterial({ color: 0xb93832, roughness: 0.45 });
  const greenSeatMat = new THREE.MeshStandardMaterial({ color: 0x1d7a46, roughness: 0.45 });

  const totalBlue = 9500;
  const totalRed = 2600;
  const totalGreen = 400;
  const blueSeats = new THREE.InstancedMesh(seatGeo, blueSeatMat, totalBlue);
  const redSeats = new THREE.InstancedMesh(seatGeo, redSeatMat, totalRed);
  const greenSeats = new THREE.InstancedMesh(seatGeo, greenSeatMat, totalGreen);

  const dummy = new THREE.Object3D();
  let bIdx = 0;
  let rIdx = 0;
  let gIdx = 0;
  const fanSeatAnchors = [];
  group.userData.fanSeatAnchors = fanSeatAnchors;
  const upperFanSeatAnchors = [];
  group.userData.upperFanSeatAnchors = upperFanSeatAnchors;
  const outfieldLightAnchors = [];
  group.userData.outfieldLightAnchors = outfieldLightAnchors;

  const tiers = 18;
  const tierDepth = 0.56;
  const tierDrop = 0.24;

  for (let i = 0; i < PILLAR_PAIRS.length - 1; i++) {
    const p0 = PILLAR_PAIRS[i];
    const p1 = PILLAR_PAIRS[i + 1];
    const a = p0.inner;
    const b = p1.inner;

    const ex = b.x - a.x;
    const ez = b.z - a.z;
    const len = Math.hypot(ex, ez);
    if (len < 0.5) continue;

    const inNx = -(p0.outNormal.x + p1.outNormal.x) * 0.5;
    const inNz = -(p0.outNormal.z + p1.outNormal.z) * 0.5;
    const nLen = Math.hypot(inNx, inNz) || 1;
    const nx = inNx / nLen;
    const nz = inNz / nLen;

    const midX = (a.x + b.x) * 0.5;
    const midZ = (a.z + b.z) * 0.5;
    const edgeAngle = Math.atan2(ex, ez);
    const isCenterRed = false; // All 2F infield seats (including A1/A2/B1/B2) are blue

    // Green folding chairs along the concourse pillar edge (facing the field)
    if (i !== 14) {
      const chairCount = Math.max(2, Math.floor(len / 0.85));
      for (let c = 0; c < chairCount; c++) {
        const frac = (c + 0.5) / chairCount - 0.5;
        dummy.position.set(
          midX + nx * 0.25 + (ex / len) * (frac * (len - 1.1)),
          0.22,
          midZ + nz * 0.25 + (ez / len) * (frac * (len - 1.1))
        );
        dummy.rotation.set(0, edgeAngle + Math.PI / 2, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        if (gIdx < totalGreen) {
          greenSeats.setMatrixAt(gIdx++, dummy.matrix);
        }
      }
    }

    // 2F Lower Stepped Seating (18 rows: continuous vertex-matched risers so bend bays have ZERO gaps)
    const wallGreenMat = new THREE.MeshStandardMaterial({ color: 0x1b4d3e, roughness: 0.75, side: THREE.DoubleSide });
    for (let r = 0; r < tiers; r++) {
      const dist = 0.72 + r * tierDepth;
      const distBack = dist - tierDepth * 0.5;
      const distFront = dist + tierDepth * 0.5;
      const yPos = -0.25 - r * tierDrop;
      const stepW = Math.max(0.8, len - r * 0.08);

      const tA = { x: a.x - p0.outNormal.x * distBack, y: yPos, z: a.z - p0.outNormal.z * distBack };
      const tB = { x: b.x - p1.outNormal.x * distBack, y: yPos, z: b.z - p1.outNormal.z * distBack };
      const tC = { x: b.x - p1.outNormal.x * distFront, y: yPos, z: b.z - p1.outNormal.z * distFront };
      const tD = { x: a.x - p0.outNormal.x * distFront, y: yPos, z: a.z - p0.outNormal.z * distFront };

      // Seal the gap between the concourse floor edge (dist=0, y=0) and the top seating step (r=0)
      if (r === 0) {
        const edgeA = { x: a.x, y: -0.01, z: a.z };
        const edgeB = { x: b.x, y: -0.01, z: b.z };
        const dropA = { x: tA.x, y: -0.01, z: tA.z };
        const dropB = { x: tB.x, y: -0.01, z: tB.z };
        group.add(make3DQuad(edgeA, edgeB, dropB, dropA, riserMat));
        group.add(make3DQuad(dropA, dropB, tB, tA, riserMat));
      }

      // Top tread of step
      group.add(make3DQuad(tA, tB, tC, tD, riserMat));

      // Vertical riser face dropping to next step
      const rBotY = yPos - tierDrop;
      const rC = { x: tC.x, y: rBotY, z: tC.z };
      const rD = { x: tD.x, y: rBotY, z: tD.z };
      group.add(make3DQuad(tD, tC, rC, rD, riserMat));

      // Half-story vertical retaining wall below the lowest seating tier down to field level
      if (r === tiers - 1) {
        const fBotC = { x: tC.x, y: fieldY, z: tC.z };
        const fBotD = { x: tD.x, y: fieldY, z: tD.z };
        group.add(make3DQuad(tD, tC, fBotC, fBotD, wallGreenMat));
      }

      const rowFromField = (tiers - 1) - r; // 0 = Row 1 near field/cheering zone, 17 = Row 18 near concourse
      const seatCount = 10 + Math.ceil(rowFromField / 2);
      // 2-seat-wide aisles between every labeled pillar and its preceding pillar:
      // even bays (0,2,...,28) plus all consecutive outer bays past B5/A5 (i <= 5 or i >= 23)
      const hasAisle = i <= 5 || i >= 23 || i % 2 === 0;
      const aisleW = hasAisle ? 0.92 : 0;
      const usableW = Math.max(0.6, stepW - aisleW);
      const seatPitch = usableW / seatCount;
      const seatScaleX = Math.min(1.0, (seatPitch * 0.88) / 0.44);

      for (let s = 0; s < seatCount; s++) {
        let localSpan;
        if (hasAisle) {
          const leftCount = Math.floor(seatCount / 2);
          const rightCount = seatCount - leftCount;
          const halfSpan = (stepW - aisleW) * 0.5;
          if (s < leftCount) {
            localSpan = -stepW * 0.5 + ((s + 0.5) / leftCount) * halfSpan;
          } else {
            localSpan = aisleW * 0.5 + ((s - leftCount + 0.5) / rightCount) * halfSpan;
          }
        } else {
          const frac = (s + 0.5) / seatCount - 0.5;
          localSpan = frac * stepW;
        }
        const sx = midX + nx * dist + (ex / len) * localSpan;
        const sz = midZ + nz * dist + (ez / len) * localSpan;
        dummy.position.set(sx, yPos + 0.14, sz);
        dummy.rotation.set(0, edgeAngle + Math.PI / 2, 0);
        dummy.scale.set(seatScaleX, 0.88, 0.84);
        dummy.updateMatrix();

        if (isCenterRed && rIdx < totalRed) {
          redSeats.setMatrixAt(rIdx++, dummy.matrix);
        } else if (bIdx < totalBlue) {
          blueSeats.setMatrixAt(bIdx++, dummy.matrix);
        }
        if (r >= 1 && r <= 16 && i >= 2 && i <= 26 && (s + r * 2) % 4 !== 0) {
          fanSeatAnchors.push({ x: sx, y: yPos + 0.14, z: sz, rotY: edgeAngle + Math.PI / 2 });
        }
      }
    }

    // 3F Upper Seating Deck (L6..L15 [i <= 8] and R6..R15 [i >= 20])
    if (i <= 8 || i >= 20) {
      const inN0x = -p0.outNormal.x;
      const inN0z = -p0.outNormal.z;
      const inN1x = -p1.outNormal.x;
      const inN1z = -p1.outNormal.z;

      const backDist = -3.6;
      const frontDist = 4.0;
      const backY = 4.55;
      const frontY = 2.55;

      const p0Back = { x: p0.inner.x + inN0x * backDist, y: backY, z: p0.inner.z + inN0z * backDist };
      const p1Back = { x: p1.inner.x + inN1x * backDist, y: backY, z: p1.inner.z + inN1z * backDist };
      const p1Front = { x: p1.inner.x + inN1x * frontDist, y: frontY, z: p1.inner.z + inN1z * frontDist };
      const p0Front = { x: p0.inner.x + inN0x * frontDist, y: frontY, z: p0.inner.z + inN0z * frontDist };

      group.add(make3DQuad(p0Back, p1Back, p1Front, p0Front, deckUnderMat));

      // Vertical front fascia beam with 3F Ribbon LED Display (continuous left-to-right UVs across ~3 bays per repeat)
      const fasciaH = 0.65;
      const f0Top = { x: p0Front.x, y: frontY + fasciaH, z: p0Front.z };
      const f1Top = { x: p1Front.x, y: frontY + fasciaH, z: p1Front.z };
      const ribPositions = new Float32Array([
        p0Front.x, p0Front.y, p0Front.z,
        p1Front.x, p1Front.y, p1Front.z,
        f1Top.x, f1Top.y, f1Top.z,
        f0Top.x, f0Top.y, f0Top.z,
      ]);
      const uRight = -(i * 0.34);
      const uLeft = -((i + 1) * 0.34);
      const ribUvs = new Float32Array([uRight, 0, uLeft, 0, uLeft, 1, uRight, 1]);
      const ribGeo = new THREE.BufferGeometry();
      ribGeo.setAttribute('position', new THREE.BufferAttribute(ribPositions, 3));
      ribGeo.setAttribute('uv', new THREE.BufferAttribute(ribUvs, 2));
      ribGeo.setIndex([0, 3, 1, 1, 3, 2]);
      ribGeo.computeVertexNormals();
      group.add(new THREE.Mesh(ribGeo, ledRibbonMat));

      // 3 longitudinal steel purlins under the 3F soffit
      for (const pFrac of [0.22, 0.52, 0.82]) {
        const pDist = frontDist + pFrac * (backDist - frontDist);
        const pY = frontY + pFrac * (backY - frontY) - 0.12;
        const purlin = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 0.2, len + 0.1),
          strutMat
        );
        purlin.position.set(midX + nx * pDist, pY, midZ + nz * pDist);
        purlin.rotation.y = edgeAngle;
        group.add(purlin);
      }

      // Hanging broadcast TV monitors facing INTO the concourse (-nx, -nz)
      // Even bays keep paired left/right TVs; odd bays without TVs get 1 centered TV at the same height
      const tvDist = 2.0;
      const tvT = (frontDist - tvDist) / (frontDist - backDist);
      const tvY = frontY + tvT * (backY - frontY) - 0.45;
      const sideFracs = i % 2 === 0 ? [-0.28, 0.28] : [0];
      for (const sideFrac of sideFracs) {
        const tx = midX + nx * tvDist + (ex / len) * (len * sideFrac);
        const tz = midZ + nz * tvDist + (ez / len) * (len * sideFrac);
        const tvGroup = new THREE.Group();
        tvGroup.position.set(tx, tvY, tz);
        tvGroup.lookAt(tx - nx * 4, tvY - 0.8, tz - nz * 4);

        const tvBody = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.56, 0.08), tvFrameMat);
        tvBody.castShadow = false;
        tvBody.receiveShadow = false;
        tvGroup.add(tvBody);
        const tvScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.48), tvScreenMat);
        tvScreen.position.z = 0.045;
        tvScreen.castShadow = false;
        tvScreen.receiveShadow = false;
        tvGroup.add(tvScreen);
        group.add(tvGroup);
      }

      // 3F Upper molded seats lifted cleanly above the sloped deck
      const upperTiers = 6;
      for (let ur = 0; ur < upperTiers; ur++) {
        const tFrac = (ur + 0.5) / upperTiers;
        const uDist = (frontDist - 0.3) + tFrac * ((backDist + 0.4) - (frontDist - 0.3));
        const uY = frontY + tFrac * (backY - frontY) + 0.36;

        const seatCount = Math.max(1, Math.floor(len / 0.85));
        for (let s = 0; s < seatCount; s++) {
          const frac = (s + 0.5) / seatCount - 0.5;
          const sx = midX + nx * uDist + (ex / len) * (frac * len);
          const sz = midZ + nz * uDist + (ez / len) * (frac * len);
          dummy.position.set(sx, uY, sz);
          dummy.rotation.set(0, edgeAngle + Math.PI / 2, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          if (bIdx < totalBlue) {
            blueSeats.setMatrixAt(bIdx++, dummy.matrix);
          }
          upperFanSeatAnchors.push({ x: sx, y: uY + 0.14, z: sz, rotY: edgeAngle + Math.PI / 2 });
        }
      }
    }
  }

  // True 3-part I-Beam Diagonal Struts & Sloped Under-Deck Ribs + Bolted Gusset Plates
  for (let i = 0; i < PILLAR_PAIRS.length; i++) {
    if (i > 9 && i < 20) continue;

    const p = PILLAR_PAIRS[i];
    const inNx = -p.outNormal.x;
    const inNz = -p.outNormal.z;

    const startPt = new THREE.Vector3(p.inner.x, 0.45, p.inner.z);
    const endPt = new THREE.Vector3(p.inner.x + inNx * 3.6, 2.55, p.inner.z + inNz * 3.6);
    group.add(buildIBeam(startPt, endPt, 0.18, 0.22, strutMat, flangeMat));

    const ribStart = new THREE.Vector3(p.inner.x + inNx * -3.6, 4.42, p.inner.z + inNz * -3.6);
    const ribEnd = new THREE.Vector3(p.inner.x + inNx * 4.0, 2.42, p.inner.z + inNz * 4.0);
    group.add(buildIBeam(ribStart, ribEnd, 0.22, 0.32, strutMat, flangeMat));

    // Bolted gusset plate at the strut-to-rib junction
    const gusset = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.44, 0.52), flangeMat);
    gusset.position.copy(endPt);
    gusset.lookAt(ribStart);
    group.add(gusset);
  }

  const netGroup = new THREE.Group();
  group.add(netGroup);
  group.userData.netGroup = netGroup;

  // 3. Seamless Continuous Cheering Stage, Red Warning Track & Backstop Safety Netting
  const stageWallDist = 0.9 + (tiers - 1) * tierDepth + tierDepth * 0.5;
  const stageDepth = 2.4;
  const stageTopY = fieldY + 1.25;
  const trackDepth = 3.4;

  const wallPts = [];
  const stageFrontPts = [];
  const trackFrontPts = [];

  for (let i = 0; i < PILLAR_PAIRS.length; i++) {
    const p = PILLAR_PAIRS[i];
    // Smooth normal at center corners (14, 15) so offset polylines never cross over
    const prevN = i > 0 ? PILLAR_PAIRS[i - 1].outNormal : p.outNormal;
    const nextN = i < PILLAR_PAIRS.length - 1 ? PILLAR_PAIRS[i + 1].outNormal : p.outNormal;
    const avgNx = -(prevN.x + p.outNormal.x * 2 + nextN.x);
    const avgNz = -(prevN.z + p.outNormal.z * 2 + nextN.z);
    const avgLen = Math.hypot(avgNx, avgNz) || 1;
    const inNx = avgNx / avgLen;
    const inNz = avgNz / avgLen;
    const hasStage = i >= 4 && i <= 25;

    const wx = p.inner.x + inNx * stageWallDist;
    const wz = p.inner.z + inNz * stageWallDist;
    wallPts.push({ x: wx, z: wz });

    const sOff = hasStage ? stageDepth : 0;
    const sx = wx + inNx * sOff;
    const sz = wz + inNz * sOff;
    stageFrontPts.push({ x: sx, z: sz });

    trackFrontPts.push({ x: sx + inNx * trackDepth, z: sz + inNz * trackDepth });
  }

  const stageSideMat = new THREE.MeshStandardMaterial({ color: 0x2a241e, roughness: 0.85, side: THREE.DoubleSide });
  const netMat = new THREE.MeshBasicMaterial({
    color: 0x111418,
    map: createSafetyNetTexture(),
    transparent: true,
    opacity: 0.45,
    alphaTest: 0.02,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  for (let i = 0; i < PILLAR_PAIRS.length - 1; i++) {
    const w0 = wallPts[i];
    const w1 = wallPts[i + 1];
    const s0 = stageFrontPts[i];
    const s1 = stageFrontPts[i + 1];
    const t0 = trackFrontPts[i];
    const t1 = trackFrontPts[i + 1];

    // Continuous wooden cheering stage (bays 4..24)
    if (i >= 4 && i <= 24) {
      group.add(
        make3DQuad(
          { x: w0.x, y: stageTopY, z: w0.z },
          { x: w1.x, y: stageTopY, z: w1.z },
          { x: s1.x, y: stageTopY, z: s1.z },
          { x: s0.x, y: stageTopY, z: s0.z },
          stageMat
        )
      );
      group.add(
        make3DQuad(
          { x: s0.x, y: fieldY, z: s0.z },
          { x: s1.x, y: fieldY, z: s1.z },
          { x: s1.x, y: stageTopY, z: s1.z },
          { x: s0.x, y: stageTopY, z: s0.z },
          stageSideMat
        )
      );
      const railLen = Math.hypot(s1.x - s0.x, s1.z - s0.z);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, railLen + 0.05), stageRailMat);
      rail.position.set((s0.x + s1.x) * 0.5, stageTopY + 0.36, (s0.z + s1.z) * 0.5);
      rail.rotation.y = Math.atan2(s1.x - s0.x, s1.z - s0.z);
      group.add(rail);
    }

    // Continuous seamless red-brown warning track along the entire infield perimeter
    group.add(
      make3DQuad(
        { x: s0.x, y: fieldY + 0.03, z: s0.z },
        { x: s1.x, y: fieldY + 0.03, z: s1.z },
        { x: t1.x, y: fieldY + 0.03, z: t1.z },
        { x: t0.x, y: fieldY + 0.03, z: t0.z },
        warningTrackMat
      )
    );

    // Protective backstop safety netting rising from cheering stage (bays 7..21)
    if (i >= 7 && i <= 21) {
      const netTopY = 5.4;
      netGroup.add(
        make3DQuad(
          { x: s0.x, y: stageTopY + 0.72, z: s0.z },
          { x: s1.x, y: stageTopY + 0.72, z: s1.z },
          { x: s1.x, y: netTopY, z: s1.z },
          { x: s0.x, y: netTopY, z: s0.z },
          netMat
        )
      );
      const cLen = Math.hypot(s1.x - s0.x, s1.z - s0.z);
      const cable = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, cLen), stageRailMat);
      cable.position.set((s0.x + s1.x) * 0.5, netTopY, (s0.z + s1.z) * 0.5);
      cable.lookAt(s1.x, netTopY, s1.z);
      netGroup.add(cable);

      // Vertical tension cable at each panel boundary
      const vCableH = netTopY - (stageTopY + 0.72);
      const vCable = new THREE.Mesh(new THREE.BoxGeometry(0.03, vCableH, 0.03), stageRailMat);
      vCable.position.set(s0.x, stageTopY + 0.72 + vCableH * 0.5, s0.z);
      netGroup.add(vCable);
    }
  }

  // 4. Xinzhuang Castle Iconic Scalloped Arched Canopy Roof & Upper VIP/Press Box Facade (Photo 690c921a)
  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0x6b7d9c,
    emissive: new THREE.Color(0x16294d),
    emissiveIntensity: 0.04,
    roughness: 0.6,
    side: THREE.DoubleSide,
  });
  const canopyBayMats = [];
  group.userData.canopyBayMats = canopyBayMats;
  const canopySpotAnchors = [];
  group.userData.canopySpotAnchors = canopySpotAnchors;
  const vipWallMat = new THREE.MeshStandardMaterial({ color: 0x162033, roughness: 0.7 });
  const vipGlassMat = new THREE.MeshStandardMaterial({
    color: 0x0d1524,
    emissive: new THREE.Color(0x000000),
    emissiveIntensity: 0.0,
    roughness: 0.18,
    metalness: 0.3,
  });
  const bannerMat = new THREE.MeshStandardMaterial({ color: 0x142c5c, roughness: 0.45 });

  for (let i = 0; i < PILLAR_PAIRS.length - 1; i++) {
    const p0 = PILLAR_PAIRS[i];
    const p1 = PILLAR_PAIRS[i + 1];
    const a = p0.inner;
    const b = p1.inner;
    const ex = b.x - a.x;
    const ez = b.z - a.z;
    const len = Math.hypot(ex, ez);
    if (len < 0.5) continue;

    const inNx = -(p0.outNormal.x + p1.outNormal.x) * 0.5;
    const inNz = -(p0.outNormal.z + p1.outNormal.z) * 0.5;
    const nLen = Math.hypot(inNx, inNz) || 1;
    const nx = inNx / nLen;
    const nz = inNz / nLen;
    const midX = (a.x + b.x) * 0.5;
    const midZ = (a.z + b.z) * 0.5;
    const edgeAngle = Math.atan2(ex, ez);

    // Upper VIP / Press Box facade behind home plate & inner wings (i = 9..19)
    if (i >= 9 && i <= 19) {
      const vipWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.56, len + 0.1), vipWallMat);
      vipWall.position.set(midX - nx * 1.2, 6.82, midZ - nz * 1.2);
      vipWall.rotation.y = edgeAngle;
      group.add(vipWall);

      const vipWin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.5, len * 0.72), vipGlassMat);
      vipWin.position.set(midX - nx * 0.98, 6.7, midZ - nz * 0.98);
      vipWin.rotation.y = edgeAngle;
      group.add(vipWin);

      const banner = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.78, len + 0.1), bannerMat);
      banner.position.set(midX - nx * 0.9, 4.95, midZ - nz * 0.9);
      banner.rotation.y = edgeAngle;
      group.add(banner);
    }

    // Radial-tapered arched canopy vault (fan/trapezoid per bay so curved home-plate bays NEVER overlap!)
    if (i >= 1 && i <= 27) {
      const archR = len * 0.5;
      const cantLen = 8.0;
      const yBase = 10.05;
      const yFrontBase = 10.28;
      const yPeak = yBase + archR * 0.72;

      const dir0 = new THREE.Vector3(a.x - p0.outer.x, 0, a.z - p0.outer.z).normalize();
      const dir1 = new THREE.Vector3(b.x - p1.outer.x, 0, b.z - p1.outer.z).normalize();

      const vOut0 = new THREE.Vector3(p0.outer.x, yBase, p0.outer.z);
      const vOut1 = new THREE.Vector3(p1.outer.x, yBase, p1.outer.z);
      const vIn0 = new THREE.Vector3(a.x, yBase, a.z);
      const vIn1 = new THREE.Vector3(b.x, yBase, b.z);
      const vFront0 = new THREE.Vector3(a.x + dir0.x * cantLen, yFrontBase, a.z + dir0.z * cantLen);
      const vFront1 = new THREE.Vector3(b.x + dir1.x * cantLen, yFrontBase, b.z + dir1.z * cantLen);

      // Build seamless tapered arched mesh spanning vOut0..vOut1 -> vFront0..vFront1
      const uSegs = 10;
      const positions = [];
      const uvs = [];
      const indices = [];
      for (let row = 0; row <= 1; row++) {
        const edgeA = row === 0 ? vOut0 : vFront0;
        const edgeB = row === 0 ? vOut1 : vFront1;
        const baseH = row === 0 ? yBase : yFrontBase;
        for (let s = 0; s <= uSegs; s++) {
          const u = s / uSegs;
          const px = THREE.MathUtils.lerp(edgeA.x, edgeB.x, u);
          const pz = THREE.MathUtils.lerp(edgeA.z, edgeB.z, u);
          const py = baseH + Math.sin(u * Math.PI) * archR * 0.92;
          positions.push(px, py, pz);
          uvs.push(u, row);
        }
      }
      for (let s = 0; s < uSegs; s++) {
        const i0 = s;
        const i1 = s + 1;
        const i2 = uSegs + 1 + s;
        const i3 = uSegs + 2 + s;
        indices.push(i0, i2, i1, i1, i2, i3);
      }
      const archGeo = new THREE.BufferGeometry();
      archGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      archGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      archGeo.setIndex(indices);
      archGeo.computeVertexNormals();
      const bayCanopyMat = canopyMat.clone();
      canopyBayMats.push({ bayIdx: i, mat: bayCanopyMat });
      group.add(new THREE.Mesh(archGeo, bayCanopyMat));
      canopySpotAnchors.push({
        bayIdx: i,
        outMid: {
          x: (vOut0.x + vOut1.x) * 0.5,
          y: 10.18,
          z: (vOut0.z + vOut1.z) * 0.5,
        },
        frontMid: {
          x: (vFront0.x + vFront1.x) * 0.5,
          y: yFrontBase + archR * 0.72,
          z: (vFront0.z + vFront1.z) * 0.5,
        },
      });

      const addRoofBar = (vA, vB, w = 0.14, h = 0.16) => {
        const vec = new THREE.Vector3().subVectors(vB, vA);
        const bLen = vec.length();
        if (bLen < 0.05) return;
        const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, bLen), materials.steelMat);
        bar.position.copy(vA).addScaledVector(vec, 0.5);
        bar.lookAt(vB);
        group.add(bar);
      };

      // "米" shaped arched steel rib truss between inner & outer columns (Photo 4cbfa91f)
      const vCenter = new THREE.Vector3(
        (vIn0.x + vIn1.x + vOut0.x + vOut1.x) * 0.25,
        yPeak,
        (vIn0.z + vIn1.z + vOut0.z + vOut1.z) * 0.25
      );
      const vMidIn = new THREE.Vector3().addVectors(vIn0, vIn1).multiplyScalar(0.5).setY(yBase + archR * 0.92);
      const vMidOut = new THREE.Vector3().addVectors(vOut0, vOut1).multiplyScalar(0.5).setY(yBase + archR * 0.92);
      const vMid0 = new THREE.Vector3().addVectors(vIn0, vOut0).multiplyScalar(0.5);
      const vMid1 = new THREE.Vector3().addVectors(vIn1, vOut1).multiplyScalar(0.5);

      addRoofBar(vIn0, vCenter, 0.13, 0.15);
      addRoofBar(vCenter, vOut1, 0.13, 0.15);
      addRoofBar(vIn1, vCenter, 0.13, 0.15);
      addRoofBar(vCenter, vOut0, 0.13, 0.15);
      addRoofBar(vMid0, vCenter, 0.12, 0.14);
      addRoofBar(vCenter, vMid1, 0.12, 0.14);
      addRoofBar(vMidIn, vCenter, 0.12, 0.14);
      addRoofBar(vCenter, vMidOut, 0.12, 0.14);

      // "H" cantilever steel frame rotated 90 deg with arched front rib hugging the canopy curve (Photo b2992a54)
      const vMidFront = new THREE.Vector3().addVectors(vFront0, vFront1).multiplyScalar(0.5);
      vMidFront.y = yFrontBase + archR * 0.92;

      addRoofBar(vIn0, vIn1, 0.18, 0.24);
      addRoofBar(vMidIn, vMidFront, 0.2, 0.26);

      for (let s = 0; s < uSegs; s++) {
        const tA = s / uSegs;
        const tB = (s + 1) / uSegs;
        const pA = new THREE.Vector3().lerpVectors(vFront0, vFront1, tA);
        const pB = new THREE.Vector3().lerpVectors(vFront0, vFront1, tB);
        pA.y = yFrontBase + Math.sin(tA * Math.PI) * archR * 0.92;
        pB.y = yFrontBase + Math.sin(tB * Math.PI) * archR * 0.92;
        addRoofBar(pA, pB, 0.18, 0.24);
      }
    }

    // Continue BOTH inner & outer 0.75m x 0.75m concrete pillars straight upward + top steel cross-beam (Photo 3889647f)
    if (i >= 1 && i <= 28) {
      const pAngle = Math.atan2(p0.outer.x - p0.inner.x, p0.outer.z - p0.inner.z);
      const colMat = materials && materials.pillarPaintMat ? materials.pillarPaintMat : riserMat;
      for (const colPt of [a, p0.outer]) {
        const roofCol = new THREE.Mesh(new THREE.BoxGeometry(0.75, 5.9, 0.75), colMat);
        roofCol.position.set(colPt.x, 7.45, colPt.z);
        roofCol.rotation.y = pAngle;
        group.add(roofCol);
      }

      const spanVec = new THREE.Vector3(p0.outer.x - a.x, 0, p0.outer.z - a.z);
      const spanLen = spanVec.length();
      const topBeam = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.44, spanLen), materials.steelMat);
      topBeam.position.set((a.x + p0.outer.x) * 0.5, 10.1, (a.z + p0.outer.z) * 0.5);
      topBeam.rotation.y = pAngle;
      group.add(topBeam);
    }
  }

  // 5. Outfield Bleachers (left-field & right-field stepped concrete + blue seats behind the 96m wall)
  const outfieldStepMat = new THREE.MeshStandardMaterial({ color: 0xadb1b6, roughness: 0.88 });
  const outTiers = 8;
  for (const [aStart, aEnd] of [
    [-0.27 * Math.PI, -0.025 * Math.PI],
    [0.025 * Math.PI, 0.27 * Math.PI],
  ]) {
    const segs = 16;
    for (let r = 0; r < outTiers; r++) {
      const rad = 98.2 + r * 1.1;
      const yPos = fieldY + 3.8 + r * 0.48;
      for (let s = 0; s < segs; s++) {
        const a0 = aStart + (s / segs) * (aEnd - aStart);
        const a1 = aStart + ((s + 1) / segs) * (aEnd - aStart);
        const aMid = (a0 + a1) * 0.5;
        const chordW = rad * (a1 - a0) + 0.2;

        const oStep = new THREE.Mesh(new THREE.BoxGeometry(chordW, 0.48, 1.15), outfieldStepMat);
        oStep.position.set(Math.sin(aMid) * rad, yPos - 0.24, homeZ - Math.cos(aMid) * rad);
        oStep.rotation.y = -aMid;
        group.add(oStep);

        const seatsPerSeg = 3;
        for (let k = 0; k < seatsPerSeg; k++) {
          const sa = a0 + ((k + 0.5) / seatsPerSeg) * (a1 - a0);
          dummy.position.set(Math.sin(sa) * rad, yPos + 0.2, homeZ - Math.cos(sa) * rad);
          dummy.rotation.set(0, -sa, 0);
          dummy.updateMatrix();
          if (bIdx < totalBlue) {
            blueSeats.setMatrixAt(bIdx++, dummy.matrix);
          }
          outfieldLightAnchors.push({
            x: Math.sin(sa) * rad,
            y: yPos + 0.34,
            z: homeZ - Math.cos(sa) * rad,
            rotY: -sa,
          });
        }
      }
    }

    // Solid curved concrete enclosure closing the underside, rear, and ends of each outfield bleacher (Photo f9f301b4)
    const rearRad = 106.4;
    const topH = 3.8 + (outTiers - 1) * 0.48; // 7.16m above fieldY
    const underWallMat = new THREE.MeshStandardMaterial({ color: 0x3b414a, roughness: 0.9 });
    for (let s = 0; s < segs; s++) {
      const a0 = aStart + (s / segs) * (aEnd - aStart);
      const a1 = aStart + ((s + 1) / segs) * (aEnd - aStart);
      const aMid = (a0 + a1) * 0.5;
      const chordW = rearRad * (a1 - a0) + 0.35;
      const rearWall = new THREE.Mesh(new THREE.BoxGeometry(chordW, topH, 0.5), underWallMat);
      rearWall.position.set(Math.sin(aMid) * rearRad, fieldY + topH * 0.5, homeZ - Math.cos(aMid) * rearRad);
      rearWall.rotation.y = -aMid;
      group.add(rearWall);
    }
    // End-cap triangular/stepped side walls closing the hollow sides under the bleachers
    for (const endA of [aStart, aEnd]) {
      const capRadMid = (97.8 + rearRad) * 0.5;
      const capDepth = rearRad - 97.8;
      const capWall = new THREE.Mesh(new THREE.BoxGeometry(0.45, topH, capDepth), underWallMat);
      capWall.position.set(Math.sin(endA) * capRadMid, fieldY + topH * 0.5, homeZ - Math.cos(endA) * capRadMid);
      capWall.rotation.y = -endA;
      group.add(capWall);
    }
  }

  // 6. Open-air Rain Terrace (淋雨區) + Wire Fence + Outward-Curving Skybridge (Photo fecea91a)
  const bridgeMat = new THREE.MeshStandardMaterial({ color: 0xc8c5bc, roughness: 0.85, side: THREE.DoubleSide });
  const portalMat = new THREE.MeshStandardMaterial({ color: 0xe6e8ec, roughness: 0.65 });
  const fenceFrameMat = new THREE.MeshStandardMaterial({ color: 0x2f4538, roughness: 0.6, metalness: 0.35 });
  const fenceNetMat = new THREE.MeshBasicMaterial({
    color: 0x1d2b22,
    map: createSafetyNetTexture(),
    transparent: true,
    opacity: 0.65,
    alphaTest: 0.05,
    side: THREE.DoubleSide,
  });
  const bridgeRailMat = new THREE.MeshStandardMaterial({ color: 0xd0d5dd, roughness: 0.45, metalness: 0.5 });

  const tileTerraceMat = materials && materials.floorMat ? materials.floorMat.clone() : bridgeMat;
  tileTerraceMat.side = THREE.DoubleSide;

  const makePlanarTiledQuad = (a, b, c, d, y, mat) => {
    const uvScale = 1 / (STADIUM_LAYOUT.tileSize * 20);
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

    const geo = new THREE.BufferGeometry();
    geo.setAttribute(
      'position',
      new THREE.BufferAttribute(
        new Float32Array([a.x, y, a.z, b.x, y, b.z, c.x, y, c.z, d.x, y, d.z]),
        3
      )
    );
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([ua, va, ub, vb, uc, vc, ud, vd]), 2));
    geo.setIndex([0, 3, 1, 1, 3, 2]);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    return mesh;
  };

  // Helper: 5-bar horizontal metal railing with vertical posts
  const addMetalRailing = (ax, az, bx, bz, yBase = 0, height = 1.22, railCount = 5, mat = bridgeRailMat) => {
    const dx = bx - ax;
    const dz = bz - az;
    const len = Math.hypot(dx, dz);
    if (len < 0.05) return;

    const posts = Math.max(2, Math.ceil(len / 2.2) + 1);
    const postGeo = new THREE.BoxGeometry(0.055, height, 0.055);
    for (let i = 0; i < posts; i++) {
      const t = i / (posts - 1);
      const post = new THREE.Mesh(postGeo, mat);
      post.position.set(ax + dx * t, yBase + height * 0.5, az + dz * t);
      post.lookAt(bx, yBase + height * 0.5, bz);
      group.add(post);
    }

    const railGeo = new THREE.BoxGeometry(0.04, 0.04, len);
    for (let r = 1; r <= railCount; r++) {
      const ry = yBase + (height * r) / railCount;
      const rail = new THREE.Mesh(railGeo, mat);
      rail.position.set((ax + bx) * 0.5, ry, (az + bz) * 0.5);
      rail.lookAt(bx, ry, bz);
      group.add(rail);
    }
  };

  for (const cfg of [
    { pEnd: PILLAR_PAIRS[0], pPrev: PILLAR_PAIRS[1], outAngle: -0.27 * Math.PI, sign: -1 },
    { pEnd: PILLAR_PAIRS[PILLAR_PAIRS.length - 1], pPrev: PILLAR_PAIRS[PILLAR_PAIRS.length - 2], outAngle: 0.27 * Math.PI, sign: 1 },
  ]) {
    // Forward direction past the outermost pillar
    const fdx = cfg.pEnd.inner.x - cfg.pPrev.inner.x;
    const fdz = cfg.pEnd.inner.z - cfg.pPrev.inner.z;
    const fLen = Math.hypot(fdx, fdz) || 1;
    const fx = fdx / fLen;
    const fz = fdz / fLen;

    // Outward normal from inner to outer pillar
    const odx = cfg.pEnd.outer.x - cfg.pEnd.inner.x;
    const odz = cfg.pEnd.outer.z - cfg.pEnd.inner.z;
    const oLen = Math.hypot(odx, odz) || 1;
    const ox = odx / oLen;
    const oz = odz / oLen;

    // 6a. Outer concourse railing between 14 & 15 pillars (Photo 77ad61cb)
    addMetalRailing(cfg.pPrev.outer.x, cfg.pPrev.outer.z, cfg.pEnd.outer.x, cfg.pEnd.outer.z, 0, 1.25, 5);

    // 6a2. Exterior stairwell railing (48% from p13) + open mosaic-tiled outdoor walkway alongside 11–12 building (Photo 8d503949)
    const p12 = cfg.sign > 0 ? PILLAR_PAIRS[26] : PILLAR_PAIRS[3];
    const p13 = cfg.sign > 0 ? PILLAR_PAIRS[27] : PILLAR_PAIRS[2];
    const p14 = cfg.pPrev;
    if (p12 && p13) {
      const wStart = {
        x: p13.outer.x + (p12.outer.x - p13.outer.x) * 0.48,
        z: p13.outer.z + (p12.outer.z - p13.outer.z) * 0.48,
      };
      // Guard railing across the stairwell drop-off half (p13 -> wStart)
      addMetalRailing(p13.outer.x, p13.outer.z, wStart.x, wStart.z, 0, 1.25, 5);

      // Open mosaic-tiled outdoor walkway extending 8.5m outward from (wStart .. p12)
      const walkDepth = 8.5;
      const wOutA = { x: wStart.x + ox * walkDepth, z: wStart.z + oz * walkDepth };
      const wOutB = { x: p12.outer.x + ox * walkDepth, z: p12.outer.z + oz * walkDepth };
      group.add(
        makePlanarTiledQuad(
          { x: wStart.x, y: 0.001, z: wStart.z },
          { x: p12.outer.x, y: 0.001, z: p12.outer.z },
          { x: wOutB.x, y: 0.001, z: wOutB.z },
          { x: wOutA.x, y: 0.001, z: wOutA.z },
          0.001,
          tileTerraceMat
        )
      );
      // 5-bar railings along the stairwell edge and outer end of the walkway
      addMetalRailing(wStart.x, wStart.z, wOutA.x, wOutA.z, 0, 1.25, 5);
      addMetalRailing(wOutA.x, wOutA.z, wOutB.x, wOutB.z, 0, 1.25, 5);
    }

    // Green wire-mesh fence along the outer side of the 13–14 staircase bay + connect 5-bar railing to fence (Photo 58f85194)
    if (p13 && p14) {
      const fA = { x: p13.outer.x + ox * 2.2, z: p13.outer.z + oz * 2.2 };
      const fB = { x: p14.outer.x + ox * 2.2, z: p14.outer.z + oz * 2.2 };
      group.add(
        make3DQuad(
          { x: fA.x, y: 0, z: fA.z },
          { x: fB.x, y: 0, z: fB.z },
          { x: fB.x, y: 2.1, z: fB.z },
          { x: fA.x, y: 2.1, z: fA.z },
          fenceNetMat
        )
      );
      addMetalRailing(fA.x, fA.z, fB.x, fB.z, 0, 2.1, 3, fenceFrameMat);
      // Connect p13.outer railing out to the dark wire-mesh fence corner fA
      addMetalRailing(p13.outer.x, p13.outer.z, fA.x, fA.z, 0, 1.25, 5);
    }

    const terraceDepth = 5.8;
    const tIn = { x: cfg.pEnd.inner.x + fx * terraceDepth, z: cfg.pEnd.inner.z + fz * terraceDepth };
    const tOut = { x: cfg.pEnd.outer.x + fx * terraceDepth, z: cfg.pEnd.outer.z + fz * terraceDepth };

    // 6b. Infield Light Tower right outside the outer corner of the rain terrace & skybridge (Photo 22363e7b)
    const ltMidX = tOut.x + ox * 1.4 - fx * 0.4;
    const ltMidZ = tOut.z + oz * 1.4 - fz * 0.4;
    const ltH = 38;
    const ltMast = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.65, ltH, 10), towerPoleMat);
    ltMast.position.set(ltMidX, fieldY + ltH * 0.5, ltMidZ);
    group.add(ltMast);

    const ltHead = new THREE.Mesh(new THREE.BoxGeometry(6.4, 3.4, 0.75), sbFrameMat);
    ltHead.position.set(ltMidX, fieldY + ltH, ltMidZ);
    ltHead.lookAt(0, fieldY + 2, homeZ - 22);
    group.add(ltHead);

    const ltBulbs = new THREE.Mesh(new THREE.PlaneGeometry(5.9, 3.0), lightBankMat);
    ltBulbs.position.set(0, 0, 0.4);
    ltHead.add(ltBulbs);

    // Open-air mosaic-tiled rain terrace at y = 0
    group.add(
      make3DQuad(
        { x: cfg.pEnd.inner.x, y: 0.002, z: cfg.pEnd.inner.z },
        { x: tIn.x, y: 0.002, z: tIn.z },
        { x: tOut.x, y: 0.002, z: tOut.z },
        { x: cfg.pEnd.outer.x, y: 0.002, z: cfg.pEnd.outer.z },
        tileTerraceMat
      )
    );

    // 5-bar metal railing along the outer edge of the rain terrace (Photo 5857dfcd)
    addMetalRailing(cfg.pEnd.outer.x, cfg.pEnd.outer.z, tOut.x, tOut.z, 0, 1.25, 5);

    // Green wire-mesh fence along the field edge, outer edge, front partition, and inner enclosure
    const gStart = {
      x: tIn.x + (tOut.x - tIn.x) * 0.48,
      z: tIn.z + (tOut.z - tIn.z) * 0.48,
    };
    const cageBack = {
      x: gStart.x - fx * 2.4,
      z: gStart.z - fz * 2.4,
    };
    const cageSide = {
      x: tIn.x - fx * 2.4,
      z: tIn.z - fz * 2.4,
    };

    for (const [fa, fb] of [
      [cfg.pEnd.inner, tIn],
      [cfg.pEnd.outer, tOut],
      [tIn, gStart],
      [gStart, cageBack],
      [cageBack, cageSide],
    ]) {
      group.add(
        make3DQuad(
          { x: fa.x, y: 0, z: fa.z },
          { x: fb.x, y: 0, z: fb.z },
          { x: fb.x, y: 1.95, z: fb.z },
          { x: fa.x, y: 1.95, z: fa.z },
          fenceNetMat
        )
      );
      addMetalRailing(fa.x, fa.z, fb.x, fb.z, 0, 1.95, 3, fenceFrameMat);
    }

    // Open double wire-mesh gates (閘門) at the skybridge entrance (gStart -> tOut)
    const gateW = Math.hypot(tOut.x - gStart.x, tOut.z - gStart.z);
    const gateH = 2.0;
    const leafW = gateW * 0.42;

    // Gate top lintel frame
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, gateW), fenceFrameMat);
    lintel.position.set((gStart.x + tOut.x) * 0.5, gateH, (gStart.z + tOut.z) * 0.5);
    lintel.lookAt(tOut.x, gateH, tOut.z);
    group.add(lintel);

    for (const gSide of [
      { hinge: gStart, dirSign: 1, swingAngle: cfg.sign * 1.15 },
      { hinge: tOut, dirSign: -1, swingAngle: -cfg.sign * 1.15 },
    ]) {
      const leafGroup = new THREE.Group();
      leafGroup.position.set(gSide.hinge.x, 0, gSide.hinge.z);
      // Align local +Z along (tOut - gStart) * dirSign, then swing open toward the bridge
      leafGroup.lookAt(
        gSide.hinge.x + ox * gSide.dirSign,
        0,
        gSide.hinge.z + oz * gSide.dirSign
      );
      leafGroup.rotation.y += gSide.swingAngle;

      const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, gateH, 0.08), fenceFrameMat);
      post.position.set(0, gateH * 0.5, 0);
      leafGroup.add(post);

      const meshLeaf = new THREE.Mesh(new THREE.PlaneGeometry(leafW, gateH), fenceNetMat);
      meshLeaf.rotation.y = Math.PI * 0.5;
      meshLeaf.position.set(0, gateH * 0.5, leafW * 0.5);
      leafGroup.add(meshLeaf);

      const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, leafW), fenceFrameMat);
      topBar.position.set(0, gateH, leafW * 0.5);
      leafGroup.add(topBar);

      const midBar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, leafW), fenceFrameMat);
      midBar.position.set(0, gateH * 0.5, leafW * 0.5);
      leafGroup.add(midBar);

      const endPost = new THREE.Mesh(new THREE.BoxGeometry(0.06, gateH, 0.06), fenceFrameMat);
      endPost.position.set(0, gateH * 0.5, leafW);
      leafGroup.add(endPost);

      group.add(leafGroup);
    }

    // Outward-curving skybridge starting from the OUTER half of the rain terrace (y = 0)
    const startPt = {
      x: tIn.x + (tOut.x - tIn.x) * 0.74,
      z: tIn.z + (tOut.z - tIn.z) * 0.74,
    };
    const endPt = { x: Math.sin(cfg.outAngle) * 102, z: homeZ - Math.cos(cfg.outAngle) * 102 };
    // Curve OUTWARD (away from the field) around the outside of the yellow foul pole
    const ctrlPt = {
      x: (startPt.x + endPt.x) * 0.5 + cfg.sign * 11.0,
      z: (startPt.z + endPt.z) * 0.5 + 3.0,
    };

    const bridgeSegs = 6;
    const bridgeW = 3.2;
    const bridgeY = 0.0;
    const pts = [];
    for (let s = 0; s <= bridgeSegs; s++) {
      const t = s / bridgeSegs;
      const omt = 1 - t;
      pts.push({
        x: omt * omt * startPt.x + 2 * omt * t * ctrlPt.x + t * t * endPt.x,
        z: omt * omt * startPt.z + 2 * omt * t * ctrlPt.z + t * t * endPt.z,
      });
    }

    for (let s = 0; s < bridgeSegs; s++) {
      const a = pts[s];
      const b = pts[s + 1];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const len = Math.hypot(dx, dz) || 1;
      const nx = (-dz / len) * (bridgeW * 0.5);
      const nz = (dx / len) * (bridgeW * 0.5);

      group.add(
        make3DQuad(
          { x: a.x - nx, y: bridgeY, z: a.z - nz },
          { x: b.x - nx, y: bridgeY, z: b.z - nz },
          { x: b.x + nx, y: bridgeY, z: b.z + nz },
          { x: a.x + nx, y: bridgeY, z: a.z + nz },
          bridgeMat
        )
      );

      // 5-bar horizontal metal side railings along both sides of the bridge
      for (const rSide of [-1, 1]) {
        addMetalRailing(a.x + rSide * nx, a.z + rSide * nz, b.x + rSide * nx, b.z + rSide * nz, bridgeY, 1.2, 5);
      }

      // Thick white concrete portal frames (Photo fecea91a)
      if (s >= 1 && s <= 4) {
        const pIn = new THREE.Vector3(a.x - cfg.sign * nx, bridgeY, a.z - cfg.sign * nz);
        const pOut = new THREE.Vector3(a.x + cfg.sign * nx, bridgeY, a.z + cfg.sign * nz);
        const topIn = new THREE.Vector3(pIn.x, bridgeY + 3.1, pIn.z);
        const topOut = new THREE.Vector3(pOut.x, bridgeY + 3.7, pOut.z);

        for (const [pBot, pTop] of [[pIn, topIn], [pOut, topOut]]) {
          const col = new THREE.Mesh(new THREE.BoxGeometry(0.48, pTop.y - pBot.y, 0.48), portalMat);
          col.position.set(pBot.x, (pBot.y + pTop.y) * 0.5, pBot.z);
          group.add(col);
        }
        const topVec = new THREE.Vector3().subVectors(topOut, topIn);
        const topBeam = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.52, topVec.length() + 0.48), portalMat);
        topBeam.position.copy(topIn).addScaledVector(topVec, 0.5);
        topBeam.lookAt(topOut);
        group.add(topBeam);
      }
    }
  }

  blueSeats.count = bIdx;
  redSeats.count = rIdx;
  greenSeats.count = gIdx;
  group.add(blueSeats);
  group.add(redSeats);
  group.add(greenSeats);

  scene.add(group);
  return group;
}

/**
 * Builds a true 3-part steel I-beam (recessed web + top/bottom flanges) between pA and pB.
 */
function buildIBeam(pA, pB, width, height, webMat, flangeMat) {
  const beamGroup = new THREE.Group();
  const vec = new THREE.Vector3().subVectors(pB, pA);
  const len = vec.length();

  beamGroup.position.copy(pA).addScaledVector(vec, 0.5);
  beamGroup.lookAt(pB);

  const web = new THREE.Mesh(new THREE.BoxGeometry(width * 0.45, height * 0.82, len), webMat);
  beamGroup.add(web);

  const flangeGeo = new THREE.BoxGeometry(width, height * 0.14, len);
  const topFlange = new THREE.Mesh(flangeGeo, flangeMat);
  topFlange.position.y = height * 0.43;
  beamGroup.add(topFlange);

  const botFlange = new THREE.Mesh(flangeGeo, flangeMat);
  botFlange.position.y = -height * 0.43;
  beamGroup.add(botFlange);

  return beamGroup;
}

/**
 * Builds a molded stadium seat BufferGeometry (seat pan + angled backrest + leg support)
 * for crisp InstancedMesh rendering.
 */
function createMoldedSeatGeometry() {
  const parts = [
    // Seat pan
    { w: 0.44, h: 0.08, d: 0.42, x: 0, y: 0.0, z: 0.02, rx: 0 },
    // Angled backrest
    { w: 0.44, h: 0.42, d: 0.08, x: 0, y: 0.22, z: -0.17, rx: -0.16 },
    // Pedestal / leg support
    { w: 0.12, h: 0.24, d: 0.14, x: 0, y: -0.14, z: 0.0, rx: 0 },
  ];

  const positions = [];
  const normals = [];
  const indices = [];
  let vertexOffset = 0;

  for (const part of parts) {
    const g = new THREE.BoxGeometry(part.w, part.h, part.d);
    if (part.rx !== 0) g.rotateX(part.rx);
    g.translate(part.x, part.y, part.z);

    const pos = g.attributes.position.array;
    const norm = g.attributes.normal.array;
    const idx = g.index.array;

    for (let i = 0; i < pos.length; i++) positions.push(pos[i]);
    for (let i = 0; i < norm.length; i++) normals.push(norm[i]);
    for (let i = 0; i < idx.length; i++) indices.push(idx[i] + vertexOffset);

    vertexOffset += pos.length / 3;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  merged.setIndex(indices);
  return merged;
}

function make3DQuad(a, b, c, d, mat) {
  const positions = new Float32Array([
    a.x, a.y, a.z,
    b.x, b.y, b.z,
    c.x, c.y, c.z,
    d.x, d.y, d.z,
  ]);
  const uvs = new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]);
  const indices = [0, 3, 1, 1, 3, 2];

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  return new THREE.Mesh(geo, mat);
}
