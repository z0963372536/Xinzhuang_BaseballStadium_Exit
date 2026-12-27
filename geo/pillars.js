import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { PILLAR_PAIRS, STADIUM_LAYOUT, setTrashCanColliders } from './layout.js';
import { createSectionSignTexture } from '../posters.js';

/**
 * Places all 30 inner + 30 outer pillars, concrete base collars,
 * and "小心飛球 注意安全" stickers on the inner field-side pillars.
 */
export function buildPillars(scene, materials) {
  const group = new THREE.Group();
  const { ceilingHeight } = STADIUM_LAYOUT;
  const pillarGeo = new THREE.BoxGeometry(0.75, ceilingHeight, 0.75);
  const collarGeo = new THREE.BoxGeometry(0.84, 0.55, 0.84);
  const collarMat = new THREE.MeshStandardMaterial({ color: 0xcdcbc2, roughness: 0.85 });

  const pillarMat = materials.pillarPaintMat || materials.concreteMat;
  const trashCanPlacements = [];
  const evenPillarSlots = [];
  group.userData.evenPillarSlots = evenPillarSlots;
  for (let i = 0; i < PILLAR_PAIRS.length; i++) {
    const p = PILLAR_PAIRS[i];
    const pAngle = Math.atan2(p.outer.x - p.inner.x, p.outer.z - p.inner.z);

    const innerPillar = new THREE.Mesh(pillarGeo, pillarMat);
    innerPillar.position.set(p.inner.x, ceilingHeight / 2, p.inner.z);
    innerPillar.rotation.y = pAngle;
    innerPillar.castShadow = true;
    innerPillar.receiveShadow = true;
    group.add(innerPillar);

    // Concrete protective base collar on inner pillar
    const collar = new THREE.Mesh(collarGeo, collarMat);
    collar.position.set(p.inner.x, 0.275, p.inner.z);
    collar.rotation.y = pAngle;
    group.add(collar);

    // Projecting 2F Section Sign on inner pillars:
    // Left: 左1(14)=A1, 左3(12)=A2, 左5(10)=A3, 左7(8)=A4, 左9(6)=A5, 左10..15(5..0)=A6..A11
    // Right: 右1(15)=B1, 右3(17)=B2, 右5(19)=B3, 右7(21)=B4, 右9(23)=B5, 右10..15(24..29)=B6..B11
    let sectionCode = null;
    if (i >= 6 && i <= 14 && i % 2 === 0) {
      sectionCode = `A${1 + (14 - i) / 2}`;
    } else if (i >= 0 && i <= 5) {
      sectionCode = `A${11 - i}`;
    } else if (i >= 15 && i <= 23 && i % 2 === 1) {
      sectionCode = `B${1 + (i - 15) / 2}`;
    } else if (i >= 24 && i <= 29) {
      sectionCode = `B${i - 18}`;
    }
    if (sectionCode) {
      const signGroup = new THREE.Group();
      signGroup.userData.isSectionSign = true;
      signGroup.position.set(p.inner.x, 2.55, p.inner.z);
      signGroup.rotation.y = pAngle;

      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.48, 0.96),
        new THREE.MeshStandardMaterial({ color: 0x132a57, roughness: 0.45 })
      );
      body.position.set(0, 0, 0.88);
      signGroup.add(body);

      const faceGeo = new THREE.PlaneGeometry(0.94, 0.46);
      const texRight = createSectionSignTexture(sectionCode, '1-18', 'right');
      const facePlusX = new THREE.Mesh(faceGeo, new THREE.MeshBasicMaterial({ map: texRight }));
      facePlusX.rotation.y = Math.PI / 2;
      facePlusX.position.set(0.032, 0, 0.88);
      signGroup.add(facePlusX);

      const texLeft = createSectionSignTexture(sectionCode, '1-18', 'left');
      const faceMinusX = new THREE.Mesh(faceGeo, new THREE.MeshBasicMaterial({ map: texLeft }));
      faceMinusX.rotation.y = -Math.PI / 2;
      faceMinusX.position.set(-0.032, 0, 0.88);
      signGroup.add(faceMinusX);

      group.add(signGroup);

      // Place trash cans under section signs 1..5, and only odd signs after 5 (7, 9, 11)
      const secNum = parseInt(sectionCode.slice(1), 10);
      const outDx = p.outer.x - p.inner.x;
      const outDz = p.outer.z - p.inner.z;
      const outLen = Math.hypot(outDx, outDz) || 1;
      const slotInfo = {
        x: p.inner.x + (outDx / outLen) * 0.78,
        z: p.inner.z + (outDz / outLen) * 0.78,
        outerX: p.outer.x - (outDx / outLen) * 0.78,
        outerZ: p.outer.z - (outDz / outLen) * 0.78,
        rotY: pAngle,
        sectionCode,
      };
      if (secNum <= 5 || secNum % 2 === 1) {
        trashCanPlacements.push(slotInfo);
      } else {
        evenPillarSlots.push(slotInfo);
      }
    }

    const outerPillar = new THREE.Mesh(pillarGeo, pillarMat);
    outerPillar.position.set(p.outer.x, ceilingHeight / 2, p.outer.z);
    outerPillar.rotation.y = pAngle;
    outerPillar.castShadow = true;
    outerPillar.receiveShadow = true;
    group.add(outerPillar);
  }

  // Load CC-BY trash can model (YuryMisiyuk) and place at qualifying section pillars
  const trashCanEntries = [];
  group.userData.trashCanEntries = trashCanEntries;
  if (trashCanPlacements.length > 0) {
    setTrashCanColliders(trashCanPlacements);
    const gltfLoader = new GLTFLoader();
    gltfLoader.setMeshoptDecoder(MeshoptDecoder);
    gltfLoader.load(
      `${import.meta.env.BASE_URL}assets/models/trash_can-ccby_YuryMisiyuk.glb`,
      (gltf) => {
        const root = gltf.scene;
        root.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);
        const scale = size.y > 0.001 ? 0.92 / size.y : 1;

        const proto = new THREE.Group();
        root.scale.multiplyScalar(scale);
        root.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
        proto.add(root);
        group.userData.trashCanProto = proto;

        for (const loc of trashCanPlacements) {
          const bin = proto.clone();
          bin.position.set(loc.x, 0, loc.z);
          bin.rotation.y = loc.rotY;
          group.add(bin);
          trashCanEntries.push({
            mesh: bin,
            innerX: loc.x,
            innerZ: loc.z,
            outerX: loc.outerX,
            outerZ: loc.outerZ,
            rotY: loc.rotY,
            sectionCode: loc.sectionCode,
          });
        }
      },
      undefined,
      () => {}
    );
  }

  scene.add(group);
  return group;
}
