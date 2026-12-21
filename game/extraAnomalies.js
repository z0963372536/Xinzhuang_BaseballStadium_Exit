import * as THREE from 'three';

/**
 * Manages the 6 additional mobile-friendly anomalies:
 * - extra_trash_can
 * - service_desk_figure
 * - outfield_light_tower_on
 * - floor_pattern_blue
 * - heavy_thunderstorm
 * - burning_trash_can
 */
export function createExtraAnomalies({ scene, materials, groups, origEnvIntensity }) {
  const rootGroup = new THREE.Group();
  scene.add(rootGroup);

  // 1. extra_trash_can: clone existing trashCanProto into an even-section pillar slot
  let extraTrashCanMesh = null;
  function activateExtraTrashCan() {
    const slots = groups.pillars?.userData.evenPillarSlots || [];
    const proto = groups.pillars?.userData.trashCanProto;
    if (!proto || slots.length === 0) return;
    if (!extraTrashCanMesh) {
      extraTrashCanMesh = proto.clone();
      extraTrashCanMesh.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = false;
          o.receiveShadow = false;
        }
      });
      rootGroup.add(extraTrashCanMesh);
    }
    const slot = slots[Math.floor(Math.random() * slots.length)];
    extraTrashCanMesh.position.set(slot.x, 0, slot.z);
    extraTrashCanMesh.rotation.y = slot.rotY;
    extraTrashCanMesh.visible = true;
  }

  // 2. service_desk_figure: reuse pitcher shadow figure scaled to human standing height (~1.72m)
  let serviceDeskFigure = null;
  function setServiceDeskProto(loadedScene, shadowMat) {
    if (serviceDeskFigure) return;
    const clone = loadedScene.clone();
    clone.updateMatrixWorld(true);
    const box = new THREE.Box3();
    clone.traverse((obj) => {
      if (obj.isMesh) {
        obj.frustumCulled = false;
        obj.castShadow = false;
        obj.receiveShadow = false;
        obj.material = shadowMat;
        box.expandByObject(obj);
      }
    });
    if (box.isEmpty()) box.setFromObject(clone);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const scale = size.y > 0.001 ? 1.72 / size.y : 1;

    const wrapper = new THREE.Group();
    clone.scale.multiplyScalar(scale);
    clone.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
    wrapper.add(clone);
    wrapper.visible = false;
    rootGroup.add(wrapper);
    serviceDeskFigure = wrapper;
  }

  function activateServiceDeskFigure() {
    const anchor = groups.booths?.userData.serviceDeskAnchor;
    if (!serviceDeskFigure || !anchor) return;
    serviceDeskFigure.position.set(anchor.x, 0, anchor.z);
    serviceDeskFigure.lookAt(anchor.lookX, 0, anchor.lookZ);
    serviceDeskFigure.rotation.x = 0.06; // subtle downward stare
    serviceDeskFigure.visible = true;
  }

  // 3. outfield_light_tower_on: brighten one tower's bulbs + 1 diagonal beam + ground spot on empty grass
  const litTowerMat = new THREE.MeshBasicMaterial({
    color: 0xf8fafc,
    toneMapped: false,
    fog: false,
  });
  const towerBeamCanvas = document.createElement('canvas');
  towerBeamCanvas.width = 16;
  towerBeamCanvas.height = 128;
  const tbCtx = towerBeamCanvas.getContext('2d');
  const tbGrad = tbCtx.createLinearGradient(0, 0, 0, 128);
  tbGrad.addColorStop(0.0, 'rgba(248, 250, 252, 0.95)');
  tbGrad.addColorStop(0.35, 'rgba(224, 242, 254, 0.45)');
  tbGrad.addColorStop(1.0, 'rgba(224, 242, 254, 0.0)');
  tbCtx.fillStyle = tbGrad;
  tbCtx.fillRect(0, 0, 16, 128);
  const towerBeamTex = new THREE.CanvasTexture(towerBeamCanvas);
  towerBeamTex.colorSpace = THREE.SRGBColorSpace;

  const towerBeamGeo = new THREE.ConeGeometry(8.5, 118, 12, 1, true);
  towerBeamGeo.translate(0, -59, 0);
  towerBeamGeo.rotateX(-Math.PI / 2);
  const towerBeamMesh = new THREE.Mesh(
    towerBeamGeo,
    new THREE.MeshBasicMaterial({
      map: towerBeamTex,
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  towerBeamMesh.castShadow = false;
  towerBeamMesh.receiveShadow = false;
  towerBeamMesh.visible = false;
  rootGroup.add(towerBeamMesh);

  const spotCanvas = document.createElement('canvas');
  spotCanvas.width = 64;
  spotCanvas.height = 64;
  const spCtx = spotCanvas.getContext('2d');
  const spGrad = spCtx.createRadialGradient(32, 32, 2, 32, 32, 32);
  spGrad.addColorStop(0.0, 'rgba(248, 250, 252, 0.65)');
  spGrad.addColorStop(0.45, 'rgba(224, 242, 254, 0.26)');
  spGrad.addColorStop(1.0, 'rgba(224, 242, 254, 0.0)');
  spCtx.fillStyle = spGrad;
  spCtx.fillRect(0, 0, 64, 64);
  const towerSpotTex = new THREE.CanvasTexture(spotCanvas);
  towerSpotTex.colorSpace = THREE.SRGBColorSpace;

  const towerSpotMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(28, 28),
    new THREE.MeshBasicMaterial({
      map: towerSpotTex,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  towerSpotMesh.rotation.x = -Math.PI / 2;
  towerSpotMesh.castShadow = false;
  towerSpotMesh.receiveShadow = false;
  towerSpotMesh.visible = false;
  rootGroup.add(towerSpotMesh);

  let activeTowerEntry = null;
  function activateOutfieldTower() {
    const towers = groups.infield?.userData.outfieldLightTowers || [];
    if (towers.length === 0) return;
    activeTowerEntry = towers[Math.floor(Math.random() * towers.length)];
    activeTowerEntry.bulbs.material = litTowerMat;
    const targetX = activeTowerEntry.x < 0 ? -10 : 10;
    const targetZ = -96;
    towerBeamMesh.position.set(activeTowerEntry.x, activeTowerEntry.y, activeTowerEntry.z);
    towerBeamMesh.lookAt(targetX, -6.4, targetZ);
    towerBeamMesh.visible = true;
    towerSpotMesh.position.set(targetX, -6.34, targetZ);
    towerSpotMesh.visible = true;
  }

  // 4. floor_pattern_blue: procedural blue-grid floor CanvasTexture swapping white tiles to blue
  const origFloorMap = materials.floorMat.map;
  const blueCanvas = document.createElement('canvas');
  blueCanvas.width = 256;
  blueCanvas.height = 256;
  const bfCtx = blueCanvas.getContext('2d');
  bfCtx.fillStyle = '#0f2557';
  bfCtx.fillRect(0, 0, 256, 256);
  const tileBlues = ['#1d4ed8', '#2563eb', '#1e40af', '#3b82f6'];
  const cell = 64;
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      bfCtx.fillStyle = tileBlues[(r * 3 + c) % tileBlues.length];
      bfCtx.fillRect(c * cell + 3, r * cell + 3, cell - 6, cell - 6);
    }
  }
  const blueFloorTex = new THREE.CanvasTexture(blueCanvas);
  blueFloorTex.colorSpace = THREE.SRGBColorSpace;
  blueFloorTex.wrapS = THREE.RepeatWrapping;
  blueFloorTex.wrapT = THREE.RepeatWrapping;
  if (origFloorMap?.repeat) blueFloorTex.repeat.copy(origFloorMap.repeat);

  function activateFloorBlue() {
    materials.floorMat.map = blueFloorTex;
    materials.floorMat.needsUpdate = true;
  }

  // 5. heavy_thunderstorm: storm sky dome + rain Points + lightning flash + looped thunder audio
  const stormCanvas = document.createElement('canvas');
  stormCanvas.width = 256;
  stormCanvas.height = 128;
  const stCtx = stormCanvas.getContext('2d');
  const stGrad = stCtx.createLinearGradient(0, 0, 0, 128);
  stGrad.addColorStop(0.0, '#070b14');
  stGrad.addColorStop(0.45, '#111a2e');
  stGrad.addColorStop(0.85, '#1b263b');
  stGrad.addColorStop(1.0, '#0a0f1a');
  stCtx.fillStyle = stGrad;
  stCtx.fillRect(0, 0, 256, 128);
  const stormTex = new THREE.CanvasTexture(stormCanvas);
  stormTex.colorSpace = THREE.SRGBColorSpace;
  const stormDome = new THREE.Mesh(
    new THREE.SphereGeometry(330, 24, 14),
    new THREE.MeshBasicMaterial({ map: stormTex, side: THREE.BackSide, fog: false, depthWrite: false })
  );
  stormDome.visible = false;
  rootGroup.add(stormDome);

  const rainCount = 700;
  const rainPos = new Float32Array(rainCount * 3);
  for (let i = 0; i < rainCount; i++) {
    rainPos[i * 3] = (Math.random() - 0.5) * 120;
    rainPos[i * 3 + 1] = Math.random() * 24;
    rainPos[i * 3 + 2] = -Math.random() * 135;
  }
  const rainGeo = new THREE.BufferGeometry();
  const rainAttr = new THREE.BufferAttribute(rainPos, 3);
  rainGeo.setAttribute('position', rainAttr);
  const rainPoints = new THREE.Points(
    rainGeo,
    new THREE.PointsMaterial({
      color: 0xcbd5e1,
      size: 0.22,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    })
  );
  rainPoints.frustumCulled = false;
  rainPoints.visible = false;
  rootGroup.add(rainPoints);

  const thunderAudio = new Audio('./assets/pwlpl-heavy-thunderstorm-sound-effect-473418.mp3');
  thunderAudio.loop = true;
  thunderAudio.preload = 'auto';
  thunderAudio.volume = 0.65;
  let thunderActive = false;
  let nextLightningTimer = 3.2;
  let lightningFlashTimer = 0;
  const origBgHex = scene.background ? scene.background.getHex() : 0x020308;
  const origFogHex = scene.fog ? scene.fog.color.getHex() : 0x020308;

  function activateThunderstorm() {
    thunderActive = true;
    nextLightningTimer = 2.5 + Math.random() * 3.5;
    lightningFlashTimer = 0;
    if (scene.userData.skyDome) scene.userData.skyDome.visible = false;
    stormDome.visible = true;
    rainPoints.visible = true;
    if (scene.background) scene.background.setHex(0x0b1220);
    if (scene.fog) scene.fog.color.setHex(0x0b1220);
    thunderAudio.currentTime = 0;
    thunderAudio.play().catch(() => {});
  }

  // 6. burning_trash_can: proximity-triggered fire planes + embers + flickering PointLight + rush->crackling audio
  const fireCanvas = document.createElement('canvas');
  fireCanvas.width = 64;
  fireCanvas.height = 128;
  const fCtx = fireCanvas.getContext('2d');
  const fGrad = fCtx.createRadialGradient(32, 92, 4, 32, 72, 44);
  fGrad.addColorStop(0.0, 'rgba(255, 250, 180, 1.0)');
  fGrad.addColorStop(0.35, 'rgba(255, 140, 20, 0.85)');
  fGrad.addColorStop(0.72, 'rgba(220, 38, 12, 0.45)');
  fGrad.addColorStop(1.0, 'rgba(180, 20, 0, 0.0)');
  fCtx.fillStyle = fGrad;
  fCtx.fillRect(0, 0, 64, 128);
  const fireTex = new THREE.CanvasTexture(fireCanvas);
  fireTex.colorSpace = THREE.SRGBColorSpace;

  const fireGroup = new THREE.Group();
  fireGroup.visible = false;
  rootGroup.add(fireGroup);

  const fireMat = new THREE.MeshBasicMaterial({
    map: fireTex,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const firePlanes = [];
  for (let i = 0; i < 3; i++) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 1.28), fireMat);
    p.position.y = 1.18;
    p.rotation.y = (i * Math.PI) / 3;
    p.castShadow = false;
    p.receiveShadow = false;
    fireGroup.add(p);
    firePlanes.push(p);
  }

  const emberCount = 18;
  const emberPos = new Float32Array(emberCount * 3);
  const emberSpeeds = [];
  for (let i = 0; i < emberCount; i++) {
    emberPos[i * 3] = (Math.random() - 0.5) * 0.42;
    emberPos[i * 3 + 1] = 0.8 + Math.random() * 1.4;
    emberPos[i * 3 + 2] = (Math.random() - 0.5) * 0.42;
    emberSpeeds.push(0.8 + Math.random() * 0.9);
  }
  const emberGeo = new THREE.BufferGeometry();
  const emberAttr = new THREE.BufferAttribute(emberPos, 3);
  emberGeo.setAttribute('position', emberAttr);
  const emberPoints = new THREE.Points(
    emberGeo,
    new THREE.PointsMaterial({
      color: 0xffb703,
      size: 0.09,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  emberPoints.frustumCulled = false;
  fireGroup.add(emberPoints);

  const fireLight = new THREE.PointLight(0xff5a1f, 0, 14, 1.6);
  fireLight.castShadow = false;
  fireLight.position.set(0, 1.45, 0);
  fireGroup.add(fireLight);

  const fireRushAudio = new Audio('./assets/zenowaves-fire-flame-rush-628045.mp3');
  fireRushAudio.loop = false;
  fireRushAudio.preload = 'auto';
  fireRushAudio.volume = 0.78;

  const fireCracklingAudio = new Audio('./assets/soundreality-fire-crackling-sound-499636.mp3');
  fireCracklingAudio.loop = true;
  fireCracklingAudio.preload = 'auto';
  fireCracklingAudio.volume = 0.65;

  let burnTargetBin = null;
  let burnTriggered = false;

  fireRushAudio.addEventListener('ended', () => {
    if (burnTriggered && fireCracklingAudio.paused) {
      fireCracklingAudio.currentTime = 0;
      fireCracklingAudio.play().catch(() => {});
    }
  });

  function activateBurningTrashCan() {
    const entries = groups.pillars?.userData.trashCanEntries || [];
    if (entries.length === 0) return;
    burnTargetBin = entries[Math.floor(Math.random() * entries.length)];
    burnTriggered = false;
    fireGroup.visible = false;
    fireLight.intensity = 0;
  }

  function unlockAudio() {
    if (thunderActive && thunderAudio.paused) {
      thunderAudio.play().catch(() => {});
    }
    if (burnTriggered && fireCracklingAudio.paused && fireRushAudio.paused) {
      fireCracklingAudio.play().catch(() => {});
    }
  }
  window.addEventListener('pointerdown', unlockAudio, { passive: true });
  window.addEventListener('touchstart', unlockAudio, { passive: true });
  window.addEventListener('keydown', unlockAudio, { passive: true });

  function clear() {
    if (extraTrashCanMesh) extraTrashCanMesh.visible = false;
    if (serviceDeskFigure) serviceDeskFigure.visible = false;

    if (activeTowerEntry) {
      activeTowerEntry.bulbs.material = activeTowerEntry.origMat;
      activeTowerEntry = null;
    }
    towerBeamMesh.visible = false;
    towerSpotMesh.visible = false;

    if (materials.floorMat.map !== origFloorMap) {
      materials.floorMat.map = origFloorMap;
      materials.floorMat.needsUpdate = true;
    }

    if (thunderActive) {
      thunderActive = false;
      stormDome.visible = false;
      rainPoints.visible = false;
      if (scene.userData.skyDome) scene.userData.skyDome.visible = true;
      if (scene.background) scene.background.setHex(origBgHex);
      if (scene.fog) scene.fog.color.setHex(origFogHex);
      scene.environmentIntensity = origEnvIntensity;
      thunderAudio.pause();
      thunderAudio.currentTime = 0;
    }

    burnTargetBin = null;
    burnTriggered = false;
    fireGroup.visible = false;
    fireLight.intensity = 0;
    fireRushAudio.pause();
    fireRushAudio.currentTime = 0;
    fireCracklingAudio.pause();
    fireCracklingAudio.currentTime = 0;
  }

  function update(dt, nowSec, playerPos) {
    if (thunderActive) {
      for (let i = 0; i < rainCount; i++) {
        let ry = rainPos[i * 3 + 1] - dt * 24;
        if (ry < -6.5) ry = 22;
        rainPos[i * 3 + 1] = ry;
      }
      rainAttr.needsUpdate = true;

      nextLightningTimer -= dt;
      if (nextLightningTimer <= 0) {
        lightningFlashTimer = 0.09;
        nextLightningTimer = 3.4 + Math.random() * 4.2;
      }
      if (lightningFlashTimer > 0) {
        lightningFlashTimer -= dt;
        scene.environmentIntensity = 1.65;
        if (scene.background) scene.background.setHex(0x64748b);
      } else {
        scene.environmentIntensity = origEnvIntensity;
        if (scene.background) scene.background.setHex(0x0b1220);
      }
    }

    if (burnTargetBin) {
      if (!burnTriggered) {
        const d = Math.hypot(playerPos.x - burnTargetBin.innerX, playerPos.z - burnTargetBin.innerZ);
        if (d < 7.5) {
          burnTriggered = true;
          fireGroup.position.set(burnTargetBin.innerX, 0, burnTargetBin.innerZ);
          fireGroup.visible = true;
          fireRushAudio.currentTime = 0;
          fireRushAudio.play().catch(() => {});
          fireCracklingAudio.currentTime = 0;
          fireCracklingAudio.play().catch(() => {});
        }
      }
      if (burnTriggered) {
        for (let i = 0; i < firePlanes.length; i++) {
          const p = firePlanes[i];
          const s = 0.92 + 0.16 * Math.sin(nowSec * 14.0 + i * 2.1);
          p.scale.set(0.95 + 0.08 * Math.cos(nowSec * 11 + i), s, 1);
        }
        for (let i = 0; i < emberCount; i++) {
          let ey = emberPos[i * 3 + 1] + dt * emberSpeeds[i];
          if (ey > 2.35) ey = 0.85;
          emberPos[i * 3 + 1] = ey;
        }
        emberAttr.needsUpdate = true;
        fireLight.intensity = 9.0 + Math.sin(nowSec * 19.0) * 3.2 + Math.sin(nowSec * 31.0) * 1.8;
      }
    }
  }

  return {
    setServiceDeskProto,
    activateExtraTrashCan,
    activateServiceDeskFigure,
    activateOutfieldTower,
    activateFloorBlue,
    activateThunderstorm,
    activateBurningTrashCan,
    clear,
    update,
  };
}
