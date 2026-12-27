import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { PILLAR_PAIRS } from './layout.js';

/**
 * Builds the nighttime Xinzhuang Sports Park surroundings strictly OUTSIDE the stadium:
 * Stadium outer perimeter (home plate z=-12 to scoreboards z=-168, wings x=±75)
 * fits inside radius ~96m centered at (0, -95). All surroundings sit beyond radius >= 98m.
 */
export function buildSurroundings(scene) {
  const group = new THREE.Group();
  const groundY = -6.34; // Covers excess outer corners of fieldPlane (-6.4) beyond 88m stadium perimeter
  const centerZ = -95;

  // 1. Wide dark park ground ring strictly OUTSIDE the stadium (inner hole radius = 88m)
  const parkGroundMat = new THREE.MeshStandardMaterial({
    color: 0x0c1016,
    roughness: 0.96,
    envMapIntensity: 0.15,
  });
  const parkGround = new THREE.Mesh(new THREE.RingGeometry(88, 320, 64), parkGroundMat);
  parkGround.rotation.x = -Math.PI / 2;
  parkGround.position.set(0, groundY, centerZ);
  parkGround.receiveShadow = true;
  group.add(parkGround);

  // 2. Scenic Lake (景觀湖) strictly outside the 1st-base / East side (x = 88 .. 136, z = -14 .. -92)
  //    Note: Shape 2D +Y maps to -Z after rotation.x = -PI/2
  const lakeMat = new THREE.MeshStandardMaterial({
    color: 0x050a10,
    roughness: 0.24,
    metalness: 0.45,
    envMapIntensity: 0.22,
  });
  const lakeShape = new THREE.Shape();
  lakeShape.moveTo(90, 14);
  lakeShape.bezierCurveTo(108, 10, 132, 22, 136, 46);
  lakeShape.bezierCurveTo(140, 72, 128, 94, 108, 96);
  lakeShape.bezierCurveTo(92, 98, 86, 76, 88, 52);
  lakeShape.bezierCurveTo(90, 32, 82, 20, 90, 14);

  const lakeGeo = new THREE.ShapeGeometry(lakeShape, 24);
  const lake = new THREE.Mesh(lakeGeo, lakeMat);
  lake.rotation.x = -Math.PI / 2;
  lake.position.y = groundY + 0.08;
  group.add(lake);

  // 3. Lakeside & park trees (instant low-poly placeholders swapped out once CC-BY .glb trees load)
  const placeholderGroup = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x1b1714, roughness: 0.95 });
  const crownMat = new THREE.MeshStandardMaterial({ color: 0x102217, roughness: 0.9 });
  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.34, 2.8, 6);
  const crownGeo = new THREE.DodecahedronGeometry(2.5, 1);

  const treeCoords = [
    // Near shore of Scenic Lake right outside B6-B11 railings & skybridge (Photo a8416a02)
    [76, -34, 1.05],
    [78, -46, 1.2],
    [79, -58, 1.15],
    [80, -70, 1.25],
    [82, -82, 1.1],
    [85, -94, 1.2],
    [82, -40, 1.1],
    [81, -56, 1.25],
    [82, -72, 1.05],
    [84, -90, 1.2],
    [94, -106, 1.15],
    [108, -112, 1.1],
    [122, -128, 1.25],
    [140, -112, 1.15],
    [144, -88, 1.2],
    [144, -64, 1.25],
    [142, -40, 1.1],
    [152, -104, 1.2],
    [154, -76, 1.25],
    [146, -44, 1.1],
    // Behind outfield scoreboards (z < -195)
    [48, -196, 1.3],
    [18, -202, 1.2],
    [-16, -202, 1.25],
    [-52, -194, 1.2],
    // Outside 3B / Hexing St. & Fuxing Rd. northwest park grove (Photo 8419b8b2)
    [-98, -148, 1.15],
    [-112, -160, 1.25],
    [-124, -144, 1.1],
    [-108, -132, 1.2],
    [-128, -124, 1.05],
    [-104, -118, 1.1],
    [-118, -104, 1.25],
    [-102, -88, 1.2],
    [-122, -82, 1.1],
    [-96, -58, 1.05],
    [-110, -52, 1.2],
    [-90, -40, 1.15],
    [-82, -32, 1.0],
    [-74, -22, 1.1],
    [-86, -172, 1.2],
    [-68, -184, 1.25],
    [-102, -176, 1.15],
  ].filter(([tx, tz]) => Math.hypot(tx, tz - centerZ) > 94);

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeCoords.length);
  const dummy = new THREE.Object3D();

  treeCoords.forEach(([tx, tz, sc], idx) => {
    dummy.position.set(tx, groundY + 1.4 * sc, tz);
    dummy.scale.set(sc, sc, sc);
    dummy.rotation.y = idx * 0.9;
    dummy.updateMatrix();
    trunks.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(tx, groundY + 3.6 * sc, tz);
    dummy.scale.set(sc * 1.15, sc * 0.92, sc * 1.15);
    dummy.updateMatrix();
    crowns.setMatrixAt(idx, dummy.matrix);
  });
  placeholderGroup.add(trunks, crowns);
  group.add(placeholderGroup);

  // Load real CC-BY .glb tree models (broadleaf, weeping willow by lake, palm trees by Sports Center)
  const gltfLoader = new GLTFLoader();
  gltfLoader.setMeshoptDecoder(MeshoptDecoder);
  const normalizeModelToHeight = (root, targetHeight) => {
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const scale = size.y > 0.001 ? targetHeight / size.y : 1;

    // Darken daytime GLB leaf/bark albedo & environment reflection for nighttime park realism
    root.traverse((obj) => {
      if (!obj.isMesh || !obj.material) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!m) continue;
        if (m.color) m.color.multiplyScalar(0.3);
        if (typeof m.envMapIntensity === 'number') m.envMapIntensity = 0.22;
        if (typeof m.roughness === 'number') m.roughness = Math.max(m.roughness, 0.88);
        m.needsUpdate = true;
      }
    });

    const wrapper = new THREE.Group();
    root.scale.multiplyScalar(scale);
    root.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
    wrapper.add(root);
    return wrapper;
  };

  // 3a. Broadleaf trees (Sereib) around park & lake
  gltfLoader.load(
    `${import.meta.env.BASE_URL}assets/models/` + encodeURIComponent('broadleaf tree_ccby_Sereib.glb'),
    (gltf) => {
      const proto = normalizeModelToHeight(gltf.scene, 6.8);
      placeholderGroup.visible = false;
      treeCoords.forEach(([tx, tz, sc], idx) => {
        const tree = proto.clone();
        tree.position.set(tx, groundY, tz);
        tree.scale.setScalar(sc * 0.95);
        tree.rotation.y = idx * 1.1;
        group.add(tree);
      });
    },
    undefined,
    () => {}
  );

  // 3b. Weeping willows (Pasha) along the dry Scenic Lake shoreline (Photo 1433c393 & a8416a02)
  const willowCoords = [
    [84, -28, 1.0],
    [83, -64, 1.1],
    [86, -86, 1.05],
    [118, -100, 1.05],
    [140, -44, 0.95],
    [138, -74, 1.0],
  ];
  gltfLoader.load(
    `${import.meta.env.BASE_URL}assets/models/weeping_willow_ccby_Pasha.glb`,
    (gltf) => {
      const proto = normalizeModelToHeight(gltf.scene, 6.4);
      willowCoords.forEach(([wx, wz, sc], idx) => {
        const tree = proto.clone();
        tree.position.set(wx, groundY, wz);
        tree.scale.setScalar(sc);
        tree.rotation.y = idx * 1.7;
        group.add(tree);
      });
    },
    undefined,
    () => {}
  );

  // 3c. Palm trees (UPWARD) in front of Sports Center (Photo 3d7c6bbc) & 3B park corner (Photo 8419b8b2)
  const palmCoords = [
    [22, 16, 1.0],
    [32, 13, 1.05],
    [42, 10, 0.95],
    [52, 7, 1.05],
    [62, 4, 1.0],
    [72, 1, 0.95],
    // 3B / Hexing St. sidewalk & park edge
    [-92, -68, 1.0],
    [-96, -98, 1.05],
    [-100, -130, 0.95],
    [-88, -158, 1.05],
    [-74, -174, 1.0],
  ];
  gltfLoader.load(
    `${import.meta.env.BASE_URL}assets/models/plant_series__palm_tree_ccby_UPWARD.glb`,
    (gltf) => {
      const proto = normalizeModelToHeight(gltf.scene, 9.2);
      palmCoords.forEach(([px, pz, sc], idx) => {
        const tree = proto.clone();
        tree.position.set(px, groundY, pz);
        tree.scale.setScalar(sc);
        tree.rotation.y = idx * 1.3;
        group.add(tree);
      });
    },
    undefined,
    () => {}
  );

  // 4. Warm-amber lakeside park post lamps (outside 1B railing along the shore)
  const lampPostMat = new THREE.MeshStandardMaterial({ color: 0x263230, roughness: 0.6 });
  const lampBulbMat = new THREE.MeshStandardMaterial({
    color: 0xffd28a,
    emissive: new THREE.Color(0xffb347),
    emissiveIntensity: 0.95,
    roughness: 0.3,
  });
  const lampCoords = [
    [85, -24],
    [83, -46],
    [84, -72],
    [94, -96],
  ];
  for (const [lx, lz] of lampCoords) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 2.5, 8), lampPostMat);
    post.position.set(lx, groundY + 1.25, lz);
    group.add(post);

    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.3, 8), lampBulbMat);
    head.position.set(lx, groundY + 2.55, lz);
    group.add(head);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.18, 8), lampPostMat);
    cap.position.set(lx, groundY + 2.78, lz);
    group.add(cap);

    const glow = new THREE.PointLight(0xffb85c, 3.2, 18, 1.5);
    glow.position.set(lx, groundY + 2.5, lz);
    group.add(glow);
  }

  // 5. Xinzhuang Sports Park Clock Tower (鐘樓 / 景觀樓) on the central park avenue east of the Scenic Lake (Photo e492f078)
  const towerGroup = new THREE.Group();
  towerGroup.position.set(152, groundY, -52);

  const towerBodyMat = new THREE.MeshStandardMaterial({ color: 0x2c323b, roughness: 0.85 });
  const towerRoofMat = new THREE.MeshStandardMaterial({ color: 0x16382d, roughness: 0.65 });
  const clockFaceMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: new THREE.Color(0xfde68a),
    emissiveIntensity: 0.55,
    roughness: 0.4,
  });

  const baseShaft = new THREE.Mesh(new THREE.BoxGeometry(6.0, 12.0, 6.0), towerBodyMat);
  baseShaft.position.y = 6.0;
  towerGroup.add(baseShaft);

  const belfry = new THREE.Mesh(new THREE.BoxGeometry(5.0, 4.2, 5.0), towerBodyMat);
  belfry.position.y = 14.1;
  towerGroup.add(belfry);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.4, 4.6, 4), towerRoofMat);
  roof.position.y = 18.5;
  roof.rotation.y = Math.PI / 4;
  towerGroup.add(roof);

  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 2.2, 6), lampPostMat);
  spire.position.y = 21.8;
  towerGroup.add(spire);

  const clockGeo = new THREE.CircleGeometry(0.95, 16);
  for (const [cx, cz, ry] of [
    [0, -2.52, Math.PI],
    [0, 2.52, 0],
    [-2.52, 0, -Math.PI / 2],
    [2.52, 0, Math.PI / 2],
  ]) {
    const face = new THREE.Mesh(clockGeo, clockFaceMat);
    face.position.set(cx, 14.2, cz);
    face.rotation.y = ry;
    towerGroup.add(face);
  }
  group.add(towerGroup);

  // 5b. Xinzhuang Civil Sports Center (新莊國民運動中心) south of the Scenic Lake (Photo e492f078)
  //     Tall main building on the Hexing St. (-X) side, skywalk ramp sloping down toward park avenue (+X, -Z)
  const scGroup = new THREE.Group();
  scGroup.position.set(44, groundY, 26);
  scGroup.rotation.y = Math.PI * 0.86;

  const scWallMat = new THREE.MeshStandardMaterial({ color: 0x222832, roughness: 0.86 });
  const scGlassMat = new THREE.MeshStandardMaterial({
    color: 0x121d2b,
    roughness: 0.2,
    metalness: 0.65,
  });
  const scRoofGrassMat = new THREE.MeshStandardMaterial({ color: 0x162b1c, roughness: 0.9 });
  const scLobbyGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: new THREE.Color(0xfbbf24),
    emissiveIntensity: 0.35,
    roughness: 0.5,
  });

  // Sweeping arched/sloped skywalk roof shell (rises from left ramp up to right main block)
  const rampShape = new THREE.Shape();
  rampShape.moveTo(-34, 0);
  rampShape.lineTo(-34, 2.2);
  rampShape.quadraticCurveTo(-6, 13.5, 24, 15.2);
  rampShape.lineTo(32, 15.2);
  rampShape.lineTo(32, 13.6);
  rampShape.quadraticCurveTo(-4, 11.8, -32, 0.8);
  rampShape.lineTo(-32, 0);
  const rampGeo = new THREE.ExtrudeGeometry(rampShape, { depth: 18, bevelEnabled: false });
  rampGeo.translate(0, 0, -9);
  const rampRoof = new THREE.Mesh(rampGeo, scWallMat);
  scGroup.add(rampRoof);

  // Subtle green grass strip along the upper skywalk roof
  const grassRamp = new THREE.Mesh(new THREE.BoxGeometry(46, 0.35, 14), scRoofGrassMat);
  grassRamp.position.set(-4, 10.6, 0);
  grassRamp.rotation.z = 0.24;
  scGroup.add(grassRamp);

  // Lower & mid recessed concrete volumes + dark glass window bands under the skywalk
  const lowerHall = new THREE.Mesh(new THREE.BoxGeometry(34, 6.8, 16), scWallMat);
  lowerHall.position.set(-6, 3.4, 0);
  scGroup.add(lowerHall);

  const upperHall = new THREE.Mesh(new THREE.BoxGeometry(28, 12.6, 16.5), scWallMat);
  upperHall.position.set(14, 6.3, 0);
  scGroup.add(upperHall);

  // Dark curtain-wall glass bands + dim late-night lobby windows
  const glassBand = new THREE.Mesh(new THREE.BoxGeometry(52, 3.4, 16.8), scGlassMat);
  glassBand.position.set(2, 4.2, 0);
  scGroup.add(glassBand);

  const dimWindow = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 2.2), scLobbyGlowMat);
  dimWindow.position.set(12, 2.4, 8.45);
  scGroup.add(dimWindow);

  // Tall right-side stairwell tower (Signature vertical feature in Photo 3d7c6bbc)
  const stairTower = new THREE.Mesh(new THREE.BoxGeometry(9.5, 17.5, 19), scWallMat);
  stairTower.position.set(26, 8.75, 0.5);
  scGroup.add(stairTower);

  group.add(scGroup);

  // 5c. 3rd-Base Exterior Pedestrian Ramp & Connecting Bridge (Photo 532e454f)
  //     Connects 2F concourse near bay 4 (y=0) out 11.5m and slopes down to groundY (-6.34) toward Home Plate
  const rampDeckMat = new THREE.MeshStandardMaterial({ color: 0x5d646e, roughness: 0.85 });
  const rampPierMat = new THREE.MeshStandardMaterial({ color: 0x484e57, roughness: 0.88 });
  const rampRailMat = new THREE.MeshStandardMaterial({ color: 0x8b939e, roughness: 0.45, metalness: 0.5 });

  const rampOffset = 11.5;
  const rampHalfW = 2.4;
  const startIdx = 4;
  const endIdx = 13;

  // Connecting bridge from exterior wall (outside bay 3/4, d=4.5m) out to ramp landing
  const pBridge = PILLAR_PAIRS[startIdx];
  const brStartDist = 4.5;
  const brY = -0.18;
  const brStart = new THREE.Vector3(
    pBridge.outer.x + pBridge.outNormal.x * brStartDist,
    brY,
    pBridge.outer.z + pBridge.outNormal.z * brStartDist
  );
  const brEnd = new THREE.Vector3(
    pBridge.outer.x + pBridge.outNormal.x * rampOffset,
    brY,
    pBridge.outer.z + pBridge.outNormal.z * rampOffset
  );
  const brLen = brStart.distanceTo(brEnd);
  const brDeck = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.28, brLen), rampDeckMat);
  brDeck.position.copy(brStart).add(brEnd).multiplyScalar(0.5);
  brDeck.lookAt(brEnd);
  group.add(brDeck);

  // Sloping ramp segments from bay 4 (y=-0.18) down to bay 13 (groundY = -6.34)
  for (let i = startIdx; i < endIdx; i++) {
    const pA = PILLAR_PAIRS[i];
    const pB = PILLAR_PAIRS[i + 1];
    const tA = (i - startIdx) / (endIdx - startIdx);
    const tB = (i + 1 - startIdx) / (endIdx - startIdx);
    const yA = THREE.MathUtils.lerp(brY, groundY + 0.15, tA);
    const yB = THREE.MathUtils.lerp(brY, groundY + 0.15, tB);

    const aPos = new THREE.Vector3(
      pA.outer.x + pA.outNormal.x * rampOffset,
      yA,
      pA.outer.z + pA.outNormal.z * rampOffset
    );
    const bPos = new THREE.Vector3(
      pB.outer.x + pB.outNormal.x * rampOffset,
      yB,
      pB.outer.z + pB.outNormal.z * rampOffset
    );

    const segLen = aPos.distanceTo(bPos) + 0.15;
    const segDeck = new THREE.Mesh(new THREE.BoxGeometry(rampHalfW * 2, 0.3, segLen), rampDeckMat);
    segDeck.position.copy(aPos).add(bPos).multiplyScalar(0.5);
    segDeck.lookAt(bPos);
    group.add(segDeck);

    // Side safety railings along both edges of each ramp segment
    for (const side of [-1, 1]) {
      const rOffX = pA.outNormal.x * (side * (rampHalfW - 0.12));
      const rOffZ = pA.outNormal.z * (side * (rampHalfW - 0.12));
      const rA = new THREE.Vector3(aPos.x + rOffX, yA + 0.95, aPos.z + rOffZ);
      const rB = new THREE.Vector3(bPos.x + rOffX, yB + 0.95, bPos.z + rOffZ);
      const rBar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, segLen), rampRailMat);
      rBar.position.copy(rA).add(rB).multiplyScalar(0.5);
      rBar.lookAt(rB);
      group.add(rBar);
    }

    // Concrete support piers every 2 bays
    if ((i - startIdx) % 2 === 0 && yA > groundY + 0.6) {
      const pierH = yA - groundY;
      const pier = new THREE.Mesh(new THREE.BoxGeometry(0.65, pierH, 0.65), rampPierMat);
      pier.position.set(aPos.x, groundY + pierH * 0.5, aPos.z);
      group.add(pier);
    }
  }

  // 5d. 1F Ground-level concrete substructure under 2F concourse & outer shop buildings
  //     Stops at y = -0.04 (below 2F mosaic floor y=0) so it never pokes through the concourse tiles
  const baseWallMat = new THREE.MeshStandardMaterial({ color: 0x2c323b, roughness: 0.92 });
  const baseH = -groundY - 0.04;
  for (let i = 0; i < PILLAR_PAIRS.length - 1; i++) {
    const p0 = PILLAR_PAIRS[i];
    const p1 = PILLAR_PAIRS[i + 1];
    // Match outer building projection depth so 1F wall supports booths & concourse edge
    const depth =
      i === 3 || i === 25
        ? 10.4
        : i >= 13 && i <= 15
          ? 5.2
          : i === 9 || i === 19
            ? 5.8
            : i === 8 || i === 10 || i === 18 || i === 20
              ? 4.4
              : 2.8;

    const a = new THREE.Vector3(p0.outer.x + p0.outNormal.x * depth, 0, p0.outer.z + p0.outNormal.z * depth);
    const b = new THREE.Vector3(p1.outer.x + p1.outNormal.x * depth, 0, p1.outer.z + p1.outNormal.z * depth);
    const segLen = a.distanceTo(b) + 0.4;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.6, baseH, segLen), baseWallMat);
    wall.position.set((a.x + b.x) * 0.5, groundY + baseH * 0.5, (a.z + b.z) * 0.5);
    wall.lookAt(b.x, groundY + baseH * 0.5, b.z);
    group.add(wall);
  }

  // Solid 1F block under the 8.5m outward-extending mosaic walkways alongside 11-12 buildings (bays 2 & 26)
  for (const [idx12, idx13] of [
    [3, 2],
    [26, 27],
  ]) {
    const p12 = PILLAR_PAIRS[idx12];
    const p13 = PILLAR_PAIRS[idx13];
    const wStart = {
      x: p13.outer.x + (p12.outer.x - p13.outer.x) * 0.48,
      z: p13.outer.z + (p12.outer.z - p13.outer.z) * 0.48,
    };
    const wLen = Math.hypot(p12.outer.x - wStart.x, p12.outer.z - wStart.z);
    const wDepth = 8.45;
    const midInX = (wStart.x + p12.outer.x) * 0.5;
    const midInZ = (wStart.z + p12.outer.z) * 0.5;
    const nx = p12.outNormal.x;
    const nz = p12.outNormal.z;

    const walkBlock = new THREE.Mesh(new THREE.BoxGeometry(wLen, baseH, wDepth), baseWallMat);
    walkBlock.position.set(
      midInX + nx * (wDepth * 0.5),
      groundY + baseH * 0.5,
      midInZ + nz * (wDepth * 0.5)
    );
    walkBlock.lookAt(
      midInX + nx * (wDepth + 2),
      groundY + baseH * 0.5,
      midInZ + nz * (wDepth + 2)
    );
    group.add(walkBlock);
  }

  // 5e. Dense Hexing St. (和興街) 4-5F shophouses + taller 12F landmark apartment on 3B side (Photo 96899aad)
  const hexingWallMat = new THREE.MeshStandardMaterial({ color: 0x161b24, roughness: 0.9 });
  const hexingWinMat = new THREE.MeshStandardMaterial({
    color: 0xfde68a,
    emissive: new THREE.Color(0xf59e0b),
    emissiveIntensity: 0.42,
    roughness: 0.5,
  });
  const hexingBlocks = [
    // [x, z, width(z-span), depth, height, rotY, hasRooftop, winCount]
    [-124, -18, 22, 14, 15, -0.24, false, 2],
    [-132, -44, 24, 15, 26, -0.24, true, 4],   // Taller ~8F apartment block
    [-136, -72, 26, 14, 14, -0.24, false, 2],
    [-142, -108, 32, 18, 36, -0.22, true, 6],  // Iconic ~12F landmark apartment (Photo 96899aad right)
    [-148, -144, 26, 14, 16, -0.2, false, 2],
    [-146, -174, 22, 15, 22, -0.15, true, 3],
  ];
  for (const [hx, hz, hw, hd, hh, hRot, hasTop, wCount] of hexingBlocks) {
    const blk = new THREE.Mesh(new THREE.BoxGeometry(hd, hh, hw), hexingWallMat);
    blk.position.set(hx, groundY + hh * 0.5, hz);
    blk.rotation.y = hRot;
    group.add(blk);

    if (hasTop) {
      const penthouse = new THREE.Mesh(new THREE.BoxGeometry(hd * 0.45, 3.2, hw * 0.35), hexingWallMat);
      penthouse.position.set(hx, groundY + hh + 1.6, hz);
      penthouse.rotation.y = hRot;
      group.add(penthouse);
    }

    // Sparse late-night apartment windows facing the stadium (+X)
    for (let w = 0; w < wCount; w++) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.6), hexingWinMat);
      const wy = groundY + hh * (0.28 + ((w * 0.17) % 0.58));
      const wzOff = ((w % 3) - 1) * (hw * 0.25);
      win.position.set(hx + hd * 0.51, wy, hz + wzOff);
      win.rotation.y = Math.PI / 2 + hRot;
      group.add(win);
    }
  }

  // 6. Distant city skyline silhouettes around the outer perimeter (radius 165-205m)
  const bldgMat = new THREE.MeshStandardMaterial({ color: 0x0d121b, roughness: 0.92 });
  const winMat = new THREE.MeshStandardMaterial({
    color: 0xfde68a,
    emissive: new THREE.Color(0xf59e0b),
    emissiveIntensity: 0.45,
    roughness: 0.5,
  });

  const ringCount = 36;
  for (let i = 0; i < ringCount; i++) {
    const angle = (i / ringCount) * Math.PI * 2;
    const radius = 165 + ((i * 37) % 40);
    const bx = Math.cos(angle) * radius;
    const bz = centerZ + Math.sin(angle) * radius;
    const bw = 14 + ((i * 19) % 16);
    const bd = 12 + ((i * 13) % 10);
    const bh = 16 + ((i * 29) % 26);

    const bldg = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), bldgMat);
    bldg.position.set(bx, groundY + bh * 0.5, bz);
    bldg.rotation.y = -angle;
    group.add(bldg);

    if (i % 2 === 0) {
      for (let w = 0; w < 2; w++) {
        const win = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.5), winMat);
        const wy = groundY + bh * (0.42 + w * 0.24);
        const dirToCenter = new THREE.Vector3(-bx, 0, centerZ - bz).normalize();
        win.position.set(
          bx + dirToCenter.x * (bd * 0.52),
          wy,
          bz + dirToCenter.z * (bd * 0.52)
        );
        win.lookAt(0, wy, centerZ);
        group.add(win);
      }
    }
  }

  scene.add(group);
  return group;
}
