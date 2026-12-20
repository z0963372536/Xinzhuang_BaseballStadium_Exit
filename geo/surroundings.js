import * as THREE from 'three';

/**
 * Builds the nighttime Xinzhuang Sports Park surroundings outside the 2F stadium:
 * 1. Dark park grass ground & 1B-side Scenic Lake (景觀湖) below the 2F concourse
 * 2. Lakeside tree silhouettes & warm-amber park path lamps (Photo 1433c393)
 * 3. Iconic Xinzhuang Sports Park Clock Tower (鐘樓 / 塔樓) beyond the 1B outfield
 * 4. Distant Hexing St. / Fuxing Rd. city apartment silhouettes with sparse night windows
 */
export function buildSurroundings(scene) {
  const group = new THREE.Group();
  const groundY = -3.8;

  // 1. Wide dark park ground plane beneath and around the stadium
  const parkGroundMat = new THREE.MeshStandardMaterial({
    color: 0x0f1a14,
    roughness: 0.95,
  });
  const parkGround = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), parkGroundMat);
  parkGround.rotation.x = -Math.PI / 2;
  parkGround.position.set(0, groundY, -55);
  parkGround.receiveShadow = true;
  group.add(parkGround);

  // 2. Scenic Lake (景觀湖) on the 1st-base / East side (x > 46, z = -10 .. -108)
  const lakeMat = new THREE.MeshStandardMaterial({
    color: 0x08161b,
    roughness: 0.14,
    metalness: 0.72,
  });
  const lakeShape = new THREE.Shape();
  lakeShape.moveTo(46, -16);
  lakeShape.bezierCurveTo(58, -8, 86, -14, 102, -34);
  lakeShape.bezierCurveTo(116, -54, 110, -86, 88, -104);
  lakeShape.bezierCurveTo(68, -116, 48, -98, 46, -72);
  lakeShape.bezierCurveTo(44, -48, 40, -28, 46, -16);

  const lakeGeo = new THREE.ShapeGeometry(lakeShape, 24);
  const lake = new THREE.Mesh(lakeGeo, lakeMat);
  lake.rotation.x = -Math.PI / 2;
  lake.position.y = groundY + 0.06;
  group.add(lake);

  // 3. Lakeside & park tree silhouettes (InstancedMesh for low draw-call overhead)
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x1b1714, roughness: 0.95 });
  const crownMat = new THREE.MeshStandardMaterial({ color: 0x102217, roughness: 0.9 });
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 2.4, 6);
  const crownGeo = new THREE.DodecahedronGeometry(2.1, 1);

  const treeCoords = [
    // Along 1B lakeside path (seen from B7-B11 railings)
    [43, -24, 1.0],
    [46, -34, 1.15],
    [52, -45, 0.95],
    [58, -56, 1.2],
    [62, -68, 1.05],
    [60, -80, 1.15],
    [54, -92, 1.0],
    [72, -96, 1.25],
    [86, -92, 1.1],
    [98, -76, 1.15],
    [104, -56, 1.2],
    [96, -34, 1.05],
    // Outfield park trees
    [28, -112, 1.25],
    [12, -118, 1.15],
    [-8, -120, 1.2],
    [-26, -116, 1.1],
    [-44, -108, 1.15],
    // 3B / Hexing St. sidewalk trees
    [-48, -86, 1.0],
    [-38, -68, 0.95],
    [-28, -48, 1.05],
    [-20, -28, 0.95],
  ];

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeCoords.length);
  const dummy = new THREE.Object3D();

  treeCoords.forEach(([tx, tz, sc], idx) => {
    dummy.position.set(tx, groundY + 1.2 * sc, tz);
    dummy.scale.set(sc, sc, sc);
    dummy.rotation.y = idx * 0.9;
    dummy.updateMatrix();
    trunks.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(tx, groundY + 3.1 * sc, tz);
    dummy.scale.set(sc * 1.15, sc * 0.92, sc * 1.15);
    dummy.updateMatrix();
    crowns.setMatrixAt(idx, dummy.matrix);
  });
  group.add(trunks, crowns);

  // 4. Warm-amber lakeside park post lamps (Photo 1433c393)
  const lampPostMat = new THREE.MeshStandardMaterial({ color: 0x263230, roughness: 0.6 });
  const lampBulbMat = new THREE.MeshStandardMaterial({
    color: 0xffd28a,
    emissive: new THREE.Color(0xffb347),
    emissiveIntensity: 0.95,
    roughness: 0.3,
  });
  const lampCoords = [
    [47, -28],
    [54, -50],
    [60, -72],
    [76, -90],
  ];
  for (const [lx, lz] of lampCoords) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.3, 8), lampPostMat);
    post.position.set(lx, groundY + 1.15, lz);
    group.add(post);

    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.28, 8), lampBulbMat);
    head.position.set(lx, groundY + 2.35, lz);
    group.add(head);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.16, 8), lampPostMat);
    cap.position.set(lx, groundY + 2.55, lz);
    group.add(cap);

    const glow = new THREE.PointLight(0xffb85c, 2.8, 16, 1.6);
    glow.position.set(lx, groundY + 2.3, lz);
    group.add(glow);
  }

  // 5. Xinzhuang Sports Park Clock Tower (鐘樓 / 塔樓) beyond 1B outfield (Photo 1433c393)
  const towerGroup = new THREE.Group();
  towerGroup.position.set(82, groundY, -78);

  const towerBodyMat = new THREE.MeshStandardMaterial({ color: 0x2c323b, roughness: 0.85 });
  const towerRoofMat = new THREE.MeshStandardMaterial({ color: 0x16382d, roughness: 0.65 });
  const clockFaceMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: new THREE.Color(0xfde68a),
    emissiveIntensity: 0.55,
    roughness: 0.4,
  });

  // Lower & upper tower shaft
  const baseShaft = new THREE.Mesh(new THREE.BoxGeometry(5.6, 10.5, 5.6), towerBodyMat);
  baseShaft.position.y = 5.25;
  towerGroup.add(baseShaft);

  const belfry = new THREE.Mesh(new THREE.BoxGeometry(4.6, 3.8, 4.6), towerBodyMat);
  belfry.position.y = 12.4;
  towerGroup.add(belfry);

  // Pointed green pyramidal roof + spire
  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.1, 4.2, 4), towerRoofMat);
  roof.position.y = 16.4;
  roof.rotation.y = Math.PI / 4;
  towerGroup.add(roof);

  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, 2.0, 6), lampPostMat);
  spire.position.y = 19.3;
  towerGroup.add(spire);

  // Glowing clock faces on all 4 sides of the belfry
  const clockGeo = new THREE.CircleGeometry(0.85, 16);
  for (const [cx, cz, ry] of [
    [0, -2.32, Math.PI],
    [0, 2.32, 0],
    [-2.32, 0, -Math.PI / 2],
    [2.32, 0, Math.PI / 2],
  ]) {
    const face = new THREE.Mesh(clockGeo, clockFaceMat);
    face.position.set(cx, 12.5, cz);
    face.rotation.y = ry;
    towerGroup.add(face);
  }
  group.add(towerGroup);

  // 6. Distant city skyline silhouettes (Hexing St. / Fuxing Rd. / Park Rd.)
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
    const radius = 128 + ((i * 37) % 34);
    const bx = Math.cos(angle) * radius;
    const bz = -50 + Math.sin(angle) * radius;
    const bw = 12 + ((i * 19) % 14);
    const bd = 10 + ((i * 13) % 10);
    const bh = 14 + ((i * 29) % 24);

    const bldg = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), bldgMat);
    bldg.position.set(bx, groundY + bh * 0.5, bz);
    bldg.rotation.y = -angle;
    group.add(bldg);

    // Sparse late-night apartment windows facing the stadium
    if (i % 2 === 0) {
      for (let w = 0; w < 2; w++) {
        const win = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.4), winMat);
        const wy = groundY + bh * (0.42 + w * 0.24);
        const dirToCenter = new THREE.Vector3(-bx, 0, -50 - bz).normalize();
        win.position.set(
          bx + dirToCenter.x * (bd * 0.52),
          wy,
          bz + dirToCenter.z * (bd * 0.52)
        );
        win.lookAt(0, wy, -50);
        group.add(win);
      }
    }
  }

  scene.add(group);
  return group;
}
