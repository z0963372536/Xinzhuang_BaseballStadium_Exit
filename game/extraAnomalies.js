import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

/**
 * Manages the additional mobile-friendly anomalies:
 * - extra_trash_can
 * - service_desk_figure
 * - outfield_light_tower_on
 * - floor_pattern_blue
 * - heavy_thunderstorm
 * - burning_trash_can
 * - outfield_sitting_person
 * - sweeping_worker
 */
export function createExtraAnomalies({
  scene,
  materials,
  groups,
  origEnvIntensity,
  pillarPairs = [],
  isMobile = false,
  setAmbienceMuted = null,
  registerAudioForUnlock = null,
  fadeOutAndPause = null,
  cancelAudioFade = null,
}) {
  const rootGroup = new THREE.Group();
  scene.add(rootGroup);
  const preloadPromises = [];

  // 1. extra_trash_can: clone existing trashCanProto into BOTH Left & Right even-section pillar slots
  const extraTrashCanMeshes = [];
  function activateExtraTrashCan() {
    const slots = groups.pillars?.userData.evenPillarSlots || [];
    const proto = groups.pillars?.userData.trashCanProto;
    if (!proto || slots.length === 0) return;
    while (extraTrashCanMeshes.length < 2) {
      const m = proto.clone();
      m.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = false;
          o.receiveShadow = false;
        }
      });
      rootGroup.add(m);
      extraTrashCanMeshes.push(m);
    }
    const leftSlots = slots.filter((s) => s.x < 0);
    const rightSlots = slots.filter((s) => s.x > 0);
    const chosen = [
      leftSlots.length ? leftSlots[Math.floor(Math.random() * leftSlots.length)] : null,
      rightSlots.length ? rightSlots[Math.floor(Math.random() * rightSlots.length)] : null,
    ].filter(Boolean);
    extraTrashCanMeshes.forEach((m, idx) => {
      const slot = chosen[idx];
      if (slot) {
        m.position.set(slot.x, 0, slot.z);
        m.rotation.y = slot.rotY;
        m.visible = true;
      } else {
        m.visible = false;
      }
    });
  }

  // 2. service_desk_figure: dapper_waiter_in_uniform_ccby_restore50 in Fubon navy (#1A3461) + white accents, vanishes on approach
  const gltfLoader = new GLTFLoader();
  gltfLoader.setMeshoptDecoder(MeshoptDecoder);
  let serviceDeskFigure = null;
  preloadPromises.push(
    new Promise((resolve) => {
      gltfLoader.load(
        `${import.meta.env.BASE_URL}assets/models/dapper_waiter_in_uniform_ccby_restore50.glb`,
        (gltf) => {
          const root = gltf.scene;
          root.updateMatrixWorld(true);
          const box = new THREE.Box3();
          root.traverse((obj) => {
            if (obj.isMesh) {
              obj.frustumCulled = false;
              obj.castShadow = false;
              obj.receiveShadow = false;
              box.expandByObject(obj);
              const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
              const recolored = mats.map((m) => {
                if (!m) return m;
                const c = m.clone();
                const n = `${obj.name || ''} ${c.name || ''}`.toLowerCase();
                if (n.includes('skin') || n.includes('face') || n.includes('head') || n.includes('hand') || n.includes('hair')) {
                  return c;
                }
                const lum = c.color ? (c.color.r * 0.3 + c.color.g * 0.59 + c.color.b * 0.11) : 0.2;
                if (n.includes('shirt') || n.includes('collar') || n.includes('cuff') || n.includes('white') || lum > 0.62) {
                  c.color.setHex(0xf1f5f9);
                } else {
                  c.color.setHex(0x1a3461);
                }
                return c;
              });
              obj.material = Array.isArray(obj.material) ? recolored : recolored[0];
            }
          });
          if (box.isEmpty()) box.setFromObject(root);
          const size = new THREE.Vector3();
          const center = new THREE.Vector3();
          box.getSize(size);
          box.getCenter(center);
          const scale = size.y > 0.001 ? 1.82 / size.y : 1;

          const wrapper = new THREE.Group();
          root.scale.multiplyScalar(scale);
          root.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
          wrapper.add(root);
          wrapper.visible = false;
          rootGroup.add(wrapper);
          serviceDeskFigure = wrapper;
          console.info('[Preload] Loaded dapper_waiter_in_uniform_ccby_restore50.glb');
          resolve();
        },
        undefined,
        (err) => {
          console.error('[Preload] Failed dapper_waiter_in_uniform_ccby_restore50.glb', err);
          resolve();
        }
      );
    })
  );

  const deskFrontLight = new THREE.PointLight(0xe2e8f0, 0, 9, 1.6);
  deskFrontLight.castShadow = false;
  rootGroup.add(deskFrontLight);
  let deskActive = false;
  let deskVanished = false;
  let deskAnchor = null;

  function activateServiceDeskFigure() {
    deskAnchor = groups.booths?.userData.serviceDeskAnchor || null;
    if (!serviceDeskFigure || !deskAnchor) return;
    deskActive = true;
    deskVanished = false;
    serviceDeskFigure.position.set(deskAnchor.x, 0, deskAnchor.z);
    serviceDeskFigure.lookAt(deskAnchor.lookX, 0, deskAnchor.lookZ);
    serviceDeskFigure.visible = true;
    deskFrontLight.position.set(deskAnchor.lookX * 0.25 + deskAnchor.x * 0.75, 2.2, deskAnchor.lookZ * 0.25 + deskAnchor.z * 0.75);
    deskFrontLight.intensity = 6.5;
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
  const towerBeamMat = new THREE.MeshBasicMaterial({
    map: towerBeamTex,
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const towerBeamMeshes = [0, 1].map(() => {
    const m = new THREE.Mesh(towerBeamGeo, towerBeamMat);
    m.castShadow = false;
    m.receiveShadow = false;
    m.visible = false;
    rootGroup.add(m);
    return m;
  });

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

  const towerSpotMat = new THREE.MeshBasicMaterial({
    map: towerSpotTex,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const towerSpotMeshes = [0, 1].map(() => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(28, 28), towerSpotMat);
    m.rotation.x = -Math.PI / 2;
    m.castShadow = false;
    m.receiveShadow = false;
    m.visible = false;
    rootGroup.add(m);
    return m;
  });

  let activeTowerEntries = [];
  function activateOutfieldTower() {
    const towers = groups.infield?.userData.outfieldLightTowers || [];
    if (towers.length === 0) return;
    // Light BOTH outfield towers simultaneously on both mobile & desktop
    activeTowerEntries = towers.slice(0, 2);
    activeTowerEntries.forEach((entry, idx) => {
      entry.bulbs.material = litTowerMat;
      const targetX = entry.x < 0 ? -10 : 10;
      const targetZ = -96;
      const bm = towerBeamMeshes[idx];
      const sp = towerSpotMeshes[idx];
      if (bm) {
        bm.position.set(entry.x, entry.y, entry.z);
        bm.lookAt(targetX, -6.4, targetZ);
        bm.visible = true;
      }
      if (sp) {
        sp.position.set(targetX, -6.34, targetZ);
        sp.visible = true;
      }
    });
  }

  // 4. floor_pattern_blue: turn all concourse floor tiles into cohesive gold (#D4AF37 ~ #F5C542) while preserving grout seams
  const origFloorMap = materials.floorMat.map;
  let blueFloorTex = null;
  function getBlueFloorTex() {
    if (blueFloorTex) return blueFloorTex;
    const srcImg = origFloorMap?.image;
    const w = srcImg?.width || 256;
    const h = srcImg?.height || 256;
    const blueCanvas = document.createElement('canvas');
    blueCanvas.width = w;
    blueCanvas.height = h;
    const bfCtx = blueCanvas.getContext('2d');
    if (srcImg) {
      bfCtx.drawImage(srcImg, 0, 0, w, h);
      const imgData = bfCtx.getImageData(0, 0, w, h);
      const data = imgData.data;
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        // Keep grout lines (#6b675f) as dark warm-bronze seams so tile borders remain crisp
        if (r < 120 && g < 115 && b < 110 && Math.abs(g - r) < 12) {
          data[i] = 92;
          data[i + 1] = 74;
          data[i + 2] = 36;
        } else {
          const lum = (r * 0.3 + g * 0.59 + b * 0.11) / 255;
          const t = Math.min(1, Math.max(0, (lum - 0.35) / 0.55));
          data[i] = Math.round(212 + t * 33);     // 212..245 (#D4..#F5)
          data[i + 1] = Math.round(175 + t * 22); // 175..197 (#AF..#C5)
          data[i + 2] = Math.round(55 + t * 11);  // 55..66   (#37..#42)
        }
      }
      bfCtx.putImageData(imgData, 0, 0);
    }
    blueFloorTex = new THREE.CanvasTexture(blueCanvas);
    blueFloorTex.colorSpace = THREE.SRGBColorSpace;
    blueFloorTex.wrapS = origFloorMap ? origFloorMap.wrapS : THREE.RepeatWrapping;
    blueFloorTex.wrapT = origFloorMap ? origFloorMap.wrapT : THREE.RepeatWrapping;
    if (origFloorMap?.repeat) blueFloorTex.repeat.copy(origFloorMap.repeat);
    return blueFloorTex;
  }

  function activateFloorBlue() {
    materials.floorMat.map = getBlueFloorTex();
    materials.floorMat.needsUpdate = true;
  }

  // 5. heavy_thunderstorm: thunderstorm.jpeg sky dome + LineSegments rain streaks + lightning flash + looped thunder audio
  const stormTex = new THREE.TextureLoader().load('./thunderstorm.jpeg');
  stormTex.colorSpace = THREE.SRGBColorSpace;
  stormTex.wrapS = THREE.RepeatWrapping;
  stormTex.wrapT = THREE.ClampToEdgeWrapping;
  const stormDomeMat = new THREE.MeshBasicMaterial({
    map: stormTex,
    color: 0x556278,
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
  });
  const stormDome = new THREE.Mesh(new THREE.SphereGeometry(330, 32, 18), stormDomeMat);
  stormDome.visible = false;
  rootGroup.add(stormDome);

  // Restrict rain strictly to open-air field; on mobile, limit to infield only to save GPU/CPU
  function sampleOpenFieldRainPos() {
    if (isMobile) {
      const rz = -34 - Math.random() * 48;
      const rx = (Math.random() - 0.5) * 44;
      return [rx, rz];
    }
    const rz = -34 - Math.random() * 102;
    const halfW = rz < -80 ? 46 : 24;
    const rx = (Math.random() - 0.5) * 2 * halfW;
    return [rx, rz];
  }

  const rainCount = isMobile ? 220 : 550;
  const rainLen = 1.45;
  const rainSlantX = -0.14;
  const rainPos = new Float32Array(rainCount * 6);
  for (let i = 0; i < rainCount; i++) {
    const [rx, rz] = sampleOpenFieldRainPos();
    const ry = -6.4 + Math.random() * 30;
    rainPos[i * 6] = rx;
    rainPos[i * 6 + 1] = ry;
    rainPos[i * 6 + 2] = rz;
    rainPos[i * 6 + 3] = rx + rainSlantX;
    rainPos[i * 6 + 4] = ry - rainLen;
    rainPos[i * 6 + 5] = rz;
  }
  const rainGeo = new THREE.BufferGeometry();
  const rainAttr = new THREE.BufferAttribute(rainPos, 3);
  rainGeo.setAttribute('position', rainAttr);
  const rainLines = new THREE.LineSegments(
    rainGeo,
    new THREE.LineBasicMaterial({
      color: 0xb8c7e0,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    })
  );
  rainLines.frustumCulled = false;
  rainLines.visible = false;
  rootGroup.add(rainLines);

  const thunderAudio = new Audio('./assets/pwlpl-heavy-thunderstorm-sound-effect-473418.mp3');
  thunderAudio.loop = true;
  thunderAudio.preload = 'auto';
  thunderAudio.volume = 0.65;
  registerAudioForUnlock?.(thunderAudio);
  let thunderPending = false;
  let thunderActive = false;
  let nextLightningTimer = 3.2;
  let lightningFlashTimer = 0;
  const origBgHex = scene.background ? scene.background.getHex() : 0x020308;
  const origFogHex = scene.fog ? scene.fog.color.getHex() : 0x020308;

  function startThunderstormNow() {
    thunderPending = false;
    thunderActive = true;
    nextLightningTimer = 2.5 + Math.random() * 3.5;
    lightningFlashTimer = 0;
    setAmbienceMuted?.(true);
    if (scene.userData.skyDome) scene.userData.skyDome.visible = false;
    stormDomeMat.color.setHex(0x556278);
    stormDome.visible = true;
    rainLines.visible = true;
    if (scene.background) scene.background.setHex(0x0b1220);
    if (scene.fog) scene.fog.color.setHex(0x0b1220);
    cancelAudioFade?.(thunderAudio, 0.55);
    thunderAudio.currentTime = 0;
    thunderAudio.play().catch(() => {});
  }

  function activateThunderstorm() {
    // Defer storm & thunder sound until player steps out of the elevator into the concourse
    thunderPending = true;
    thunderActive = false;
  }

  // 6. burning_trash_can: lightweight GLSL ShaderMaterial wavy flames + dense rising smoke + elongated swaying sparks
  const fireGroup = new THREE.Group();
  fireGroup.visible = false;
  rootGroup.add(fireGroup);

  const fireShaderMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float y = vUv.y;
        float wave = sin(y * 9.5 - uTime * 8.5) * 0.11 * y + sin(y * 16.0 - uTime * 13.0) * 0.05 * y;
        float x = abs((vUv.x - 0.5) * 2.0 + wave);
        float width = mix(0.72, 0.02, pow(y, 0.85));
        float shape = smoothstep(width, width * 0.25, x) * smoothstep(0.0, 0.14, y) * (1.0 - smoothstep(0.78, 1.0, y));
        float flicker = 0.85 + 0.15 * sin(uTime * 17.0 + y * 6.0);
        float alpha = clamp(shape * flicker, 0.0, 1.0);
        vec3 colCore = vec3(1.0, 0.96, 0.72);
        vec3 colMid = vec3(1.0, 0.45, 0.06);
        vec3 colTip = vec3(0.82, 0.12, 0.02);
        vec3 col = mix(colCore, colMid, smoothstep(0.15, 0.55, y));
        col = mix(col, colTip, smoothstep(0.55, 0.92, y));
        gl_FragColor = vec4(col, alpha * 0.92);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const firePlanes = [];
  for (let i = 0; i < 3; i++) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 1.35), fireShaderMat);
    p.position.y = 1.2;
    p.rotation.y = (i * Math.PI) / 3;
    p.castShadow = false;
    p.receiveShadow = false;
    fireGroup.add(p);
    firePlanes.push(p);
  }

  // Elongated swaying spark streaks (1 LineSegments draw call)
  const sparkCount = 22;
  const sparkPos = new Float32Array(sparkCount * 6);
  const sparkMeta = [];
  for (let i = 0; i < sparkCount; i++) {
    const bx = (Math.random() - 0.5) * 0.36;
    const by = 0.85 + Math.random() * 1.4;
    const bz = (Math.random() - 0.5) * 0.36;
    sparkPos[i * 6] = bx;
    sparkPos[i * 6 + 1] = by;
    sparkPos[i * 6 + 2] = bz;
    sparkPos[i * 6 + 3] = bx;
    sparkPos[i * 6 + 4] = by + 0.11;
    sparkPos[i * 6 + 5] = bz;
    sparkMeta.push({
      bx,
      bz,
      y: by,
      speed: 0.9 + Math.random() * 1.1,
      swayAmp: 0.08 + Math.random() * 0.12,
      swayFreq: 3.5 + Math.random() * 3.5,
      phase: Math.random() * Math.PI * 2,
    });
  }
  const sparkGeo = new THREE.BufferGeometry();
  const sparkAttr = new THREE.BufferAttribute(sparkPos, 3);
  sparkGeo.setAttribute('position', sparkAttr);
  const sparkLines = new THREE.LineSegments(
    sparkGeo,
    new THREE.LineBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  sparkLines.frustumCulled = false;
  fireGroup.add(sparkLines);

  // Dense rising dark-grey smoke wisps (growing & fading)
  const smokeCanvas = document.createElement('canvas');
  smokeCanvas.width = 64;
  smokeCanvas.height = 64;
  const smCtx = smokeCanvas.getContext('2d');
  const smGrad = smCtx.createRadialGradient(32, 32, 4, 32, 32, 30);
  smGrad.addColorStop(0.0, 'rgba(55, 65, 81, 0.65)');
  smGrad.addColorStop(0.55, 'rgba(31, 41, 55, 0.34)');
  smGrad.addColorStop(1.0, 'rgba(17, 24, 39, 0.0)');
  smCtx.fillStyle = smGrad;
  smCtx.fillRect(0, 0, 64, 64);
  const smokeTex = new THREE.CanvasTexture(smokeCanvas);
  const smokeGeo = new THREE.PlaneGeometry(0.75, 0.75);
  const smokeWisps = [];
  for (let i = 0; i < 14; i++) {
    const smMat = new THREE.MeshBasicMaterial({
      map: smokeTex,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const smMesh = new THREE.Mesh(smokeGeo, smMat);
    smMesh.castShadow = false;
    smMesh.receiveShadow = false;
    fireGroup.add(smMesh);
    smokeWisps.push({ mesh: smMesh, mat: smMat, phase: i / 14, driftX: (Math.random() - 0.5) * 0.25, driftZ: (Math.random() - 0.5) * 0.25 });
  }

  // 7. outfield_sitting_person: baseball_sit_ccby_SlimWolf6270 in left outfield seats + dim cold phone-screen glow
  const sitGroup = new THREE.Group();
  sitGroup.visible = false;
  rootGroup.add(sitGroup);

  const phoneScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.14, 0.22),
    new THREE.MeshBasicMaterial({
      color: 0xdbeafe,
      toneMapped: false,
      fog: false,
      side: THREE.DoubleSide,
    })
  );
  phoneScreen.position.set(0, 0.72, 0.34);
  phoneScreen.rotation.x = -0.65;
  phoneScreen.castShadow = false;
  sitGroup.add(phoneScreen);

  const phoneLight = new THREE.PointLight(0xbae6fd, 0, 6.5, 1.9);
  phoneLight.castShadow = false;
  phoneLight.position.set(0, 0.92, 0.42);
  sitGroup.add(phoneLight);

  preloadPromises.push(
    new Promise((resolve) => {
      gltfLoader.load(
        `${import.meta.env.BASE_URL}assets/models/baseball_sit_ccby_SlimWolf6270.glb`,
        (gltf) => {
          const root = gltf.scene;
          root.updateMatrixWorld(true);
          const box = new THREE.Box3();
          root.traverse((obj) => {
            if (obj.isMesh) {
              obj.frustumCulled = false;
              obj.castShadow = false;
              obj.receiveShadow = false;
              box.expandByObject(obj);
            }
          });
          if (box.isEmpty()) box.setFromObject(root);
          const size = new THREE.Vector3();
          const center = new THREE.Vector3();
          box.getSize(size);
          box.getCenter(center);
          const scale = size.y > 0.001 ? 1.15 / size.y : 1;
          root.scale.multiplyScalar(scale);
          root.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
          sitGroup.add(root);
          console.info('[Preload] Loaded baseball_sit_ccby_SlimWolf6270.glb');
          resolve();
        },
        undefined,
        (err) => {
          console.error('[Preload] Failed baseball_sit_ccby_SlimWolf6270.glb', err);
          resolve();
        }
      );
    })
  );

  function getFrontRowSeatForBay(bayIdx) {
    const p0 = pillarPairs[bayIdx];
    const p1 = pillarPairs[bayIdx + 1];
    if (!p0 || !p1) return null;
    const midX = (p0.inner.x + p1.inner.x) * 0.5;
    const midZ = (p0.inner.z + p1.inner.z) * 0.5;
    const inNx = -(p0.outNormal.x + p1.outNormal.x) * 0.5;
    const inNz = -(p0.outNormal.z + p1.outNormal.z) * 0.5;
    const nLen = Math.hypot(inNx, inNz) || 1;
    // Front-row seats closer to the field (tier 12, away from concourse walkway so it doesn't block 90° FOV)
    const distFromInner = 0.65 + 12 * 0.56;
    const seatY = -0.24 - 12 * 0.24 + 0.14;
    return {
      x: midX + (inNx / nLen) * distFromInner,
      y: seatY,
      z: midZ + (inNz / nLen) * distFromInner,
    };
  }

  let sitActive = false;
  let sitLeftSpot = { x: -24.5, y: -0.5, z: -158.0 };
  let sitRightSpot = { x: 24.5, y: -0.5, z: -158.0 };

  function activateOutfieldSittingPerson() {
    sitActive = true;
    if (isMobile) {
      sitLeftSpot = getFrontRowSeatForBay(0) || sitLeftSpot;   // A11 front row
      sitRightSpot = getFrontRowSeatForBay(28) || sitRightSpot; // B11 front row
    } else {
      const outAnchors = groups.infield?.userData.outfieldLightAnchors || [];
      let bestL = { x: -24.5, y: -0.5, z: -158.0 };
      let bestR = { x: 24.5, y: -0.5, z: -158.0 };
      let bestDistL = Infinity;
      let bestDistR = Infinity;
      for (const a of outAnchors) {
        if (a.x < -12 && a.x > -34 && a.y > -1.2 && a.y < 0.2) {
          const d = Math.hypot(a.x - -23, a.y - -0.5);
          if (d < bestDistL) { bestDistL = d; bestL = a; }
        } else if (a.x > 12 && a.x < 34 && a.y > -1.2 && a.y < 0.2) {
          const d = Math.hypot(a.x - 23, a.y - -0.5);
          if (d < bestDistR) { bestDistR = d; bestR = a; }
        }
      }
      sitLeftSpot = bestL;
      sitRightSpot = bestR;
    }
    sitGroup.position.set(sitRightSpot.x, sitRightSpot.y - 0.16, sitRightSpot.z);
    sitGroup.lookAt(0, sitRightSpot.y - 0.16, -62);
    sitGroup.visible = true;
    phoneLight.intensity = 3.2;
  }

  // 8. sweeping_worker: city_services_worker_sweeping_ccby_restore50 on BOTH sides (shared clone + single moved PointLight)
  const workerGroups = [new THREE.Group(), new THREE.Group()];
  for (const wg of workerGroups) {
    wg.visible = false;
    rootGroup.add(wg);
  }
  const workerLight = new THREE.PointLight(0xdbeafe, 0, 10, 1.6);
  workerLight.castShadow = false;
  rootGroup.add(workerLight);

  // Soft elliptical contact shadow on the floor (y + 0.02, castShadow = false)
  const wShadCanvas = document.createElement('canvas');
  wShadCanvas.width = 64;
  wShadCanvas.height = 64;
  const wsCtx = wShadCanvas.getContext('2d');
  const wsGrad = wsCtx.createRadialGradient(32, 32, 4, 32, 32, 30);
  wsGrad.addColorStop(0.0, 'rgba(0, 0, 0, 0.56)');
  wsGrad.addColorStop(0.55, 'rgba(0, 0, 0, 0.28)');
  wsGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  wsCtx.fillStyle = wsGrad;
  wsCtx.fillRect(0, 0, 64, 64);
  const wShadTex = new THREE.CanvasTexture(wShadCanvas);
  const wShadMat = new THREE.MeshBasicMaterial({ map: wShadTex, transparent: true, depthWrite: false });
  const wShadGeo = new THREE.PlaneGeometry(1.15, 1.05);
  for (const wg of workerGroups) {
    const sm = new THREE.Mesh(wShadGeo, wShadMat);
    sm.rotation.x = -Math.PI / 2;
    sm.position.y = 0.02;
    sm.castShadow = false;
    sm.receiveShadow = false;
    wg.add(sm);
  }

  preloadPromises.push(
    new Promise((resolve) => {
      gltfLoader.load(
        `${import.meta.env.BASE_URL}assets/models/city_services_worker_sweeping_ccby_restore50.glb`,
        (gltf) => {
          const root = gltf.scene;
          root.updateMatrixWorld(true);
          const box = new THREE.Box3();
          root.traverse((obj) => {
            if (obj.isMesh) {
              obj.frustumCulled = false;
              obj.castShadow = false;
              obj.receiveShadow = false;
              box.expandByObject(obj);
            }
          });
          if (box.isEmpty()) box.setFromObject(root);
          const size = new THREE.Vector3();
          const center = new THREE.Vector3();
          box.getSize(size);
          box.getCenter(center);
          const scale = size.y > 0.001 ? 1.78 / size.y : 1;
          root.scale.multiplyScalar(scale);
          root.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
          workerGroups[0].add(root);
          workerGroups[1].add(root.clone());
          console.info('[Preload] Loaded city_services_worker_sweeping_ccby_restore50.glb');
          resolve();
        },
        undefined,
        (err) => {
          console.error('[Preload] Failed city_services_worker_sweeping_ccby_restore50.glb', err);
          resolve();
        }
      );
    })
  );

  let workerActive = false;
  let workerSpots = [
    { x: 0, z: -50 },
    { x: 0, z: -50 },
  ];
  function getBaySideSpot(idxA, idxB) {
    const a = pillarPairs[idxA];
    const b = pillarPairs[idxB];
    if (!a || !b) return null;
    // Tuck near the inner railing/pillar side (0.18 from inner toward outer) so main walkway stays clear
    const ax = a.inner.x + (a.outer.x - a.inner.x) * 0.18;
    const az = a.inner.z + (a.outer.z - a.inner.z) * 0.18;
    const bx = b.inner.x + (b.outer.x - b.inner.x) * 0.18;
    const bz = b.inner.z + (b.outer.z - b.inner.z) * 0.18;
    return { x: (ax + bx) * 0.5, z: (az + bz) * 0.5 };
  }

  function activateSweepingWorker() {
    const useOuter = Math.random() < 0.5;
    const leftSpot = useOuter ? getBaySideSpot(3, 2) : getBaySideSpot(10, 9);
    const rightSpot = useOuter ? getBaySideSpot(26, 27) : getBaySideSpot(19, 20);
    workerSpots = [leftSpot || { x: -30, z: -50 }, rightSpot || { x: 30, z: -50 }];
    workerActive = true;
    workerGroups.forEach((wg, idx) => {
      wg.position.set(workerSpots[idx].x, 0, workerSpots[idx].z);
      wg.visible = true;
    });
    workerLight.position.set(workerSpots[1].x, 2.8, workerSpots[1].z);
    workerLight.intensity = 5.5;
  }

  const fireLight = new THREE.PointLight(0xff5a1f, 0, 14, 1.6);
  fireLight.castShadow = false;
  fireLight.position.set(0, 1.45, 0);
  fireGroup.add(fireLight);

  const fireRushAudio = new Audio('./assets/zenowaves-fire-flame-rush-628045.mp3');
  fireRushAudio.loop = false;
  fireRushAudio.preload = 'auto';
  fireRushAudio.volume = 0.78;
  registerAudioForUnlock?.(fireRushAudio);

  const fireCracklingAudio = new Audio('./assets/soundreality-fire-crackling-sound-499636.mp3');
  fireCracklingAudio.loop = true;
  fireCracklingAudio.preload = 'auto';
  fireCracklingAudio.volume = 0.65;
  registerAudioForUnlock?.(fireCracklingAudio);

  let burnActiveRound = false;
  let burnTriggered = false;

  fireRushAudio.addEventListener('ended', () => {
    if (burnTriggered && fireCracklingAudio.paused) {
      fireCracklingAudio.currentTime = 0;
      fireCracklingAudio.play().catch(() => {});
    }
  });

  function activateBurningTrashCan() {
    burnActiveRound = true;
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
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      if (!thunderAudio.paused) thunderAudio.pause();
      if (!fireCracklingAudio.paused) fireCracklingAudio.pause();
    } else if (document.visibilityState === 'visible') {
      unlockAudio();
    }
  });
  window.addEventListener('focus', unlockAudio);

  // 9. beard_chen_santa: switch Beard Chen rect + circular lightboxes to Santa hat (row 14 & right col idx 12)
  function activateBeardChenSanta() {
    groups.booths?.userData.setBeardChenSanta?.(true);
  }

  // 10. sign_swap_circle: swap 1 circular lightbox on Left AND 1 on Right with another shop's logo
  function activateSignSwapCircle() {
    const entries = groups.booths?.userData.circleLightboxEntries || [];
    if (entries.length < 2) return;
    const leftEntries = entries.filter((e) => e.bayIdx <= 14);
    const rightEntries = entries.filter((e) => e.bayIdx >= 15);
    for (const sideList of [leftEntries, rightEntries]) {
      if (sideList.length === 0) continue;
      const target = sideList[Math.floor(Math.random() * sideList.length)];
      const donors = entries.filter((e) => e !== target);
      if (donors.length === 0) continue;
      const donor = donors[Math.floor(Math.random() * donors.length)];
      for (const c of target.caps) {
        c.material = donor.origMat;
      }
    }
  }

  // 11. store_open_red: pull up half-shutter on 1 Left & 1 Right recessed shop revealing crimson interior + flicker
  let activeStoreOpens = [];
  function activateStoreOpenRed() {
    const entries = groups.booths?.userData.storeOpenEntries || [];
    if (entries.length === 0) return;
    const leftShops = entries.filter((e) => e.bayIdx <= 14);
    const rightShops = entries.filter((e) => e.bayIdx >= 15);
    activeStoreOpens = [
      leftShops.length ? leftShops[Math.floor(Math.random() * leftShops.length)] : null,
      rightShops.length ? rightShops[Math.floor(Math.random() * rightShops.length)] : null,
    ].filter(Boolean);
    for (const s of activeStoreOpens) {
      s.redInnerWall.visible = true;
      s.halfShutter.visible = true;
    }
  }

  // 12. tv_static_alert: shared 256x128 static snow + alert text CanvasTexture for all booth & overhead TVs
  const tvCanvas = document.createElement('canvas');
  tvCanvas.width = 256;
  tvCanvas.height = 128;
  const tvCtx = tvCanvas.getContext('2d');
  tvCtx.fillStyle = '#0b0e14';
  tvCtx.fillRect(0, 0, 256, 128);
  for (let y = 0; y < 128; y += 2) {
    tvCtx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.22)';
    tvCtx.fillRect(0, y, 256, 1);
  }
  for (let i = 0; i < 420; i++) {
    const v = 90 + Math.floor(Math.random() * 140);
    tvCtx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    tvCtx.fillRect(Math.random() * 256, Math.random() * 128, 3, 2);
  }
  tvCtx.fillStyle = '#dc2626';
  tvCtx.fillRect(0, 34, 256, 22);
  tvCtx.fillStyle = '#ffffff';
  tvCtx.font = 'bold 14px "Noto Sans TC", monospace';
  tvCtx.textAlign = 'center';
  tvCtx.textBaseline = 'middle';
  tvCtx.fillText('[緊急廣播] 請勿回頭', 128, 45);
  tvCtx.font = 'bold 20px monospace';
  tvCtx.fillStyle = '#e2e8f0';
  tvCtx.fillText('NO SIGNAL', 128, 86);

  const tvAlertTex = new THREE.CanvasTexture(tvCanvas);
  tvAlertTex.colorSpace = THREE.SRGBColorSpace;
  tvAlertTex.wrapS = THREE.RepeatWrapping;
  tvAlertTex.wrapT = THREE.RepeatWrapping;

  let tvStaticActive = false;
  let lastTvTick = -1;
  function activateTvStaticAlert() {
    tvStaticActive = true;
    lastTvTick = -1;
    const mats = [groups.booths?.userData.boothTvScreenMat, groups.infield?.userData.overheadTvScreenMat];
    for (const m of mats) {
      if (!m) continue;
      m.map = tvAlertTex;
      m.color.setHex(0xffffff);
      m.needsUpdate = true;
    }
  }

  function clear() {
    for (const m of extraTrashCanMeshes) m.visible = false;
    deskActive = false;
    deskVanished = false;
    deskFrontLight.intensity = 0;
    if (serviceDeskFigure) serviceDeskFigure.visible = false;
    const signMats = groups.booths?.userData.infoSignMats;
    if (signMats) {
      for (const m of signMats) m.color.setHex(0xffffff);
    }

    workerActive = false;
    for (const wg of workerGroups) wg.visible = false;
    workerLight.intensity = 0;

    groups.booths?.userData.setBeardChenSanta?.(false);
    const circleEntries = groups.booths?.userData.circleLightboxEntries || [];
    for (const e of circleEntries) {
      for (const c of e.caps) c.material = e.origMat;
    }
    for (const s of activeStoreOpens) {
      s.redInnerWall.visible = false;
      s.halfShutter.visible = false;
      if (s.upperMat) s.upperMat.color.setHex(0xd8dee9);
    }
    activeStoreOpens = [];

    if (tvStaticActive) {
      tvStaticActive = false;
      const mats = [groups.booths?.userData.boothTvScreenMat, groups.infield?.userData.overheadTvScreenMat];
      for (const m of mats) {
        if (!m) continue;
        m.map = null;
        m.color.setHex(0x0f172a);
        m.needsUpdate = true;
      }
      tvAlertTex.offset.set(0, 0);
    }

    for (const entry of activeTowerEntries) {
      entry.bulbs.material = entry.origMat;
    }
    activeTowerEntries = [];
    for (const bm of towerBeamMeshes) bm.visible = false;
    for (const sp of towerSpotMeshes) sp.visible = false;

    if (materials.floorMat.map !== origFloorMap) {
      materials.floorMat.map = origFloorMap;
      materials.floorMat.needsUpdate = true;
    }

    thunderPending = false;
    setAmbienceMuted?.(false);
    if (thunderActive) {
      thunderActive = false;
      stormDome.visible = false;
      stormDomeMat.color.setHex(0x556278);
      rainLines.visible = false;
      if (scene.userData.skyDome) scene.userData.skyDome.visible = true;
      if (scene.background) scene.background.setHex(origBgHex);
      if (scene.fog) scene.fog.color.setHex(origFogHex);
      scene.environmentIntensity = origEnvIntensity;
      if (fadeOutAndPause) fadeOutAndPause(thunderAudio, 100);
      else {
        thunderAudio.pause();
        thunderAudio.currentTime = 0;
      }
    }

    sitActive = false;
    sitGroup.visible = false;
    phoneLight.intensity = 0;

    burnActiveRound = false;
    burnTriggered = false;
    fireGroup.visible = false;
    fireLight.intensity = 0;
    if (fadeOutAndPause) {
      fadeOutAndPause(fireRushAudio, 100);
      fadeOutAndPause(fireCracklingAudio, 100);
    } else {
      fireRushAudio.pause();
      fireRushAudio.currentTime = 0;
      fireCracklingAudio.pause();
      fireCracklingAudio.currentTime = 0;
    }
  }

  function update(dt, nowSec, playerPos) {
    if (!deskActive && !workerActive && !thunderPending && !thunderActive && !burnActiveRound && activeStoreOpens.length === 0 && !sitActive && !tvStaticActive) return;
    if (tvStaticActive && (lastTvTick < 0 || nowSec - lastTvTick >= 0.08)) {
      lastTvTick = nowSec;
      tvAlertTex.offset.y = (Math.random() - 0.5) * 0.03;
      const tint = Math.random() < 0.2 ? 0xcbd5e1 : 0xffffff;
      const mats = [groups.booths?.userData.boothTvScreenMat, groups.infield?.userData.overheadTvScreenMat];
      for (const m of mats) {
        if (m) m.color.setHex(tint);
      }
    }
    if (activeStoreOpens.length > 0) {
      const flick = Math.sin(nowSec * 19.0) * Math.sin(nowSec * 7.3);
      const colHex = flick > 0.45 ? 0x6b2025 : 0xffb4b4;
      for (const s of activeStoreOpens) {
        if (s.upperMat) s.upperMat.color.setHex(colHex);
      }
    }
    if (sitActive) {
      const spot = playerPos.x < 0 ? sitLeftSpot : sitRightSpot;
      sitGroup.position.set(spot.x, spot.y - 0.16, spot.z);
      sitGroup.lookAt(0, spot.y - 0.16, -62);
    }
    if (deskActive && !deskVanished && serviceDeskFigure && deskAnchor) {
      const dx = deskAnchor.x - playerPos.x;
      const dz = deskAnchor.z - playerPos.z;
      const dist = Math.hypot(dx, dz);
      // Vanish ONLY when player actually walks close to the service desk
      if (dist < 4.8) {
        deskVanished = true;
        serviceDeskFigure.visible = false;
        deskFrontLight.intensity = 0;
      }
    }

    if (workerActive) {
      const sideIdx = playerPos.x < 0 ? 0 : 1;
      workerLight.position.set(workerSpots[sideIdx].x, 2.8, workerSpots[sideIdx].z);
      for (let i = 0; i < 2; i++) {
        const sp = workerSpots[i];
        const dx = sp.x - playerPos.x;
        const dz = sp.z - playerPos.z;
        const dist = Math.hypot(dx, dz);
        workerGroups[i].lookAt(sp.x + dx, 0, sp.z + dz);
        if (dist < 4.5 && dist > 0.001) {
          playerPos.x = sp.x - (dx / dist) * 4.5;
          playerPos.z = sp.z - (dz / dist) * 4.5;
        }
      }
    }

    if (thunderPending) {
      const triggerStorm = isMobile
        ? pillarPairs[10] && pillarPairs[19] && playerPos.z < Math.min(pillarPairs[10].inner.z, pillarPairs[19].inner.z)
        : playerPos.z < -13.5 || Math.abs(playerPos.x) > 3.0;
      if (triggerStorm) {
        startThunderstormNow();
      }
    }

    if (thunderActive) {
      for (let i = 0; i < rainCount; i++) {
        let ry = rainPos[i * 6 + 1] - dt * 28;
        if (ry < -6.5) {
          ry = 22;
          const [rx, rz] = sampleOpenFieldRainPos();
          rainPos[i * 6] = rx;
          rainPos[i * 6 + 2] = rz;
          rainPos[i * 6 + 3] = rx + rainSlantX;
          rainPos[i * 6 + 5] = rz;
        }
        rainPos[i * 6 + 1] = ry;
        rainPos[i * 6 + 4] = ry - rainLen;
      }
      rainAttr.needsUpdate = true;

      nextLightningTimer -= dt;
      if (nextLightningTimer <= 0) {
        lightningFlashTimer = 0.09;
        nextLightningTimer = 3.4 + Math.random() * 4.2;
      }
      if (lightningFlashTimer > 0) {
        lightningFlashTimer -= dt;
        stormDomeMat.color.setHex(0xcbd5e1);
        scene.environmentIntensity = 1.65;
        if (scene.background) scene.background.setHex(0x64748b);
      } else {
        stormDomeMat.color.setHex(0x556278);
        scene.environmentIntensity = origEnvIntensity;
        if (scene.background) scene.background.setHex(0x0b1220);
      }
    }

    if (burnActiveRound) {
      if (!burnTriggered) {
        const entries = groups.pillars?.userData.trashCanEntries || [];
        for (const entry of entries) {
          const sc = entry.sectionCode;
          if (sc === 'A1' || sc === 'A2' || sc === 'B1' || sc === 'B2') continue;
          const d = Math.hypot(playerPos.x - entry.innerX, playerPos.z - entry.innerZ);
          if (d < 5.2) {
            burnTriggered = true;
            fireGroup.position.set(entry.innerX, 0, entry.innerZ);
            fireGroup.visible = true;
            cancelAudioFade?.(fireRushAudio, 0.65);
            fireRushAudio.currentTime = 0;
            fireRushAudio.play().catch(() => {});
            cancelAudioFade?.(fireCracklingAudio, 0.55);
            fireCracklingAudio.currentTime = 0;
            fireCracklingAudio.play().catch(() => {});
            break;
          }
        }
      }
      if (burnTriggered) {
        const distToFire = Math.hypot(playerPos.x - fireGroup.position.x, playerPos.z - fireGroup.position.z);
        const atten = Math.max(0.07, Math.min(1, 1 - (distToFire - 2.0) / 16.0));
        fireCracklingAudio.volume = 0.55 * atten;
        fireShaderMat.uniforms.uTime.value = nowSec;
        for (let i = 0; i < sparkCount; i++) {
          const sm = sparkMeta[i];
          sm.y += dt * sm.speed;
          if (sm.y > 2.65) sm.y = 0.85;
          const sway = Math.sin(nowSec * sm.swayFreq + sm.phase) * sm.swayAmp;
          const sx = sm.bx + sway;
          sparkPos[i * 6] = sx;
          sparkPos[i * 6 + 1] = sm.y;
          sparkPos[i * 6 + 2] = sm.bz;
          sparkPos[i * 6 + 3] = sx + sway * 0.25;
          sparkPos[i * 6 + 4] = sm.y + 0.13;
          sparkPos[i * 6 + 5] = sm.bz;
        }
        sparkAttr.needsUpdate = true;
        for (let i = 0; i < smokeWisps.length; i++) {
          const w = smokeWisps[i];
          const sp = (nowSec * 0.32 + w.phase) % 1.0;
          const sy = 1.5 + sp * 2.5;
          w.mesh.position.set(w.driftX * sp + Math.sin(nowSec * 1.4 + i) * 0.14, sy, w.driftZ * sp + Math.cos(nowSec * 1.2 + i) * 0.14);
          w.mesh.scale.setScalar(0.65 + sp * 1.45);
          w.mesh.lookAt(playerPos.x, sy, playerPos.z);
          w.mat.opacity = (1 - sp) * 0.34;
        }
        fireLight.intensity = 9.0 + Math.sin(nowSec * 19.0) * 3.2 + Math.sin(nowSec * 31.0) * 2.0;
        fireLight.position.set(
          Math.sin(nowSec * 23.0) * 0.12,
          1.45 + Math.cos(nowSec * 17.0) * 0.08,
          Math.cos(nowSec * 29.0) * 0.12
        );
      }
    }
  }

  return {
    preloadPromise: Promise.all(preloadPromises),
    activateExtraTrashCan,
    activateServiceDeskFigure,
    activateOutfieldTower,
    activateFloorBlue,
    activateThunderstorm,
    activateBurningTrashCan,
    activateOutfieldSittingPerson,
    activateSweepingWorker,
    activateBeardChenSanta,
    activateSignSwapCircle,
    activateStoreOpenRed,
    activateTvStaticAlert,
    clear,
    update,
  };
}
