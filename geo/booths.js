import * as THREE from 'three';
import { PILLAR_PAIRS } from './layout.js';
import { createOverheadSignTexture, createB6StairSignTexture, createEntranceGateSignTexture, createGuardiansPillarTexture } from '../posters.js';
import { createWoodPlankTexture } from '../art/textures.js';

/**
 * Builds the recessed shop booth structure in front of the outer staircases
 * (Right 14-15 [bay 28] and symmetric Left 14-15 [bay 0]),
 * with blank placeholder signboards and circular side lightboxes.
 */
export function buildBooths(scene, materials) {
  const group = new THREE.Group();

  const whiteTileWallMat = new THREE.MeshStandardMaterial({
    map: createSmallTileWallTexture('#d4d5d0'),
    roughness: 0.72,
  });

  const awningMat = new THREE.MeshStandardMaterial({
    color: 0x262930,
    roughness: 0.8,
  });

  const counterTopMat = new THREE.MeshStandardMaterial({
    color: 0xebe9e2,
    roughness: 0.35,
  });

  const counterBaseMat = new THREE.MeshStandardMaterial({
    color: 0x1d2026,
    roughness: 0.65,
  });

  const steelDoorMat = new THREE.MeshStandardMaterial({
    color: 0x9aa1a8,
    roughness: 0.32,
    metalness: 0.78,
  });

  const menuGlowMat = new THREE.MeshStandardMaterial({
    color: 0xe8dcc2,
    emissive: new THREE.Color(0xffe4a8),
    emissiveIntensity: 0.28,
    roughness: 0.35,
  });

  const menuOffMat = new THREE.MeshStandardMaterial({
    color: 0x1a1e26,
    roughness: 0.55,
  });

  const tvFrameMat = new THREE.MeshStandardMaterial({ color: 0x1e222a, roughness: 0.45, metalness: 0.4 });
  const tvScreenMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  group.userData.boothTvScreenMat = tvScreenMat;

  const signBlankMat = new THREE.MeshStandardMaterial({
    color: 0x22262e,
    roughness: 0.5,
  });

  const roundLightMat = new THREE.MeshStandardMaterial({
    color: 0xdbe2ec,
    emissive: new THREE.Color(0xe2e8f0),
    emissiveIntensity: 0.24,
    roughness: 0.35,
  });

  const roundDimMat = new THREE.MeshStandardMaterial({
    color: 0x7c8696,
    emissive: new THREE.Color(0x94a3b8),
    emissiveIntensity: 0.12,
    roughness: 0.4,
  });

  // Shared 2000x2000 kanban.webp Texture Atlas (single GPU image, sliced via UV repeat/offset)
  const kanbanTextures = [];
  const kanbanBaseTex = new THREE.TextureLoader().load(
    `${import.meta.env.BASE_URL}assets/kanban.webp`,
    (loaded) => {
      loaded.colorSpace = THREE.SRGBColorSpace;
      loaded.wrapS = THREE.ClampToEdgeWrapping;
      loaded.wrapT = THREE.ClampToEdgeWrapping;
      loaded.generateMipmaps = false;
      loaded.minFilter = THREE.LinearFilter;
      loaded.magFilter = THREE.LinearFilter;
      for (const kt of kanbanTextures) {
        kt.image = loaded.image;
        kt.generateMipmaps = false;
        kt.minFilter = THREE.LinearFilter;
        kt.magFilter = THREE.LinearFilter;
        kt.needsUpdate = true;
      }
    }
  );
  kanbanBaseTex.colorSpace = THREE.SRGBColorSpace;
  kanbanBaseTex.generateMipmaps = false;
  kanbanBaseTex.minFilter = THREE.LinearFilter;
  kanbanBaseTex.magFilter = THREE.LinearFilter;

  function makeKanbanMat(u, v, w, h) {
    const t = kanbanBaseTex.clone();
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.ClampToEdgeWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    t.generateMipmaps = false;
    t.minFilter = THREE.LinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.repeat.set(w, h);
    t.offset.set(u, v);
    t.needsUpdate = true;
    kanbanTextures.push(t);
    return new THREE.MeshBasicMaterial({ map: t, color: 0xd8dee9 });
  }

  const ROW_H = 1 / 15;
  const rectCrop = (col, row) => {
    if (col === 0 && row === 2) {
      // 起飛雞 訂餐/取餐: slightly higher top boundary so "訂" & Korean header are never clipped
      return { u: 0.003, v: 1 - 3 * ROW_H + 0.001, w: 0.306, h: ROW_H - 0.0022 };
    }
    if (col === 0 && row === 3) {
      // 悍美樂: shifted down slightly to drop top red border & show full bottom "悍美樂" text
      return { u: 0.003, v: 1 - 4 * ROW_H - 0.0035, w: 0.306, h: ROW_H - 0.0055 };
    }
    const padTop = 0.0048;
    const padBot = row === 10 ? 0.0002 : row === 7 ? 0.0008 : 0.0025;
    return {
      u: col === 0 ? 0.003 : 0.316,
      v: 1 - (row + 1) * ROW_H + padBot - 0.0012,
      w: 0.306,
      h: ROW_H - padTop - padBot,
    };
  };

  // Far-right 13x 1:1 logo column (x = 1868..2000, y = 294..2000 in 2000x2000 kanban.webp; idx 12 = Beard Chen Santa)
  const RIGHT_SQ_TOP = 294 / 2000;
  const RIGHT_SQ_H = (2000 - 294) / 13 / 2000;
  const RIGHT_SQ_W = 132 / 2000;
  const rightLogoCrop = (idx) => ({
    u: 1 - RIGHT_SQ_W + 0.003,
    v: 1 - (RIGHT_SQ_TOP + (idx + 1) * RIGHT_SQ_H) + 0.003,
    w: RIGHT_SQ_W - 0.006,
    h: RIGHT_SQ_H - 0.006,
  });

  const SHOP_KANBAN_CONFIG = {
    25: { upper: rectCrop(0, 3), lower: rectCrop(0, 3), lowerBg: 0x022964, logo: rightLogoCrop(2) }, // 悍美樂
    8:  { upper: rectCrop(0, 7), lower: rectCrop(0, 8), lowerBg: 0xe94446, logo: rightLogoCrop(6) }, // 三壘邊烤肉飯
    20: { upper: rectCrop(0, 13), lower: rectCrop(0, 13), lowerBg: 0x28262e, logo: rightLogoCrop(11), isBeardChen: true }, // 鬍鬚陳
    3:  { upper: rectCrop(0, 9), lower: rectCrop(0, 9), lowerBg: 0xba141a, logo: rightLogoCrop(7) }, // SMALL BURGER
    18: { upper: rectCrop(0, 6), lower: rectCrop(0, 6), lowerBg: 0xe62e49, logo: rightLogoCrop(5) }, // COMEBACK
    10: { upper: rectCrop(0, 11), lower: rectCrop(0, 11), lowerBg: 0x0a1c3f, logo: rightLogoCrop(9) }, // 悍家 KANYA (與紅中滿互換)
  };

  const KIOSK_KANBAN_CONFIG = {
    21: { upper: rectCrop(0, 0), lower: rectCrop(0, 1), logo: rightLogoCrop(1) }, // 起飛雞 (上:黑底 / 下:紅底)
    24: { rect: rectCrop(0, 4), logo: rightLogoCrop(3) },  // Win's 贏事
    27: { rect: rectCrop(0, 5), logo: rightLogoCrop(4) },  // 爭先 RUN RUN
    7:  { rect: rectCrop(0, 10), logo: rightLogoCrop(8) }, // 紅中滿 紅心雞蛋糕 (與悍家互換)
    4:  { rect: rectCrop(0, 12), logo: rightLogoCrop(10) },// 續投香香雞
    1:  { rect: rectCrop(1, 0), logo: rightLogoCrop(0) },  // 樂投樂 -XinZhuangPark-
  };

  const beardChenNormalRectMat = makeKanbanMat(...Object.values(rectCrop(0, 13)));
  const beardChenSantaRectMat = makeKanbanMat(...Object.values(rectCrop(0, 14)));
  const beardChenNormalLogoMat = makeKanbanMat(...Object.values(rightLogoCrop(11)));
  const beardChenSantaLogoMat = makeKanbanMat(...Object.values(rightLogoCrop(12)));
  const beardChenRectMeshes = [];
  const beardChenLogoMeshes = [];
  const circleLightboxEntries = [];
  const storeOpenEntries = [];
  group.userData.circleLightboxEntries = circleLightboxEntries;
  group.userData.storeOpenEntries = storeOpenEntries;

  group.userData.setBeardChenSanta = (isSanta) => {
    for (const m of beardChenRectMeshes) {
      m.material = isSanta ? beardChenSantaRectMat : beardChenNormalRectMat;
    }
    for (const m of beardChenLogoMeshes) {
      m.material = isSanta ? beardChenSantaLogoMat : beardChenNormalLogoMat;
    }
  };

  // 1. Home-plate Grand Entrance & Elevator Core (bays 13-15, 左2..左1..右1..右2)
  group.add(
    createHomePlateEntrance(
      PILLAR_PAIRS[13],
      PILLAR_PAIRS[14],
      PILLAR_PAIRS[15],
      PILLAR_PAIRS[16],
      materials
    )
  );

  // 2. Information Desk (服務台) between 左2 and 左3 (bay 12, matching Photos ae83518a / b64e3081)
  const infoDesk = createInfoDesk(PILLAR_PAIRS[12], PILLAR_PAIRS[13], counterTopMat, materials, tvFrameMat, tvScreenMat);
  group.add(infoDesk);
  group.userData.serviceDeskAnchor = infoDesk.userData.serviceDeskAnchor;
  group.userData.infoSignMats = infoDesk.userData.infoSignMats;

  // 3. Taipei Fubon Bank ATM + Corridor + Folding Tables between 右2 and 右3 (bay 16, Photo 48abd54f)
  group.add(createRight23Bay(PILLAR_PAIRS[16], PILLAR_PAIRS[17], materials));

  // 3b. G STORE flagship shop on 1st-base front section (右3-右4, bay 17)
  group.add(createGStore(PILLAR_PAIRS[17], PILLAR_PAIRS[18], whiteTileWallMat, steelDoorMat));

  // 4. Recessed shop booths at:
  //    - bay 25 (右11-12) & symmetric bay 3 (左11-12)
  //    - bay 18 (右4-5, front 1st-base booth 10)
  //    - bay 8 (左6-7), bay 10 (左4-5), bay 20 (右6-7)
  for (const bayIdx of [25, 3, 18, 8, 10, 20]) {
    const p0 = PILLAR_PAIRS[bayIdx];
    const p1 = PILLAR_PAIRS[bayIdx + 1];
    if (!p0 || !p1) continue;

    // Leave only 1 shop per wing dimly lit (bay 10 on Left, bay 20 on Right) for an eerie after-hours feel
    const isDimlyLit = bayIdx === 10 || bayIdx === 20;
    // Place each shop's pillar signboard on the pillar NOT occupied by an adjacent under-stair kiosk
    const useP1 = bayIdx === 8 || bayIdx === 25;
    const shopCfg = SHOP_KANBAN_CONFIG[bayIdx];
    const booth = createRecessedShopBooth(p0, p1, {
      whiteTileWallMat,
      awningMat,
      counterTopMat,
      counterBaseMat,
      steelDoorMat,
      menuGlowMat: isDimlyLit ? menuGlowMat : menuOffMat,
      signBlankMat,
      roundLightMat: signBlankMat,
      concreteMat: materials.concreteMat,
      steelMat: materials.steelMat,
      tvFrameMat,
      tvScreenMat,
      shopLightIntensity: isDimlyLit ? 1.15 : 0,
      kanbanUpperMat: shopCfg
        ? shopCfg.isBeardChen
          ? beardChenNormalRectMat
          : makeKanbanMat(shopCfg.upper.u, shopCfg.upper.v, shopCfg.upper.w, shopCfg.upper.h)
        : null,
      kanbanLowerMat: shopCfg
        ? shopCfg.isBeardChen
          ? beardChenNormalRectMat
          : makeKanbanMat(shopCfg.lower.u, shopCfg.lower.v, shopCfg.lower.w, shopCfg.lower.h)
        : null,
      kanbanLowerBgColor: shopCfg ? shopCfg.lowerBg : 0x1a1e26,
      kanbanLogoMat: shopCfg
        ? shopCfg.isBeardChen
          ? beardChenNormalLogoMat
          : makeKanbanMat(shopCfg.logo.u, shopCfg.logo.v, shopCfg.logo.w, shopCfg.logo.h)
        : null,
      onBeardChenMeshes: shopCfg?.isBeardChen
        ? (rectMs, logoMs) => {
            beardChenRectMeshes.push(...rectMs);
            beardChenLogoMeshes.push(...logoMs);
          }
        : null,
      onCircleCaps: (caps, origMat) => {
        if (caps.length > 0 && origMat) circleLightboxEntries.push({ bayIdx, caps, origMat });
      },
      onStoreOpenHooks: (entry) => {
        storeOpenEntries.push({ bayIdx, ...entry });
      },
    }, useP1);
    group.add(booth);
  }

  // 5. Stripe material shared with recessed gate bays
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xd4a992, roughness: 0.68 });

  // 5a. Fubon Guardians Coin-Operated Lockers (投幣式置物櫃) at 左3-左4 (bay 11, Photo b76c2e51)
  group.add(createLockerBank(PILLAR_PAIRS[11], PILLAR_PAIRS[12], materials));

  // 5b. Recessed exterior gate bays at 右5-右6 (bay 19) & 左5-左6 (bay 9) with Fubon blue header + roll-up grille (Photo 83475fd8)
  for (const bayIdx of [19, 9]) {
    const p0 = PILLAR_PAIRS[bayIdx];
    const p1 = PILLAR_PAIRS[bayIdx + 1];
    if (!p0 || !p1) continue;
    group.add(createRecessedGateBay(p0, p1, { whiteTileWallMat, stripeMat, materials }));
  }

  // Unified black & walnut under-stair kiosk style placed under ALL 6 staircases:
  // R7-8 (21), R10-11 (24), R13-14 (27) & L7-8 (7), L10-11 (4), L13-14 (1)
  const walnutMat = new THREE.MeshStandardMaterial({
    map: createWoodPlankTexture(),
    roughness: 0.72,
  });
  const blackSteelMat = new THREE.MeshStandardMaterial({ color: 0x1a1d23, roughness: 0.45, metalness: 0.5 });

  for (const cfg of [
    { bayIdx: 21, stairDir: -1, signLeft: '← D1-13', signRight: '↑ 洗手間 / A1-13', anchorT: 0.28 },
    { bayIdx: 24, stairDir: 1, signLeft: '← D1-13', signRight: '↑ A1-13 · B1-7 · C', anchorT: 0.72 },
    { bayIdx: 27, stairDir: 1, signLeft: '← D1-13', signRight: '↑ 出口 / 往 3F →', anchorT: 0.72 },
    { bayIdx: 7, stairDir: 1, signLeft: '← 洗手間 / C1-13', signRight: 'A1-13 · B1-7 →', anchorT: 0.72 },
    { bayIdx: 4, stairDir: -1, signLeft: '← C1-13', signRight: '↑ A1-13 · B1-7 · D', anchorT: 0.28 },
    { bayIdx: 1, stairDir: -1, signLeft: '← 出口 / 往 3F', signRight: 'C1-13 →', anchorT: 0.28 },
  ]) {
    const p0 = PILLAR_PAIRS[cfg.bayIdx];
    const p1 = PILLAR_PAIRS[cfg.bayIdx + 1];
    if (!p0 || !p1) continue;

    const kioskCfg = KIOSK_KANBAN_CONFIG[cfg.bayIdx];
    const kUpper = kioskCfg ? kioskCfg.upper || kioskCfg.rect : null;
    const kLower = kioskCfg ? kioskCfg.lower || kioskCfg.rect : null;
    group.add(
      createUnderStairKiosk(p0, p1, cfg.anchorT, cfg.stairDir, {
        counterBaseMat,
        walnutMat,
        awningMat,
        blackSteelMat,
        roundLightMat: signBlankMat,
        kanbanRectMat: kUpper ? makeKanbanMat(kUpper.u, kUpper.v, kUpper.w, kUpper.h) : null,
        kanbanLowerMat: kLower ? makeKanbanMat(kLower.u, kLower.v, kLower.w, kLower.h) : null,
        kanbanLogoMat: kioskCfg
          ? makeKanbanMat(kioskCfg.logo.u, kioskCfg.logo.v, kioskCfg.logo.w, kioskCfg.logo.h)
          : null,
        onCircleCaps: (caps, origMat) => {
          if (caps.length > 0 && origMat) circleLightboxEntries.push({ bayIdx: cfg.bayIdx, caps, origMat });
        },
      })
    );

    if (cfg.bayIdx === 24) {
      const outMat = new THREE.MeshBasicMaterial({ map: createB6StairSignTexture(false) });
      const homeMat = new THREE.MeshBasicMaterial({ map: createB6StairSignTexture(true) });
      const edgeMat = new THREE.MeshBasicMaterial({ color: 0x132a57 });
      const mid = {
        x: (p0.inner.x + p0.outer.x) * 0.5,
        z: (p0.inner.z + p0.outer.z) * 0.5,
      };
      const beamAngle = Math.atan2(p0.outer.x - p0.inner.x, p0.outer.z - p0.inner.z);
      const lx = Math.cos(beamAngle);
      const lz = -Math.sin(beamAngle);
      const toHomeX = PILLAR_PAIRS[14].outer.x - p0.outer.x;
      const toHomeZ = PILLAR_PAIRS[14].outer.z - p0.outer.z;
      const plusXFacesHome = lx * toHomeX + lz * toHomeZ >= 0;

      const dirSign = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.52, 3.8),
        [
          plusXFacesHome ? outMat : homeMat,
          plusXFacesHome ? homeMat : outMat,
          edgeMat,
          edgeMat,
          edgeMat,
          edgeMat,
        ]
      );
      dirSign.position.set(mid.x, 3.65, mid.z);
      dirSign.rotation.y = beamAngle;
      group.add(dirSign);
    }
  }

  scene.add(group);
  return group;
}

function createUnderStairKiosk(p0, p1, anchorT, stairDir, mats) {
  const kGroup = new THREE.Group();
  const outNx = (p0.outNormal.x + p1.outNormal.x) * 0.5;
  const outNz = (p0.outNormal.z + p1.outNormal.z) * 0.5;
  const nLen = Math.hypot(outNx, outNz) || 1;
  const nx = outNx / nLen;
  const nz = outNz / nLen;

  // Match exact staircase origin (bay midpoint, +1.05m outward) & runLen from geo/stairs.js
  const outOffset = 1.05 / 7.56;
  const aOut = {
    x: p0.inner.x + (p0.outer.x - p0.inner.x) * (1 + outOffset),
    z: p0.inner.z + (p0.outer.z - p0.inner.z) * (1 + outOffset),
  };
  const bOut = {
    x: p1.inner.x + (p1.outer.x - p1.inner.x) * (1 + outOffset),
    z: p1.inner.z + (p1.outer.z - p1.inner.z) * (1 + outOffset),
  };

  const bayMidX = (aOut.x + bOut.x) * 0.5;
  const bayMidZ = (aOut.z + bOut.z) * 0.5;
  const baySpan = Math.hypot(bOut.x - aOut.x, bOut.z - aOut.z);
  const runLen = Math.min(5.4, baySpan - 1.6);
  const totalRise = 2.95;

  kGroup.position.set(bayMidX, 0, bayMidZ);
  kGroup.lookAt(bayMidX - nx * 5, 0, bayMidZ - nz * 5);

  // Determine which local X direction (+1 or -1) points toward the top of the stairs
  const topEdge = stairDir > 0 ? p1.outer : p0.outer;
  const localXAxisX = -nz;
  const localXAxisZ = nx;
  const dotTop = (topEdge.x - bayMidX) * localXAxisX + (topEdge.z - bayMidZ) * localXAxisZ;
  const topSign = dotTop >= 0 ? 1 : -1;

  // Exact stair coordinates along local X:
  // s = +topSign * (runLen/2) is top of stairs (y = totalRise)
  // s = -topSign * (runLen/2) is exact foot of stairs (y = 0)
  const sFoot = -topSign * (runLen * 0.5);
  const sTop = topSign * (runLen * 0.5);
  const baseH = 0.88;
  const yAwning = 2.3;

  const sKnee = sFoot + topSign * ((baseH / totalRise) * runLen);
  const sMeet = sFoot + topSign * ((yAwning / totalRise) * runLen);
  // Extend booth & counter all the way to the adjacent pillar (Photo d8d2763b)
  const sOuterEnd = topSign * Math.max(runLen * 0.5 + 0.75, baySpan * 0.5 - 0.36);

  const w = Math.abs(sOuterEnd - sMeet);
  const d = 1.85;
  const counterD = 0.62; // Half-depth front counter leaving standing workspace behind it
  const frontCounterZ = d * 0.5 - counterD * 0.5;
  const bodyCenter = (sOuterEnd + sMeet) * 0.5;

  // Matte black lower front counter body (half-depth so staff can stand behind it)
  const base = new THREE.Mesh(new THREE.BoxGeometry(w, baseH, counterD), mats.counterBaseMat);
  base.position.set(bodyCenter, baseH / 2, frontCounterZ);
  kGroup.add(base);

  // Extended horizontal + sloped matte-black skirt matching exact stair foot & slope
  const skirtShape = new THREE.Shape();
  skirtShape.moveTo(sMeet, 0);
  skirtShape.lineTo(sFoot, 0);
  skirtShape.lineTo(sKnee, baseH);
  skirtShape.lineTo(sMeet, baseH);
  skirtShape.closePath();

  const skirtGeo = new THREE.ExtrudeGeometry(skirtShape, { depth: counterD, bevelEnabled: false });
  skirtGeo.translate(0, 0, frontCounterZ - counterD * 0.5);
  const skirtMesh = new THREE.Mesh(skirtGeo, mats.counterBaseMat);
  kGroup.add(skirtMesh);

  // Dense vertical black metal slats + dark solid backing triangle (blocks see-through)
  const slatCount = 26;
  for (let s = 1; s < slatCount; s++) {
    const frac = s / slatCount;
    const sx = sMeet + (sKnee - sMeet) * frac;
    const yTop = yAwning * (1 - frac) + baseH * frac;
    const slatH = Math.max(0.08, yTop - baseH);
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.035, slatH, 0.035), mats.blackSteelMat);
    slat.position.set(sx, baseH + slatH * 0.5, d * 0.48);
    kGroup.add(slat);
  }

  const triShape = new THREE.Shape();
  triShape.moveTo(sMeet, baseH);
  triShape.lineTo(sKnee, baseH);
  triShape.lineTo(sMeet, yAwning);
  triShape.closePath();
  const triBack = new THREE.Mesh(
    new THREE.ShapeGeometry(triShape),
    new THREE.MeshStandardMaterial({ color: 0x101216, roughness: 0.9, side: THREE.DoubleSide })
  );
  triBack.position.set(0, 0, d * 0.44);
  kGroup.add(triBack);

  // Warm walnut wood front counter rim (staff stand behind it in front of backPanel)
  const counter = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.24, counterD + 0.08), mats.walnutMat);
  counter.position.set(bodyCenter, baseH + 0.12, frontCounterZ);
  kGroup.add(counter);

  const backPanel = new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, 2.35, 0.08), mats.walnutMat);
  backPanel.position.set(bodyCenter, 1.175, -d * 0.46);
  kGroup.add(backPanel);

  // Stair-side vertical wood divider wall closing off the view under the stairs (Photo 789b0648)
  const sideWoodWall = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.35, d - 0.1), mats.walnutMat);
  sideWoodWall.position.set(sMeet - topSign * 0.05, 1.175, 0);
  kGroup.add(sideWoodWall);

  // Thin black steel corner posts supporting the canopy
  const postGeo = new THREE.BoxGeometry(0.05, 1.35, 0.05);
  for (const px of [bodyCenter - w * 0.46, bodyCenter + w * 0.46]) {
    const post = new THREE.Mesh(postGeo, mats.blackSteelMat);
    post.position.set(px, baseH + 0.24 + 0.67, d * 0.46);
    kGroup.add(post);
  }

  // Black fabric awning canopy stopping cleanly at sMeet
  const canopyTop = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, 0.08, d + 0.25), mats.awningMat);
  canopyTop.position.set(bodyCenter, 2.45, 0.06);
  canopyTop.rotation.x = 0.15;
  kGroup.add(canopyTop);

  const fascia = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, 0.32, 0.06), mats.awningMat);
  fascia.position.set(bodyCenter, 2.32, d * 0.5 + 0.12);
  kGroup.add(fascia);

  if (mats.kanbanRectMat) {
    const signW = Math.min(w - 0.14, 2.08);
    const signH = signW / 4.62; // preserve exact kanban cell aspect ratio
    const kSign = new THREE.Mesh(new THREE.PlaneGeometry(signW, signH), mats.kanbanRectMat);
    kSign.position.set(bodyCenter, 2.28, d * 0.5 + 0.22);
    kSign.castShadow = false;
    kSign.receiveShadow = false;
    kGroup.add(kSign);

    // Lower front counter sub-signboard on the kiosk base
    const kLowerSign = new THREE.Mesh(
      new THREE.PlaneGeometry(signW, signH),
      mats.kanbanLowerMat || mats.kanbanRectMat
    );
    kLowerSign.position.set(bodyCenter, baseH * 0.52, frontCounterZ + counterD * 0.5 + 0.006);
    kLowerSign.castShadow = false;
    kLowerSign.receiveShadow = false;
    kGroup.add(kLowerSign);
  }

  // Circular glowing lightbox mounted on the closest outer pillar (z = +1.05), projecting into concourse (+Z)
  const nearPillarX = topSign * (baySpan * 0.5);
  const nearPillarZ = 1.05;
  const kioskBracket = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.12, 0.22),
    mats.blackSteelMat
  );
  kioskBracket.position.set(nearPillarX, 2.45, nearPillarZ + 0.48);
  kGroup.add(kioskBracket);

  const roundSign = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.1, 24), mats.roundLightMat);
  roundSign.rotation.z = Math.PI / 2;
  roundSign.position.set(nearPillarX, 2.45, nearPillarZ + 0.78);
  roundSign.castShadow = false;
  kGroup.add(roundSign);

  if (mats.kanbanLogoMat) {
    const capGeo = new THREE.CircleGeometry(0.255, 24);
    const kCaps = [];
    for (const sSide of [-1, 1]) {
      const cap = new THREE.Mesh(capGeo, mats.kanbanLogoMat);
      cap.rotation.y = sSide > 0 ? Math.PI / 2 : -Math.PI / 2;
      cap.position.set(nearPillarX + sSide * 0.053, 2.45, nearPillarZ + 0.78);
      cap.castShadow = false;
      cap.receiveShadow = false;
      kGroup.add(cap);
      kCaps.push(cap);
    }
    mats.onCircleCaps?.(kCaps, mats.kanbanLogoMat);
  }

  return kGroup;
}

function createRecessedShopBooth(p0, p1, mats, useP1 = false) {
  const boothGroup = new THREE.Group();

  const dx = p1.outer.x - p0.outer.x;
  const dz = p1.outer.z - p0.outer.z;
  const bayLen = Math.hypot(dx, dz);
  const angle = Math.atan2(dx, dz);

  // Center of outer bay edge
  const midX = (p0.outer.x + p1.outer.x) * 0.5;
  const midZ = (p0.outer.z + p1.outer.z) * 0.5;

  // Outward normal (away from concourse)
  const outNx = (p0.outNormal.x + p1.outNormal.x) * 0.5;
  const outNz = (p0.outNormal.z + p1.outNormal.z) * 0.5;
  const nLen = Math.hypot(outNx, outNz) || 1;
  const nx = outNx / nLen;
  const nz = outNz / nLen;

  // Push the shop facade 2.2m OUTWARD past the outer pillar line (+nx, +nz)
  // so the outer pillars stand in front of the shop just like Photo 0929ab8c.
  const setback = 2.2;
  boothGroup.position.set(midX + nx * setback, 0, midZ + nz * setback);
  boothGroup.lookAt(midX - nx * 5, 0, midZ - nz * 5);

  // Skylight roof beams are now built cleanly in concourse.js

  const wallH = 5.4;
  const recessDepth = 2.1;
  const buildingDepth = 8.5;
  const shopW = bayLen * 0.62;
  const shopZOffset = -recessDepth * 0.5;

  // 1. Deep tiled outer building enclosing the booth + side walls + roof + rooftop railing (Photo 8d503949)
  const backWall = new THREE.Mesh(
    new THREE.BoxGeometry(bayLen + 0.6, wallH, 0.28),
    mats.whiteTileWallMat
  );
  backWall.position.set(0, wallH / 2, -buildingDepth);
  boothGroup.add(backWall);

  // Shop rear partition at recessDepth
  const shopBackWall = new THREE.Mesh(
    new THREE.BoxGeometry(bayLen + 0.4, wallH, 0.24),
    mats.whiteTileWallMat
  );
  shopBackWall.position.set(0, wallH / 2, -recessDepth);
  boothGroup.add(shopBackWall);

  // Roof slab closing the top of the deep tiled building
  const roofSlab = new THREE.Mesh(
    new THREE.BoxGeometry(bayLen + 0.6, 0.22, buildingDepth + 0.2),
    mats.whiteTileWallMat
  );
  roofSlab.position.set(0, wallH - 0.11, -buildingDepth * 0.5 - 0.05);
  boothGroup.add(roofSlab);

  // End walls closing both sides of the deep tiled building + stainless steel service door facing 12–13
  for (const endSign of [-1, 1]) {
    const endX = endSign * (bayLen * 0.5 + 0.18);
    const endWall = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, wallH, buildingDepth + 0.2),
      mats.whiteTileWallMat
    );
    endWall.position.set(endX, wallH * 0.5, -buildingDepth * 0.5 - 0.05);
    boothGroup.add(endWall);

    const endDoor = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.1, 0.9), mats.steelDoorMat);
    endDoor.position.set(endX + endSign * 0.14, 1.05, -2.6);
    boothGroup.add(endDoor);
  }

  // Rooftop tubular metal safety railings (y = wallH .. wallH + 1.05)
  const roofRailMat = mats.blackSteelMat || mats.steelMat;
  const rH = 1.05;
  for (const rz of [-0.15, -buildingDepth + 0.05]) {
    for (const ry of [0.52, rH]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(bayLen + 0.5, 0.04, 0.04), roofRailMat);
      bar.position.set(0, wallH + ry, rz);
      boothGroup.add(bar);
    }
    for (let p = 0; p <= 4; p++) {
      const px = -bayLen * 0.5 + (p / 4) * bayLen;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.04, rH, 0.04), roofRailMat);
      post.position.set(px, wallH + rH * 0.5, rz);
      boothGroup.add(post);
    }
  }
  for (const endSign of [-1, 1]) {
    const endX = endSign * (bayLen * 0.5 + 0.18);
    for (const ry of [0.52, rH]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, buildingDepth), roofRailMat);
      bar.position.set(endX, wallH + ry, -buildingDepth * 0.5 - 0.05);
      boothGroup.add(bar);
    }
    for (let p = 0; p <= 4; p++) {
      const pz = -0.15 - (p / 4) * (buildingDepth - 0.2);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.04, rH, 0.04), roofRailMat);
      post.position.set(endX, wallH + rH * 0.5, pz);
      boothGroup.add(post);
    }
  }

  // Upper tiled facade above the shop opening (y = 2.75 .. 5.4)
  const upperFacade = new THREE.Mesh(
    new THREE.BoxGeometry(bayLen + 0.4, wallH - 2.75, 0.25),
    mats.whiteTileWallMat
  );
  upperFacade.position.set(0, 2.75 + (wallH - 2.75) / 2, -0.15);
  boothGroup.add(upperFacade);

  // Right-side tiled wall panel (next to the booth opening) with stainless steel door & wall-mounted TV
  const sideW = bayLen - shopW - 0.8;
  if (sideW > 0.5) {
    const sideWall = new THREE.Mesh(
      new THREE.BoxGeometry(sideW, 2.8, 0.35),
      mats.whiteTileWallMat
    );
    sideWall.position.set(bayLen * 0.5 - sideW * 0.5 - 0.2, 1.4, -0.2);
    boothGroup.add(sideWall);

    // Stainless steel utility door
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.1, 0.06), mats.steelDoorMat);
    door.position.set(bayLen * 0.5 - sideW * 0.55 - 0.2, 1.05, -0.02);
    boothGroup.add(door);

    // Wall-mounted TV above the grey steel door, aligned with upper signboard height
    const wallTvX = bayLen * 0.5 - sideW * 0.55 - 0.2;
    const tvBox = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.56, 0.06), mats.tvFrameMat);
    tvBox.position.set(wallTvX, 2.42, 0.02);
    tvBox.castShadow = false;
    tvBox.receiveShadow = false;
    boothGroup.add(tvBox);
    const tvScr = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.48), mats.tvScreenMat);
    tvScr.position.set(wallTvX, 2.42, 0.055);
    tvScr.castShadow = false;
    tvScr.receiveShadow = false;
    boothGroup.add(tvScr);
  } else {
    // Open-sided recessed booth (no side wall): hang TV cleanly beside the upper signboard
    const hangX = Math.min(bayLen * 0.5 - 0.65, shopW * 0.5 - 0.4 + 0.52);
    const tvBox = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.50, 0.06), mats.tvFrameMat);
    tvBox.position.set(hangX, 2.35, -0.35);
    tvBox.castShadow = false;
    tvBox.receiveShadow = false;
    boothGroup.add(tvBox);
    const tvScr = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.42), mats.tvScreenMat);
    tvScr.position.set(hangX, 2.35, -0.315);
    tvScr.castShadow = false;
    tvScr.receiveShadow = false;
    boothGroup.add(tvScr);
  }

  // Side partition walls enclosing the recessed shop
  for (const sx of [-shopW * 0.5 - 0.4, shopW * 0.5 - 0.4]) {
    const sideP = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 2.8, recessDepth),
      mats.whiteTileWallMat
    );
    sideP.position.set(sx, 1.4, shopZOffset);
    boothGroup.add(sideP);
  }

  // 2. Shop interior floor & warm ceiling
  const shopCenterX = -0.4;
  const interiorCeil = new THREE.Mesh(
    new THREE.BoxGeometry(shopW, 0.12, recessDepth),
    mats.concreteMat
  );
  interiorCeil.position.set(shopCenterX, 2.7, shopZOffset);
  boothGroup.add(interiorCeil);

  // Dim interior point light only for the few shops that still have power after hours
  if (mats.shopLightIntensity > 0) {
    const shopLight = new THREE.PointLight(0xffe3b8, mats.shopLightIntensity, 7);
    shopLight.position.set(shopCenterX, 2.45, -0.8);
    boothGroup.add(shopLight);
  }

  // 3. Service Counter (dark base + white counter top)
  const counterBase = new THREE.Mesh(
    new THREE.BoxGeometry(shopW - 0.2, 0.96, 0.72),
    mats.counterBaseMat
  );
  counterBase.position.set(shopCenterX, 0.48, -0.45);
  boothGroup.add(counterBase);

  const counterTop = new THREE.Mesh(
    new THREE.BoxGeometry(shopW - 0.1, 0.08, 0.84),
    mats.counterTopMat
  );
  counterTop.position.set(shopCenterX, 0.98, -0.45);
  boothGroup.add(counterTop);

  // 4. Upper + Lower signboards preserving exact 4.62:1 cell aspect ratio
  //    Lower signboard uses a full-width solid color backing plate + centered unstretched signboard
  const shopRectMeshes = [];
  const signW = Math.min(shopW - 0.46, 2.45);
  const signH = signW / 4.62;
  if (mats.kanbanLowerMat) {
    const bgW = shopW - 0.24;
    const bgH = Math.max(signH, 0.56);
    const lowerBgPlate = new THREE.Mesh(
      new THREE.PlaneGeometry(bgW, bgH),
      new THREE.MeshBasicMaterial({ color: mats.kanbanLowerBgColor ?? 0x1a1e26 })
    );
    lowerBgPlate.position.set(shopCenterX, 0.5, -0.45 + 0.365);
    lowerBgPlate.castShadow = false;
    lowerBgPlate.receiveShadow = false;
    boothGroup.add(lowerBgPlate);

    const lowerSign = new THREE.Mesh(new THREE.PlaneGeometry(signW, signH), mats.kanbanLowerMat);
    lowerSign.position.set(shopCenterX, 0.5, -0.45 + 0.373);
    lowerSign.castShadow = false;
    lowerSign.receiveShadow = false;
    boothGroup.add(lowerSign);
    shopRectMeshes.push(lowerSign);
  }

  const menuBoard = new THREE.Mesh(
    new THREE.BoxGeometry(mats.kanbanUpperMat ? signW : shopW - 0.4, mats.kanbanUpperMat ? signH : 0.54, 0.08),
    mats.menuGlowMat
  );
  menuBoard.position.set(shopCenterX, 2.25, -0.55);
  menuBoard.rotation.x = 0.24;
  boothGroup.add(menuBoard);

  let upperSignMesh = null;
  if (mats.kanbanUpperMat) {
    upperSignMesh = new THREE.Mesh(new THREE.PlaneGeometry(signW, signH), mats.kanbanUpperMat);
    upperSignMesh.position.set(0, 0, 0.044);
    upperSignMesh.castShadow = false;
    upperSignMesh.receiveShadow = false;
    menuBoard.add(upperSignMesh);
    shopRectMeshes.push(upperSignMesh);
  }

  // Hidden dark-red interior + half-opened steel shutter for store_open_red anomaly (zero PointLights)
  const redInnerWall = new THREE.Mesh(
    new THREE.PlaneGeometry(shopW, 1.78),
    new THREE.MeshBasicMaterial({ color: 0x6b0f14 })
  );
  redInnerWall.position.set(shopCenterX, 1.85, -recessDepth + 0.14);
  redInnerWall.castShadow = false;
  redInnerWall.receiveShadow = false;
  redInnerWall.visible = false;
  boothGroup.add(redInnerWall);

  const halfShutter = new THREE.Mesh(
    new THREE.BoxGeometry(shopW, 0.92, 0.08),
    mats.steelDoorMat
  );
  halfShutter.position.set(shopCenterX, 2.28, -0.35);
  halfShutter.castShadow = false;
  halfShutter.receiveShadow = false;
  halfShutter.visible = false;
  boothGroup.add(halfShutter);

  mats.onStoreOpenHooks?.({
    redInnerWall,
    halfShutter,
    upperMat: mats.kanbanUpperMat || null,
  });

  // 5. Sloped dark charcoal awning (斜雨棚)
  const awning = new THREE.Mesh(
    new THREE.BoxGeometry(shopW + 0.8, 0.08, 1.35),
    mats.awningMat
  );
  awning.position.set(shopCenterX, 2.85, 0.45);
  awning.rotation.x = 0.42;
  boothGroup.add(awning);

  // 6. Vertical signboard + projecting circular lightbox mounted on the free outer pillar (p0 or p1)
  const ux = -nz;
  const uz = nx;
  const targetP = useP1 ? p1 : p0;
  const pSign = ((targetP.outer.x - midX) * ux + (targetP.outer.z - midZ) * uz) >= 0 ? 1 : -1;
  const signPillarX = pSign * (bayLen * 0.5);

  const signPanel = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 2.55, 0.08),
    mats.signBlankMat
  );
  signPanel.position.set(signPillarX, 1.75, setback + 0.41);
  boothGroup.add(signPanel);

  const shopBracket = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.12, 0.24),
    mats.signBlankMat
  );
  shopBracket.position.set(signPillarX, 2.65, setback + 0.52);
  boothGroup.add(shopBracket);

  const roundBox = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.28, 0.1, 24),
    mats.roundLightMat
  );
  roundBox.rotation.z = Math.PI / 2;
  roundBox.position.set(signPillarX, 2.65, setback + 0.76);
  roundBox.castShadow = false;
  boothGroup.add(roundBox);

  const logoCaps = [];
  if (mats.kanbanLogoMat) {
    const capGeo = new THREE.CircleGeometry(0.255, 24);
    for (const sSide of [-1, 1]) {
      const cap = new THREE.Mesh(capGeo, mats.kanbanLogoMat);
      cap.rotation.y = sSide > 0 ? Math.PI / 2 : -Math.PI / 2;
      cap.position.set(signPillarX + sSide * 0.053, 2.65, setback + 0.76);
      cap.castShadow = false;
      cap.receiveShadow = false;
      boothGroup.add(cap);
      logoCaps.push(cap);
    }
  }
  if (mats.onBeardChenMeshes && shopRectMeshes.length > 0) {
    mats.onBeardChenMeshes(shopRectMeshes, logoCaps);
  }
  mats.onCircleCaps?.(logoCaps, mats.kanbanLogoMat);

  return boothGroup;
}

function createHomePlateEntrance(pL2, pL, pR, pR2, materials) {
  const entGroup = new THREE.Group();
  const midX = (pL.outer.x + pR.outer.x) * 0.5;
  const midZ = (pL.outer.z + pR.outer.z) * 0.5;
  const elevOffset = 42 * 0.12; // 5.04m behind outer pillars

  // 1. Central matte medium-dark grey Open Elevator Cab (電梯，開放走入)
  const elevMat = new THREE.MeshStandardMaterial({ color: 0x7a8088, roughness: 0.72 });
  const elevCabMat = new THREE.MeshStandardMaterial({ color: 0x9aa2ad, roughness: 0.45, metalness: 0.35 });
  const elevZ = midZ + elevOffset - 0.01;

  // Wider solid elevator concrete wall (3.64m wide, flush with blue header) + recessed shaft pocket
  const doorPocketZ = elevZ + 0.16;
  for (const sx of [-1.26, 1.26]) {
    // Front wall flanking the recessed doorway (leaves a 0.16m pocket behind it for sliding doors)
    const frontWall = new THREE.Mesh(new THREE.BoxGeometry(1.12, 4.5, 0.14), elevMat);
    frontWall.position.set(midX + sx, 2.25, elevZ + 0.05);
    entGroup.add(frontWall);

    // Deeper shaft side wall behind the pocket
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(1.12, 4.5, 1.95), elevMat);
    sideWall.position.set(midX + sx, 2.25, doorPocketZ + 1.05);
    entGroup.add(sideWall);
  }
  const backElevWall = new THREE.Mesh(new THREE.BoxGeometry(3.64, 4.5, 0.28), elevCabMat);
  backElevWall.position.set(midX, 2.25, doorPocketZ + 1.95);
  entGroup.add(backElevWall);
  const topElevWall = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.75, 2.1), elevMat);
  topElevWall.position.set(midX, 3.625, elevZ + 1.05);
  entGroup.add(topElevWall);

  const elevCabFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(1.45, 2.05),
    new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.6 })
  );
  elevCabFloor.rotation.x = -Math.PI / 2;
  elevCabFloor.position.set(midX, 0.01, doorPocketZ + 0.95);
  entGroup.add(elevCabFloor);

  const elevCabLightPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(1.05, 1.35),
    new THREE.MeshBasicMaterial({ color: 0xf8fbff })
  );
  elevCabLightPanel.rotation.x = Math.PI / 2;
  elevCabLightPanel.position.set(midX, 2.74, doorPocketZ + 0.95);
  entGroup.add(elevCabLightPanel);

  const elevLight = new THREE.PointLight(0xe0f2fe, 9.0, 10, 1.4);
  elevLight.position.set(midX, 2.65, doorPocketZ + 0.85);
  entGroup.add(elevLight);

  // Recessed brushed stainless steel door jamb + pocket-mounted sliding doors + call button + signs
  const doorMat = new THREE.MeshStandardMaterial({ color: 0xbac0c8, roughness: 0.25, metalness: 0.85 });
  const jambMat = new THREE.MeshStandardMaterial({ color: 0x8e959e, roughness: 0.3, metalness: 0.8 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x262b33, roughness: 0.5, metalness: 0.6 });

  const topJamb = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.14, 0.2), jambMat);
  topJamb.position.set(midX, 2.75, elevZ + 0.08);
  entGroup.add(topJamb);
  for (const sx of [-0.72, 0.72]) {
    const sideJamb = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.74, 0.2), jambMat);
    sideJamb.position.set(midX + sx, 1.37, elevZ + 0.08);
    entGroup.add(sideJamb);
  }

  // Animated 2-panel center-opening stainless steel doors recessed inside the wall pocket
  const leftDoor = new THREE.Mesh(new THREE.BoxGeometry(0.71, 2.68, 0.045), doorMat);
  leftDoor.position.set(midX - 0.355, 1.34, doorPocketZ);
  entGroup.add(leftDoor);

  const rightDoor = new THREE.Mesh(new THREE.BoxGeometry(0.71, 2.68, 0.045), doorMat);
  rightDoor.position.set(midX + 0.355, 1.34, doorPocketZ);
  entGroup.add(rightDoor);

  entGroup.userData.elevatorDoors = {
    left: leftDoor,
    right: rightDoor,
    midX,
    openAmount: 0,
  };

  // LED Inning Marquee Board ONLY inside the elevator cab above the doorway
  const mqCanvas = document.createElement('canvas');
  mqCanvas.width = 512;
  mqCanvas.height = 96;
  const mqTex = new THREE.CanvasTexture(mqCanvas);
  mqTex.colorSpace = THREE.SRGBColorSpace;
  const mqMat = new THREE.MeshBasicMaterial({ map: mqTex });

  const mqInside = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 0.24), mqMat);
  mqInside.position.set(midX, 2.62, doorPocketZ + 0.1);
  entGroup.add(mqInside);

  entGroup.userData.inningMarquee = {
    canvas: mqCanvas,
    tex: mqTex,
  };

  // Exterior LED Inning Marquee Board mounted right above the elevator outer lintel (facing -Z concourse)
  const extMqFrame = new THREE.Mesh(
    new THREE.BoxGeometry(1.88, 0.36, 0.06),
    darkMetalMat
  );
  extMqFrame.position.set(midX, 3.04, elevZ - 0.05);
  extMqFrame.castShadow = false;
  extMqFrame.receiveShadow = false;
  entGroup.add(extMqFrame);

  const extMqCanvas = document.createElement('canvas');
  extMqCanvas.width = 512;
  extMqCanvas.height = 96;
  const extMqTex = new THREE.CanvasTexture(extMqCanvas);
  extMqTex.colorSpace = THREE.SRGBColorSpace;
  const extMqMat = new THREE.MeshBasicMaterial({ map: extMqTex, toneMapped: false });

  const extMqScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.78, 0.28), extMqMat);
  extMqScreen.position.set(midX, 3.04, elevZ - 0.084);
  extMqScreen.rotation.y = Math.PI;
  extMqScreen.castShadow = false;
  extMqScreen.receiveShadow = false;
  entGroup.add(extMqScreen);

  entGroup.userData.exteriorInningMarquee = {
    canvas: extMqCanvas,
    tex: extMqTex,
  };

  // Right of door on front concrete wall: stainless call button faceplate + dark-blue plaque
  const callPlate = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.32, 0.02), doorMat);
  callPlate.position.set(midX + 0.94, 1.05, elevZ - 0.025);
  entGroup.add(callPlate);
  const plaque = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.14, 0.02),
    new THREE.MeshStandardMaterial({ color: 0x16346e, roughness: 0.45 })
  );
  plaque.position.set(midX + 0.96, 1.38, elevZ - 0.025);
  entGroup.add(plaque);

  // Left of door on front concrete wall: intercom box + square blue accessibility/elevator sign
  const intercom = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.2, 0.03), doorMat);
  intercom.position.set(midX - 0.94, 1.1, elevZ - 0.025);
  entGroup.add(intercom);
  const accessSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.22, 0.02),
    new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.4 })
  );
  accessSign.position.set(midX - 0.94, 2.05, elevZ - 0.025);
  entGroup.add(accessSign);

  // Symmetrical dark-metal vertical-bar security gates flanking the wider elevator wall
  for (const sideSign of [-1, 1]) {
    const gx = midX + sideSign * 2.22;
    for (const ry of [0.05, 2.3, 3.08]) {
      const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.05, 0.05), darkMetalMat);
      hBar.position.set(gx, ry, elevZ);
      entGroup.add(hBar);
    }
    for (let b = 0; b <= 4; b++) {
      const bx = gx - 0.36 + (b / 4) * 0.72;
      const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.03, 3.08, 0.03), darkMetalMat);
      vBar.position.set(bx, 1.54, elevZ);
      entGroup.add(vBar);
    }
  }

  // 2. Dark Fubon Guardians pillar branding wraps on 左1 & 右1 outer pillars (Photo ae51e470)
  const pillarWrapMat = new THREE.MeshStandardMaterial({
    map: createGuardiansPillarTexture(),
    roughness: 0.5,
  });
  for (const p of [pL, pR]) {
    const pAngle = Math.atan2(p.outer.x - p.inner.x, p.outer.z - p.inner.z);
    const wrap = new THREE.Mesh(new THREE.BoxGeometry(0.79, 3.2, 0.79), pillarWrapMat);
    wrap.position.set(p.outer.x, 1.6, p.outer.z);
    wrap.rotation.y = pAngle;
    entGroup.add(wrap);
  }

  // 3. Continuous deep Guardians blue header beam spanning across 左2 .. 左1 .. 右1 .. 右2 (Photo ae51e470)
  const blueHeaderMat = new THREE.MeshStandardMaterial({ color: 0x16346e, roughness: 0.55 });
  const clerestoryMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    roughness: 0.2,
    metalness: 0.1,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
  });
  // Horizontal-slat semi-transparent metallic roll-up shutter texture (Photo 1fc15630)
  const shCanvas = document.createElement('canvas');
  shCanvas.width = 256;
  shCanvas.height = 512;
  const shCtx = shCanvas.getContext('2d');
  shCtx.clearRect(0, 0, 256, 512);
  // Horizontal silver-grey slats
  for (let y = 0; y < 512; y += 12) {
    shCtx.fillStyle = 'rgba(205, 212, 220, 0.92)';
    shCtx.fillRect(0, y, 256, 6);
    shCtx.fillStyle = 'rgba(130, 140, 152, 0.85)';
    shCtx.fillRect(0, y + 6, 256, 2);
  }
  // Vertical guide rods + side tracks
  shCtx.fillStyle = '#5a626e';
  for (const vx of [0, 84, 170, 250]) {
    shCtx.fillRect(vx, 0, 6, 512);
  }
  // Bottom bar
  shCtx.fillStyle = '#475569';
  shCtx.fillRect(0, 500, 256, 12);
  const shTex = new THREE.CanvasTexture(shCanvas);
  shTex.wrapS = THREE.RepeatWrapping;
  shTex.repeat.set(3, 1);
  shTex.colorSpace = THREE.SRGBColorSpace;

  const gateMat = new THREE.MeshStandardMaterial({
    map: shTex,
    roughness: 0.4,
    metalness: 0.6,
    transparent: true,
    alphaTest: 0.08,
    side: THREE.DoubleSide,
  });

  for (const [pa, pb, isCenter, gateSide] of [
    [pL2, pL, false, 'left'],
    [pL, pR, true, null],
    [pR, pR2, false, 'right'],
  ]) {
    const ax = pa.outer.x + pa.outNormal.x * elevOffset;
    const az = pa.outer.z + pa.outNormal.z * elevOffset;
    const bx = pb.outer.x + pb.outNormal.x * elevOffset;
    const bz = pb.outer.z + pb.outNormal.z * elevOffset;
    const span = Math.hypot(bx - ax, bz - az);
    const bAngle = Math.atan2(bx - ax, bz - az);
    const bMidX = (ax + bx) * 0.5;
    const bMidZ = (az + bz) * 0.5;

    // Deep blue horizontal header beam extending all the way up to the ceiling (y = 3.1 .. 4.52)
    const header = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.42, span + 0.3), blueHeaderMat);
    header.position.set(bMidX, 3.81, bMidZ);
    header.rotation.y = bAngle;
    entGroup.add(header);

    // Concrete ceiling soffit covering the outer half of the 5.04m entrance/elevator lobby (2.4m .. 5.04m, no overlap with concourse ceiling)
    const ceilMidX = (pa.outer.x + pb.outer.x + ax + bx) * 0.25;
    const ceilMidZ = (pa.outer.z + pb.outer.z + az + bz) * 0.25;
    const outerSpanD = elevOffset - 2.3;
    const slabMidX = (pa.outer.x + pb.outer.x) * 0.5 + ((ax + bx) * 0.5 - (pa.outer.x + pb.outer.x) * 0.5) * ((2.3 + outerSpanD * 0.5) / elevOffset);
    const slabMidZ = (pa.outer.z + pb.outer.z) * 0.5 + ((az + bz) * 0.5 - (pa.outer.z + pb.outer.z) * 0.5) * ((2.3 + outerSpanD * 0.5) / elevOffset);
    const lobbySlab = new THREE.Mesh(
      new THREE.BoxGeometry(outerSpanD + 0.2, 0.22, span + 0.4),
      materials.ceilingPaintMat || materials.concreteMat
    );
    lobbySlab.position.set(slabMidX, 4.61, slabMidZ);
    lobbySlab.rotation.y = bAngle;
    entGroup.add(lobbySlab);

    // Pillar-extension beams running outward to the entrance line (only along pillar lines, no extra middle beams)
    if (isCenter) {
      for (const subT of [-0.5, 0.5]) {
        const subBeam = new THREE.Mesh(
          new THREE.BoxGeometry(elevOffset + 0.2, 0.34, 0.28),
          materials.pillarPaintMat || materials.concreteMat
        );
        subBeam.position.set(
          ceilMidX + ((bx - ax) / span) * (span * subT),
          4.26,
          ceilMidZ + ((bz - az) / span) * (span * subT)
        );
        subBeam.rotation.y = bAngle;
        entGroup.add(subBeam);
      }
    }

    for (const dlT of [-0.25, 0.25]) {
      const downlight = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.11, 0.04, 12),
        new THREE.MeshBasicMaterial({ color: 0xf8fafc })
      );
      downlight.position.set(
        ceilMidX + ((bx - ax) / span) * (span * dlT),
        4.38,
        ceilMidZ + ((bz - az) / span) * (span * dlT)
      );
      entGroup.add(downlight);
    }

    // Full-span horizontal-slat metallic roll-up shutter across the flanking "入口處" bays
    if (!isCenter) {
      const gate = new THREE.Mesh(new THREE.PlaneGeometry(span, 3.1), gateMat);
      gate.position.set(bMidX, 1.55, bMidZ);
      gate.rotation.y = bAngle + Math.PI / 2;
      entGroup.add(gate);

      // Wide overhead directional sign matching Photos 0fadc794 / 41405f1e
      const signTex = createEntranceGateSignTexture(gateSide);
      const signMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.54, 4.2),
        new THREE.MeshBasicMaterial({ map: signTex })
      );
      const sMidX = (pa.outer.x + pb.outer.x) * 0.5;
      const sMidZ = (pa.outer.z + pb.outer.z) * 0.5;
      signMesh.position.set(sMidX, 3.72, sMidZ);
      signMesh.rotation.y = Math.atan2(pb.outer.x - pa.outer.x, pb.outer.z - pa.outer.z);
      entGroup.add(signMesh);
    }
  }

  // 4. Outward side walls enclosing the Grand Entrance at 左2 (with Fubon Guardians "FIGHT ON" mural) & 右2 (Photo 6cc3b4a7)
  const makeFightOnMuralTex = () => {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 512;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 1024, 512);
    g.addColorStop(0, '#0f1f3d');
    g.addColorStop(0.55, '#19376d');
    g.addColorStop(1, '#0c1830');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1024, 512);

    // Dynamic diagonal accent streaks
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
    ctx.lineWidth = 6;
    for (let k = 0; k < 5; k++) {
      ctx.beginPath();
      ctx.moveTo(80 + k * 55, 480);
      ctx.lineTo(360 + k * 55, 40);
      ctx.stroke();
    }

    // Guardians shield / G emblem watermark
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.font = 'italic bold 320px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('G', 280, 370);

    // Bold "FIGHT ON" + "FUBON GUARDIANS"
    ctx.fillStyle = '#ffffff';
    ctx.font = 'italic bold 118px "Noto Sans TC", sans-serif';
    ctx.fillText('FIGHT', 640, 250);
    ctx.fillStyle = '#60a5fa';
    ctx.fillText('ON', 865, 250);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 30px "Noto Sans TC", sans-serif';
    ctx.fillText('FUBON GUARDIANS · 富邦悍將', 690, 320);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  const sideWallLen = elevOffset - 0.35;
  for (const [pEdge, isLeft] of [[pL2, true], [pR2, false]]) {
    const swMidX = pEdge.outer.x + pEdge.outNormal.x * (0.35 + sideWallLen * 0.5);
    const swMidZ = pEdge.outer.z + pEdge.outNormal.z * (0.35 + sideWallLen * 0.5);
    const swAngle = Math.atan2(pEdge.outNormal.x, pEdge.outNormal.z);

    const sideWall = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 4.52, sideWallLen),
      isLeft ? blueHeaderMat : elevMat
    );
    sideWall.position.set(swMidX, 2.26, swMidZ);
    sideWall.rotation.y = swAngle;
    entGroup.add(sideWall);

    if (isLeft) {
      const muralTex = new THREE.TextureLoader().load('./assets/blue-power.jpg');
      muralTex.colorSpace = THREE.SRGBColorSpace;
      const mural = new THREE.Mesh(
        new THREE.PlaneGeometry(sideWallLen - 0.2, 3.2),
        new THREE.MeshBasicMaterial({ map: muralTex })
      );
      mural.position.set(swMidX + Math.cos(swAngle) * 0.16, 1.75, swMidZ - Math.sin(swAngle) * 0.16);
      mural.rotation.y = swAngle + Math.PI / 2;
      entGroup.add(mural);
    }
  }

  // Exterior plaza pavement visible outside the grand entrance (beyond the 6.5m extended tile floor)
  const plaza = new THREE.Mesh(
    new THREE.PlaneGeometry(42, 18),
    new THREE.MeshStandardMaterial({ color: 0xb7b4aa, roughness: 0.9 })
  );
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.set(midX, -0.02, midZ + 14.5);
  entGroup.add(plaza);

  return entGroup;
}

function createInfoDesk(p0, p1, counterTopMat, materials, tvFrameMat, tvScreenMat) {
  const infoGroup = new THREE.Group();
  const dx = p1.outer.x - p0.outer.x;
  const dz = p1.outer.z - p0.outer.z;
  const bayLen = Math.hypot(dx, dz);

  const midX = (p0.outer.x + p1.outer.x) * 0.5;
  const midZ = (p0.outer.z + p1.outer.z) * 0.5;
  const outNx = (p0.outNormal.x + p1.outNormal.x) * 0.5;
  const outNz = (p0.outNormal.z + p1.outNormal.z) * 0.5;
  const nLen = Math.hypot(outNx, outNz) || 1;
  const nx = outNx / nLen;
  const nz = outNz / nLen;

  infoGroup.position.set(midX + nx * 1.15, 0, midZ + nz * 1.15);
  infoGroup.lookAt(midX - nx * 5, 0, midZ - nz * 5);
  infoGroup.userData.serviceDeskAnchor = {
    x: midX + nx * 2.25,
    z: midZ + nz * 2.25,
    lookX: midX - nx * 5,
    lookZ: midZ - nz * 5,
  };

  // Canvas texture for counter front ("台北富邦銀行 | ⓘ INFORMATION 服務台")
  const cCanvas = document.createElement('canvas');
  cCanvas.width = 1024;
  cCanvas.height = 256;
  const cCtx = cCanvas.getContext('2d');
  cCtx.fillStyle = '#133066';
  cCtx.fillRect(0, 0, 1024, 256);
  cCtx.fillStyle = '#1d4ed8';
  cCtx.fillRect(0, 232, 1024, 24);
  cCtx.strokeStyle = 'rgba(255,255,255,0.35)';
  cCtx.lineWidth = 2;
  cCtx.beginPath();
  cCtx.moveTo(460, 28);
  cCtx.lineTo(460, 220);
  cCtx.stroke();
  cCtx.fillStyle = '#ffffff';
  cCtx.textAlign = 'center';
  cCtx.font = 'bold 34px "Noto Sans TC", sans-serif';
  cCtx.fillText('台北富邦銀行', 230, 118);
  cCtx.font = '26px "Noto Sans TC", sans-serif';
  cCtx.fillText('辦卡處', 230, 166);
  cCtx.font = 'bold 38px "Noto Sans TC", sans-serif';
  cCtx.fillText('ⓘ INFORMATION', 710, 118);
  cCtx.font = 'bold 32px "Noto Sans TC", sans-serif';
  cCtx.fillText('服務台', 710, 170);
  const cTex = new THREE.CanvasTexture(cCanvas);
  cTex.colorSpace = THREE.SRGBColorSpace;

  // Counter positioned toward 左2 (p1 = +X in infoGroup local frame? Let's place toward p1)
  const ux = -nz;
  const uz = nx;
  const p1Sign = ((p1.outer.x - midX) * ux + (p1.outer.z - midZ) * uz) >= 0 ? 1 : -1;
  const cCenterX = p1Sign * (bayLen * 0.14);
  const counterW = bayLen * 0.62;
  infoGroup.userData.serviceDeskAnchor = {
    x: midX + ux * cCenterX + nx * 2.0,
    z: midZ + uz * cCenterX + nz * 2.0,
    backX: midX + ux * cCenterX + nx * 2.75,
    backZ: midZ + uz * cCenterX + nz * 2.75,
    lookX: midX + ux * cCenterX - nx * 5,
    lookZ: midZ + uz * cCenterX - nz * 5,
  };

  const navyMat = new THREE.MeshStandardMaterial({ color: 0x133066, roughness: 0.55 });
  const woodTopMat = new THREE.MeshStandardMaterial({ color: 0xc28a5a, roughness: 0.45 });

  const desk = new THREE.Mesh(new THREE.BoxGeometry(counterW, 1.0, 0.96), navyMat);
  desk.position.set(cCenterX, 0.5, 0);
  infoGroup.add(desk);

  const frontPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(counterW - 0.04, 0.96),
    new THREE.MeshBasicMaterial({ map: cTex })
  );
  frontPanel.position.set(cCenterX, 0.5, 0.485);
  infoGroup.add(frontPanel);

  const top = new THREE.Mesh(new THREE.BoxGeometry(counterW + 0.08, 0.08, 1.04), woodTopMat);
  top.position.set(cCenterX, 1.04, 0);
  infoGroup.add(top);

  // Back wall behind Info Desk (navy lower wall + light concrete upper wall, leaving corridor gap near 左3; trimmed inside 左2 sideWall)
  const wallW = bayLen * 0.77 - 0.15;
  const wallX = p1Sign * (bayLen * 0.115 - 0.075);
  const wallZ = -1.55;
  const backLower = new THREE.Mesh(new THREE.BoxGeometry(wallW, 3.55, 0.24), navyMat);
  backLower.position.set(wallX, 1.775, wallZ);
  infoGroup.add(backLower);

  const backUpper = new THREE.Mesh(new THREE.BoxGeometry(wallW, 0.95, 0.24), materials.concreteMat);
  backUpper.position.set(wallX, 4.025, wallZ);
  infoGroup.add(backUpper);

  // Upper lintel + enclosed 4.2m interior corridor next to Info Desk (Photo c17830a3)
  const infoCorrW = bayLen * 0.22 + 0.45;
  const infoCorrX = -p1Sign * (bayLen * 0.39);
  const infoLintel = new THREE.Mesh(new THREE.BoxGeometry(infoCorrW, 1.45, 0.24), materials.concreteMat);
  infoLintel.position.set(infoCorrX, 3.775, wallZ);
  infoGroup.add(infoLintel);
  buildEnclosedCorridor(infoGroup, {
    corrX: infoCorrX,
    corrW: infoCorrW,
    wallZ,
    materials,
    extSide: -1,
  });

  // 2 symmetrical TV screens (left above 辦卡處, right above INFORMATION) + centered round clock + fire hydrant box
  const tvOffset = counterW * 0.26;
  const tvZ = wallZ + 0.155;
  for (const tx of [cCenterX - tvOffset, cCenterX + tvOffset]) {
    const tvBox = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.62, 0.06), tvFrameMat);
    tvBox.position.set(tx, 2.75, tvZ);
    tvBox.castShadow = false;
    tvBox.receiveShadow = false;
    infoGroup.add(tvBox);

    const tvScr = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.52), tvScreenMat);
    tvScr.position.set(tx, 2.75, tvZ + 0.033);
    tvScr.castShadow = false;
    tvScr.receiveShadow = false;
    infoGroup.add(tvScr);
  }
  const clock = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.22, 0.05, 20),
    new THREE.MeshBasicMaterial({ color: 0xe5e7eb })
  );
  clock.rotation.x = Math.PI / 2;
  clock.position.set(cCenterX, 2.75, tvZ);
  clock.castShadow = false;
  clock.receiveShadow = false;
  infoGroup.add(clock);

  const hydrant = new THREE.Mesh(
    new THREE.BoxGeometry(0.65, 0.9, 0.12),
    new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.5 })
  );
  hydrant.position.set(wallX + p1Sign * 0.9, 1.65, wallZ + 0.15);
  infoGroup.add(hydrant);
  const hydrantRed = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 0.32, 0.02),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 })
  );
  hydrantRed.position.set(wallX + p1Sign * 0.9, 1.85, wallZ + 0.22);
  infoGroup.add(hydrantRed);

  // Glowing circular cyan-blue "i" lightbox + black wrap band on 左2 pillar (p1, Photo 89e3dd0d)
  const p1X = p1Sign * (bayLen * 0.5);
  const wrapBand = new THREE.Mesh(
    new THREE.BoxGeometry(0.82, 0.65, 0.82),
    new THREE.MeshStandardMaterial({ color: 0x11151c, roughness: 0.5 })
  );
  wrapBand.position.set(p1X, 2.65, 1.15);
  infoGroup.add(wrapBand);

  // "ⓘ INFORMATION 服務台" badge on front of black wrap band
  const wbCanvas = document.createElement('canvas');
  wbCanvas.width = 256;
  wbCanvas.height = 256;
  const wbCtx = wbCanvas.getContext('2d');
  wbCtx.fillStyle = '#11151c';
  wbCtx.fillRect(0, 0, 256, 256);
  wbCtx.strokeStyle = '#cbd5e1';
  wbCtx.lineWidth = 6;
  wbCtx.beginPath();
  wbCtx.arc(128, 76, 34, 0, Math.PI * 2);
  wbCtx.stroke();
  wbCtx.fillStyle = '#e2e8f0';
  wbCtx.textAlign = 'center';
  wbCtx.font = 'bold 42px sans-serif';
  wbCtx.fillText('i', 128, 91);
  wbCtx.font = 'bold 28px "Noto Sans TC", sans-serif';
  wbCtx.fillText('INFORMATION', 128, 152);
  wbCtx.font = 'bold 30px "Noto Sans TC", sans-serif';
  wbCtx.fillText('服務台', 128, 198);
  const wbTex = new THREE.CanvasTexture(wbCanvas);
  wbTex.colorSpace = THREE.SRGBColorSpace;
  const wbMat = new THREE.MeshStandardMaterial({ map: wbTex, roughness: 0.5 });
  // Place "ⓘ INFORMATION 服務台" ONLY on the left & right sides (±X) along the concourse
  for (const [ox, ry] of [
    [0.415, Math.PI / 2],
    [-0.415, -Math.PI / 2],
  ]) {
    const wbFace = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.6), wbMat);
    wbFace.position.set(p1X + ox, 2.65, 1.15);
    wbFace.rotation.y = ry;
    infoGroup.add(wbFace);
  }

  // Mounting bracket + circular cyan-blue "i" lightbox projecting into the concourse (+Z) so it's visible down the aisle
  const iBracket = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.12, 0.2),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 })
  );
  iBracket.position.set(p1X, 2.65, 1.15 + 0.46);
  infoGroup.add(iBracket);

  const makeIDiscTex = (flipVertical = false) => {
    const iDiscCanvas = document.createElement('canvas');
    iDiscCanvas.width = 256;
    iDiscCanvas.height = 256;
    const iCtx = iDiscCanvas.getContext('2d');
    if (flipVertical) {
      iCtx.translate(0, 256);
      iCtx.scale(1, -1);
    }
    iCtx.fillStyle = '#ffffff';
    iCtx.fillRect(0, 0, 256, 256);
    iCtx.fillStyle = '#0ea5e9';
    iCtx.beginPath();
    iCtx.arc(128, 128, 96, 0, Math.PI * 2);
    iCtx.fill();
    iCtx.fillStyle = '#ffffff';
    iCtx.beginPath();
    iCtx.arc(128, 76, 16, 0, Math.PI * 2);
    iCtx.fill();
    iCtx.fillRect(114, 106, 28, 86);
    const tex = new THREE.CanvasTexture(iDiscCanvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  const iEdgeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.3 });
  const iFaceMatTop = new THREE.MeshBasicMaterial({ map: makeIDiscTex(false) });
  const iFaceMatBottom = new THREE.MeshBasicMaterial({ map: makeIDiscTex(true) });
  infoGroup.userData.infoSignMats = [iFaceMatTop, iFaceMatBottom];
  const iRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.28, 0.1, 24),
    [iEdgeMat, iFaceMatTop, iFaceMatBottom]
  );
  iRing.rotation.z = Math.PI / 2;
  iRing.position.set(p1X, 2.65, 1.15 + 0.76);
  infoGroup.add(iRing);

  // Red-and-white standing AED station in front of 左3 pillar (p0)
  const p0X = -p1Sign * (bayLen * 0.5);
  const aedBase = new THREE.Mesh(
    new THREE.BoxGeometry(0.52, 1.55, 0.28),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 })
  );
  aedBase.position.set(p0X, 0.775, 0.62);
  infoGroup.add(aedBase);
  const aedBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.44, 0.48, 0.18),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 })
  );
  aedBox.position.set(p0X, 1.18, 0.46);
  infoGroup.add(aedBox);

  return infoGroup;
}

/**
 * Shared helper building a 4.2m-deep enclosed interior corridor with back door,
 * glowing green emergency exit sign, and fire extinguisher.
 */
function buildEnclosedCorridor(parentGroup, { corrX, corrW, wallZ, materials, extSide = 1 }) {
  const corrDepth = 4.2;
  const corrH = 3.05;
  const corrMat = new THREE.MeshStandardMaterial({ color: 0xc9c8c2, roughness: 0.85 });

  for (const side of [-1, 1]) {
    const sWall = new THREE.Mesh(new THREE.BoxGeometry(0.18, corrH, corrDepth), corrMat);
    sWall.position.set(corrX + side * (corrW * 0.5), corrH * 0.5, wallZ - corrDepth * 0.5);
    parentGroup.add(sWall);
  }
  const corrCeil = new THREE.Mesh(new THREE.BoxGeometry(corrW, 0.16, corrDepth), corrMat);
  corrCeil.position.set(corrX, corrH, wallZ - corrDepth * 0.5);
  parentGroup.add(corrCeil);
  const corrFloor = new THREE.Mesh(new THREE.BoxGeometry(corrW, 0.04, corrDepth), materials.floorMat);
  corrFloor.position.set(corrX, 0.01, wallZ - corrDepth * 0.5);
  parentGroup.add(corrFloor);

  const backCorrWall = new THREE.Mesh(new THREE.BoxGeometry(corrW + 0.2, corrH, 0.22), corrMat);
  backCorrWall.position.set(corrX, corrH * 0.5, wallZ - corrDepth);
  parentGroup.add(backCorrWall);

  const backDoor = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 2.15, 0.06),
    new THREE.MeshStandardMaterial({ color: 0x3a414b, roughness: 0.5, metalness: 0.4 })
  );
  backDoor.position.set(corrX, 1.075, wallZ - corrDepth + 0.12);
  parentGroup.add(backDoor);

  const exitSign = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.18, 0.05),
    new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: new THREE.Color(0x22c55e),
      emissiveIntensity: 0.85,
      roughness: 0.3,
    })
  );
  exitSign.position.set(corrX, 2.42, wallZ - corrDepth + 0.13);
  parentGroup.add(exitSign);

  const extMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.4 });
  const extBody = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.5, 10), extMat);
  extBody.position.set(corrX + extSide * (corrW * 0.34), 0.25, wallZ - corrDepth + 0.24);
  parentGroup.add(extBody);
}

function createConnectingWall(p0, p1, mats, hasDoor = false) {
  const wallGroup = new THREE.Group();
  const dx = p1.outer.x - p0.outer.x;
  const dz = p1.outer.z - p0.outer.z;
  const bayLen = Math.hypot(dx, dz);

  const midX = (p0.outer.x + p1.outer.x) * 0.5;
  const midZ = (p0.outer.z + p1.outer.z) * 0.5;
  const outNx = (p0.outNormal.x + p1.outNormal.x) * 0.5;
  const outNz = (p0.outNormal.z + p1.outNormal.z) * 0.5;
  const nLen = Math.hypot(outNx, outNz) || 1;
  const nx = outNx / nLen;
  const nz = outNz / nLen;

  const setback = 2.2;
  wallGroup.position.set(midX + nx * setback, 0, midZ + nz * setback);
  wallGroup.lookAt(midX - nx * 5, 0, midZ - nz * 5);

  const wallH = 5.4;
  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(bayLen + 0.6, wallH, 0.35),
    mats.whiteTileWallMat
  );
  wall.position.set(0, wallH * 0.5, -0.18);
  wallGroup.add(wall);

  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(bayLen + 0.62, 0.12, 0.38),
    mats.stripeMat
  );
  stripe.position.set(0, 3.25, -0.18);
  wallGroup.add(stripe);

  if (hasDoor) {
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.15, 0.06), mats.steelDoorMat);
    door.position.set(-bayLen * 0.18, 1.075, 0.01);
    wallGroup.add(door);

    const vent = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.7, 0.06), mats.ventMat);
    vent.position.set(bayLen * 0.2, 2.1, 0.01);
    wallGroup.add(vent);
  }

  return wallGroup;
}

function createRight23Bay(p0, p1, materials) {
  const bGroup = new THREE.Group();
  const dx = p1.outer.x - p0.outer.x;
  const dz = p1.outer.z - p0.outer.z;
  const bayLen = Math.hypot(dx, dz);

  const midX = (p0.outer.x + p1.outer.x) * 0.5;
  const midZ = (p0.outer.z + p1.outer.z) * 0.5;
  const outNx = (p0.outNormal.x + p1.outNormal.x) * 0.5;
  const outNz = (p0.outNormal.z + p1.outNormal.z) * 0.5;
  const nLen = Math.hypot(outNx, outNz) || 1;
  const nx = outNx / nLen;
  const nz = outNz / nLen;

  bGroup.position.set(midX + nx * 1.4, 0, midZ + nz * 1.4);
  bGroup.lookAt(midX - nx * 5, 0, midZ - nz * 5);

  const ux = -nz;
  const uz = nx;
  // Determine which local X side is 右2 (p0) vs 右3 (p1)
  const p0Sign = ((p0.outer.x - midX) * ux + (p0.outer.z - midZ) * uz) >= 0 ? 1 : -1;
  const wallZ = -0.8; // 2.2m outward from outer pillar line

  // Off-white wall + upper header over the 右3 corridor opening (leaves 1.35m wide corridor next to 右3)
  const offWhiteMat = new THREE.MeshStandardMaterial({ color: 0xdeddd8, roughness: 0.78 });
  const blueBandMat = new THREE.MeshStandardMaterial({ color: 0x104394, roughness: 0.55 });

  const mainWallW = bayLen * 0.72;
  const mainWallX = p0Sign * (bayLen * 0.14);
  const mainWall = new THREE.Mesh(new THREE.BoxGeometry(mainWallW, 4.5, 0.24), offWhiteMat);
  mainWall.position.set(mainWallX, 2.25, wallZ);
  bGroup.add(mainWall);

  const upperLintel = new THREE.Mesh(new THREE.BoxGeometry(bayLen, 1.45, 0.24), offWhiteMat);
  upperLintel.position.set(-p0Sign * 0.15, 3.775, wallZ);
  bGroup.add(upperLintel);

  // Enclosed 4.2m-deep interior corridor behind the 右3 doorway (blocks view outside, Photo 629caa64)
  const corrW = bayLen * 0.28 + 0.35;
  const corrX = -p0Sign * (bayLen * 0.36);
  buildEnclosedCorridor(bGroup, { corrX, corrW, wallZ, materials, extSide: 1 });

  const blueBand = new THREE.Mesh(new THREE.BoxGeometry(mainWallW + 0.02, 0.72, 0.26), blueBandMat);
  blueBand.position.set(mainWallX, 2.52, wallZ + 0.01);
  bGroup.add(blueBand);

  // Taipei Fubon Bank ATM Kiosk (台北富邦銀行 ATM)
  const atmX = -p0Sign * 0.25;
  const atmBody = new THREE.Mesh(
    new THREE.BoxGeometry(1.05, 2.55, 0.72),
    new THREE.MeshStandardMaterial({ color: 0x104394, roughness: 0.5 })
  );
  atmBody.position.set(atmX, 1.275, wallZ + 0.42);
  bGroup.add(atmBody);

  // Glowing cyan-blue vertical edge strips + ATM screen + header
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  for (const ex of [-0.53, 0.53]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.52, 0.06), glowMat);
    strip.position.set(atmX + ex, 1.26, wallZ + 0.78);
    bGroup.add(strip);
  }
  const atmScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.66, 0.52),
    new THREE.MeshBasicMaterial({ color: 0x93c5fd })
  );
  atmScreen.position.set(atmX, 1.25, wallZ + 0.79);
  bGroup.add(atmScreen);

  const texLoader = new THREE.TextureLoader();
  const gShieldTex = texLoader.load('./assets/g-shield.jpg');
  gShieldTex.colorSpace = THREE.SRGBColorSpace;

  // Key out the blue background of g-store.png so only crisp white "G STORE" lettering renders on any pillar color
  const gStoreMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.45,
    transparent: true,
    alphaTest: 0.15,
  });
  const gsImg = new Image();
  gsImg.onload = () => {
    const c = document.createElement('canvas');
    c.width = gsImg.width;
    c.height = gsImg.height;
    const ctx = c.getContext('2d');
    ctx.drawImage(gsImg, 0, 0);
    const imgData = ctx.getImageData(0, 0, c.width, c.height);
    const d = imgData.data;
    for (let k = 0; k < d.length; k += 4) {
      const lum = (d[k] + d[k + 1] + d[k + 2]) / 3;
      if (lum < 165) {
        d[k + 3] = 0;
      } else {
        d[k] = 255;
        d[k + 1] = 255;
        d[k + 2] = 255;
      }
    }
    ctx.putImageData(imgData, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    gStoreMat.map = t;
    gStoreMat.needsUpdate = true;
  };
  gsImg.src = './assets/g-store.png';

  const atmHead = new THREE.Mesh(
    new THREE.PlaneGeometry(0.9, 0.42),
    new THREE.MeshBasicMaterial({ map: createOverheadSignTexture('台北富邦銀行', 'ATM') })
  );
  atmHead.position.set(atmX, 2.28, wallZ + 0.79);
  bGroup.add(atmHead);

  // Official G shield crest on lower front of ATM kiosk (lit consistently with MeshStandardMaterial)
  const gCrestMat = new THREE.MeshStandardMaterial({ map: gShieldTex, roughness: 0.5 });
  const atmShield = new THREE.Mesh(
    new THREE.PlaneGeometry(0.54, 0.68),
    gCrestMat
  );
  atmShield.position.set(atmX, 0.48, wallZ + 0.79);
  bGroup.add(atmShield);

  // Fire hydrant cabinet + two grey folding tables on the 右2 half
  const hydrant = new THREE.Mesh(
    new THREE.BoxGeometry(0.65, 0.9, 0.14),
    new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.5 })
  );
  hydrant.position.set(p0Sign * (bayLen * 0.25), 1.6, wallZ + 0.12);
  bGroup.add(hydrant);

  const tableMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.65 });
  const legMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });
  const tableCenterX = p0Sign * (bayLen * 0.27);
  const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.06, 0.74), tableMat);
  tableTop.position.set(tableCenterX, 0.74, wallZ + 0.55);
  bGroup.add(tableTop);
  for (const lx of [-0.65, 0.65]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.74, 0.64), legMat);
    leg.position.set(tableCenterX + lx, 0.37, wallZ + 0.55);
    bGroup.add(leg);
  }

  // 右2 outer pillar (p0): dark navy-blue wrap + official "G" shield crest on front & sides
  const p0X = p0Sign * (bayLen * 0.5);
  const gWrap = new THREE.Mesh(
    new THREE.BoxGeometry(0.81, 2.4, 0.81),
    new THREE.MeshStandardMaterial({ color: 0x104394, roughness: 0.5 })
  );
  gWrap.position.set(p0X, 1.75, 1.4);
  bGroup.add(gWrap);

  const gCrestFront = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.68), gCrestMat);
  gCrestFront.position.set(p0X, 1.82, 1.4 + 0.415);
  bGroup.add(gCrestFront);

  // 右3 outer pillar (p1): black "G STORE" wrap + official G STORE logo + round glowing blue G STORE sign
  const p1X = -p0Sign * (bayLen * 0.5);
  const gsWrap = new THREE.Mesh(
    new THREE.BoxGeometry(0.81, 2.4, 0.81),
    new THREE.MeshStandardMaterial({ color: 0x1e2229, roughness: 0.5 })
  );
  gsWrap.position.set(p1X, 1.75, 1.4);
  bGroup.add(gsWrap);

  const gsFrontLogo = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.26), gStoreMat);
  gsFrontLogo.position.set(p1X, 1.85, 1.4 + 0.415);
  bGroup.add(gsFrontLogo);

  const gSign = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.36, 0.14, 24),
    new THREE.MeshStandardMaterial({ color: 0x104394, roughness: 0.4 })
  );
  gSign.rotation.z = Math.PI / 2;
  gSign.position.set(p1X - p0Sign * 0.55, 2.65, 1.4);
  bGroup.add(gSign);

  for (const sSide of [-1, 1]) {
    const gSignFace = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.22), gStoreMat);
    gSignFace.rotation.y = sSide > 0 ? Math.PI / 2 : -Math.PI / 2;
    gSignFace.position.set(p1X - p0Sign * 0.55 + sSide * 0.075, 2.65, 1.4);
    bGroup.add(gSignFace);
  }

  return bGroup;
}

function createGStore(p0, p2, whiteTileWallMat, steelDoorMat) {
  const gGroup = new THREE.Group();
  const midX = (p0.outer.x + p2.outer.x) * 0.5;
  const midZ = (p0.outer.z + p2.outer.z) * 0.5;
  const span = Math.hypot(p2.outer.x - p0.outer.x, p2.outer.z - p0.outer.z);
  const outNx = (p0.outNormal.x + p2.outNormal.x) * 0.5;
  const outNz = (p0.outNormal.z + p2.outNormal.z) * 0.5;
  const nLen = Math.hypot(outNx, outNz) || 1;
  const nx = outNx / nLen;
  const nz = outNz / nLen;

  gGroup.position.set(midX + nx * 1.4, 0, midZ + nz * 1.4);
  gGroup.lookAt(midX - nx * 5, 0, midZ - nz * 5);

  const storeMat = new THREE.MeshStandardMaterial({ color: 0x16243d, roughness: 0.55 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    roughness: 0.15,
    metalness: 0.2,
    transparent: true,
    opacity: 0.32,
  });

  // Plain off-white wall + continuous blue horizontal band + folding tables + utility cabinet (matching Photo a2a9c8a7)
  const offWhiteMat = new THREE.MeshStandardMaterial({ color: 0xdeddd8, roughness: 0.78 });
  const blueBandMat = new THREE.MeshStandardMaterial({ color: 0x104394, roughness: 0.55 });
  const wallZ = -0.8; // aligns flush with bay 16 (2.2m outward)

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(span + 0.3, 4.5, 0.24), offWhiteMat);
  backWall.position.set(0, 2.25, wallZ);
  gGroup.add(backWall);

  const blueBand = new THREE.Mesh(new THREE.BoxGeometry(span + 0.32, 0.72, 0.26), blueBandMat);
  blueBand.position.set(0, 2.52, wallZ + 0.01);
  gGroup.add(blueBand);

  // Two grey folding tables & white utility cabinet along the wall
  const tableMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.65 });
  const legMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });
  const tableTop = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.06, 0.74), tableMat);
  tableTop.position.set(-span * 0.12, 0.74, wallZ + 0.55);
  gGroup.add(tableTop);
  for (const lx of [-1.0, 1.0]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.74, 0.64), legMat);
    leg.position.set(-span * 0.12 + lx, 0.37, wallZ + 0.55);
    gGroup.add(leg);
  }

  const utilBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.85, 1.05, 0.55),
    new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.55 })
  );
  utilBox.position.set(span * 0.24, 0.525, wallZ + 0.35);
  gGroup.add(utilBox);

  return gGroup;
}

function createRecessedGateBay(p0, p1, mats) {
  const gateGroup = new THREE.Group();
  const dx = p1.outer.x - p0.outer.x;
  const dz = p1.outer.z - p0.outer.z;
  const bayLen = Math.hypot(dx, dz);

  const midX = (p0.outer.x + p1.outer.x) * 0.5;
  const midZ = (p0.outer.z + p1.outer.z) * 0.5;
  const outNx = (p0.outNormal.x + p1.outNormal.x) * 0.5;
  const outNz = (p0.outNormal.z + p1.outNormal.z) * 0.5;
  const nLen = Math.hypot(outNx, outNz) || 1;
  const nx = outNx / nLen;
  const nz = outNz / nLen;

  // Position origin at outer pillar midpoint, facing inward (-nx, -nz)
  gateGroup.position.set(midX, 0, midZ);
  gateGroup.lookAt(midX - nx * 5, 0, midZ - nz * 5);

  const depth = 5.8; // extends 5.8m outward
  // Side tiled walls enclosing the recessed gate alcove (0 .. -5.8m along local Z)
  for (const sideSign of [-1, 1]) {
    const sideX = sideSign * (bayLen * 0.5);
    const sideH = sideSign < 0 ? 5.8 : 4.5;
    const sWall = new THREE.Mesh(new THREE.BoxGeometry(0.28, sideH, depth), mats.whiteTileWallMat);
    sWall.position.set(sideX, sideH * 0.5, -depth * 0.5);
    gateGroup.add(sWall);

    for (const sy of [2.1, 3.25]) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, depth), mats.stripeMat);
      stripe.position.set(sideX, sy, -depth * 0.5);
      gateGroup.add(stripe);
    }
  }

  // Ceiling soffit covering the recessed alcove (z = -2.2 .. -5.8m, y = 3.75m)
  const soffit = new THREE.Mesh(
    new THREE.BoxGeometry(bayLen + 0.3, 0.22, depth - 2.0),
    mats.materials.concreteMat
  );
  soffit.position.set(0, 3.86, -(2.0 + (depth - 2.0) * 0.5));
  gateGroup.add(soffit);

  // Fubon blue header beam at the outer end (replaces yellow fascia in Photo 83475fd8)
  const fubonBlueMat = new THREE.MeshStandardMaterial({ color: 0x16346e, roughness: 0.5 });
  const header = new THREE.Mesh(new THREE.BoxGeometry(bayLen + 0.2, 0.92, 0.32), fubonBlueMat);
  header.position.set(0, 3.31, -depth);
  gateGroup.add(header);

  // Twin horizontal fluorescent tubes mounted on the front of the blue header
  for (const lx of [-bayLen * 0.24, bayLen * 0.24]) {
    const tube = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.08, 0.08),
      mats.materials.lightStripMat
    );
    tube.position.set(lx, 3.28, -depth + 0.19);
    gateGroup.add(tube);
  }

  // Semi-transparent horizontal-slat metallic roll-up grille across the outer opening
  const shCanvas = document.createElement('canvas');
  shCanvas.width = 256;
  shCanvas.height = 512;
  const shCtx = shCanvas.getContext('2d');
  shCtx.clearRect(0, 0, 256, 512);
  for (let y = 0; y < 512; y += 12) {
    shCtx.fillStyle = 'rgba(205, 212, 220, 0.92)';
    shCtx.fillRect(0, y, 256, 6);
    shCtx.fillStyle = 'rgba(130, 140, 152, 0.85)';
    shCtx.fillRect(0, y + 6, 256, 2);
  }
  shCtx.fillStyle = '#5a626e';
  for (const vx of [0, 125, 250]) {
    shCtx.fillRect(vx, 0, 6, 512);
  }
  const shTex = new THREE.CanvasTexture(shCanvas);
  shTex.wrapS = THREE.RepeatWrapping;
  shTex.repeat.set(3, 1);
  shTex.colorSpace = THREE.SRGBColorSpace;

  const grilleMat = new THREE.MeshStandardMaterial({
    map: shTex,
    roughness: 0.4,
    metalness: 0.6,
    transparent: true,
    alphaTest: 0.08,
    side: THREE.DoubleSide,
  });
  const grille = new THREE.Mesh(new THREE.PlaneGeometry(bayLen, 2.85), grilleMat);
  grille.position.set(0, 1.425, -depth);
  gateGroup.add(grille);

  return gateGroup;
}

function createLockerBank(p0, p1, materials) {
  const lGroup = new THREE.Group();
  const dx = p1.outer.x - p0.outer.x;
  const dz = p1.outer.z - p0.outer.z;
  const bayLen = Math.hypot(dx, dz);

  const midX = (p0.outer.x + p1.outer.x) * 0.5;
  const midZ = (p0.outer.z + p1.outer.z) * 0.5;
  const outNx = (p0.outNormal.x + p1.outNormal.x) * 0.5;
  const outNz = (p0.outNormal.z + p1.outNormal.z) * 0.5;
  const nLen = Math.hypot(outNx, outNz) || 1;
  const nx = outNx / nLen;
  const nz = outNz / nLen;

  lGroup.position.set(midX + nx * 2.2, 0, midZ + nz * 2.2);
  lGroup.lookAt(midX - nx * 5, 0, midZ - nz * 5);

  // Off-white upper wall + deep navy backing wall (y = 0 .. 2.65m)
  const offWhiteMat = new THREE.MeshStandardMaterial({ color: 0xdeddd8, roughness: 0.78 });
  const navyWallMat = new THREE.MeshStandardMaterial({ color: 0x133066, roughness: 0.55 });

  const wallUpper = new THREE.Mesh(new THREE.BoxGeometry(bayLen + 0.6, 2.0, 0.28), offWhiteMat);
  wallUpper.position.set(0, 3.65, -0.14);
  lGroup.add(wallUpper);

  const wallLower = new THREE.Mesh(new THREE.BoxGeometry(bayLen + 0.6, 2.65, 0.28), navyWallMat);
  wallLower.position.set(0, 1.325, -0.14);
  lGroup.add(wallLower);

  // Procedural sky-blue Fubon Guardians coin-operated locker front texture (Photo b76c2e51)
  const lkCanvas = document.createElement('canvas');
  lkCanvas.width = 1024;
  lkCanvas.height = 512;
  const ctx = lkCanvas.getContext('2d');
  ctx.fillStyle = '#2596e8';
  ctx.fillRect(0, 0, 1024, 512);

  // 8 columns x 3 rows of locker doors
  const cols = 8;
  const rows = 3;
  const colW = 1024 / cols;
  const rowH = 390 / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * colW;
      const y = r * rowH;
      if (c === 4 && r === 1) {
        // Central touchscreen kiosk panel
        ctx.fillStyle = '#1e78c8';
        ctx.fillRect(x + 4, y + 4, colW - 8, rowH - 8);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(x + 24, y + 22, colW - 48, rowH - 52);
      } else {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#4cb5f5' : '#35a2ec';
        ctx.fillRect(x + 4, y + 4, colW - 8, rowH - 8);
        // Subtle player silhouette/badge + green latch LED
        ctx.fillStyle = 'rgba(15, 42, 92, 0.28)';
        ctx.beginPath();
        ctx.arc(x + colW * 0.5, y + rowH * 0.45, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(x + colW - 14, y + rowH * 0.5 - 5, 6, 10);
      }
      ctx.strokeStyle = '#0f3b7a';
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 2, y + 2, colW - 4, rowH - 4);
    }
  }

  // Deep blue bottom plinth with "FUBON GUARDIANS"
  ctx.fillStyle = '#103c85';
  ctx.fillRect(0, 392, 1024, 120);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 74px "Noto Sans TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FUBON GUARDIANS', 512, 476);

  const lkTex = new THREE.CanvasTexture(lkCanvas);
  lkTex.colorSpace = THREE.SRGBColorSpace;

  const lockerW = Math.min(4.5, bayLen * 0.84);
  const lockerH = 1.98;
  const lockerD = 0.56;
  const lockerBody = new THREE.Mesh(
    new THREE.BoxGeometry(lockerW, lockerH, lockerD),
    new THREE.MeshStandardMaterial({ color: 0x155799, roughness: 0.45 })
  );
  lockerBody.position.set(0, lockerH * 0.5, lockerD * 0.5);
  lGroup.add(lockerBody);

  const lockerFront = new THREE.Mesh(
    new THREE.PlaneGeometry(lockerW - 0.04, lockerH - 0.04),
    new THREE.MeshStandardMaterial({ map: lkTex, roughness: 0.4 })
  );
  lockerFront.position.set(0, lockerH * 0.5, lockerD + 0.01);
  lGroup.add(lockerFront);

  return lGroup;
}

function createSmallTileWallTexture(baseHex) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(0,0,0,0.16)';
  ctx.lineWidth = 1;
  for (let p = 0; p < size; p += 16) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 3);
  return tex;
}
