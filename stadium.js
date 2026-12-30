import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  createFloorTileTextures,
  createBorderTileTextures,
  createDarkStripTextures,
  createWhiteLineTextures,
  createGreenLineTextures,
  createConcreteTexture,
  createTactileTexture,
} from './art/textures.js';
import { buildConcourse } from './geo/concourse.js';
import { buildPillars } from './geo/pillars.js';
import { buildStairs } from './geo/stairs.js';
import { buildBooths } from './geo/booths.js';
import { buildInfield } from './geo/infield.js';
import { buildSurroundings } from './geo/surroundings.js';
import { createPlayerController } from './player/controller.js';
import { createGameLoop } from './game/loop.js';

const canvas = document.getElementById('game');
const loaderEl = document.getElementById('loader');
const progressEl = document.getElementById('loadProgress');
const statusEl = document.getElementById('loadStatus');
const zoneBadgeEl = document.getElementById('zoneBadge');

function setProgress(value, text) {
  progressEl.value = value;
  statusEl.textContent = text;
}

async function init() {
  setProgress(0.15, '初始化 WebGL 渲染器...');

  const isMobile =
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    window.matchMedia?.('(pointer: coarse)').matches;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !isMobile,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.0 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const baseExposure = isMobile ? 0.92 : 0.88;
  const BRIGHTNESS_STORAGE_KEY = 'game_brightness_mode';
  const BRIGHTNESS_MODES = [
    { id: 'normal', label: '亮度：正常', mult: 1.0 },
    { id: 'bright', label: '亮度：明亮', mult: 1.3 },
    { id: 'dark', label: '亮度：灰暗', mult: 0.75 },
  ];
  let brightnessIdx = 0;
  try {
    const savedMode = localStorage.getItem(BRIGHTNESS_STORAGE_KEY);
    const foundIdx = BRIGHTNESS_MODES.findIndex((m) => m.id === savedMode);
    if (foundIdx >= 0) brightnessIdx = foundIdx;
  } catch {
    // Ignore storage access errors in restricted contexts
  }
  const brightnessBtn = document.getElementById('brightnessBtn');
  const applyBrightnessMode = () => {
    const mode = BRIGHTNESS_MODES[brightnessIdx];
    renderer.toneMappingExposure = baseExposure * mode.mult;
    if (brightnessBtn) brightnessBtn.textContent = mode.label;
  };
  applyBrightnessMode();
  if (brightnessBtn) {
    const stopTouch = (e) => e.stopPropagation();
    brightnessBtn.addEventListener('pointerdown', stopTouch);
    brightnessBtn.addEventListener('touchstart', stopTouch, { passive: true });
    brightnessBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      brightnessIdx = (brightnessIdx + 1) % BRIGHTNESS_MODES.length;
      applyBrightnessMode();
      try {
        localStorage.setItem(BRIGHTNESS_STORAGE_KEY, BRIGHTNESS_MODES[brightnessIdx].id);
      } catch {
        // Ignore storage access errors
      }
    });
  }
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = isMobile ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const requestShadowUpdate = () => {
    renderer.shadowMap.needsUpdate = true;
  };

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x020306); // Near-black night sky horizon
  scene.fog = new THREE.FogExp2(0x020306, 0.0115);

  // Tile the moonless starry sky onto a large sky dome with RepeatWrapping (no mirror symmetry)
  // and 3x2 tiling (120 deg per tile > camera FOV) so stars stay crisp without visible repetition
  new THREE.TextureLoader().load('./assets/night-sky-new-moon.jpg', (skyTex) => {
    skyTex.colorSpace = THREE.SRGBColorSpace;
    skyTex.wrapS = THREE.RepeatWrapping;
    skyTex.wrapT = THREE.RepeatWrapping;
    skyTex.repeat.set(3, 2);
    skyTex.offset.set(0.23, 0.12);
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(340, 48, 24),
      new THREE.MeshBasicMaterial({
        map: skyTex,
        color: 0xc8d2e6,
        side: THREE.BackSide,
        fog: false,
        depthWrite: false,
      })
    );
    skyDome.rotation.y = 0.85;
    scene.add(skyDome);
    scene.userData.skyDome = skyDome;
  });

  // Environment IBL reflection via RoomEnvironment + PMREMGenerator (desktop only; skipped on mobile for iOS Safari FPS)
  if (!isMobile) {
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnvTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = roomEnvTex;
    scene.environmentIntensity = 0.09;
    pmremGenerator.dispose();
  } else {
    scene.environment = null;
    scene.environmentIntensity = 0;
  }

  const camera = new THREE.PerspectiveCamera(
    68,
    window.innerWidth / window.innerHeight,
    0.1,
    420
  );
  let basePortraitHFov = 60;
  let desiredPortraitHFov = 60;
  let portraitTargetHFov = 60;
  let lightShowFovActive = false;
  function updateCameraFov() {
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    camera.aspect = aspect;
    if (aspect < 1) {
      const halfRad = (portraitTargetHFov * Math.PI) / 360;
      const vFov = (2 * Math.atan(Math.tan(halfRad) / aspect) * 180) / Math.PI;
      camera.fov = Math.min(118, Math.max(68, vFov));
    } else {
      camera.fov = 68;
    }
    camera.updateProjectionMatrix();
  }
  updateCameraFov();

  // Lighting: deep blackout hemisphere + faint moonlight + dramatic infield mound spotlight
  const hemiLight = new THREE.HemisphereLight(0x141e30, 0x0b0d12, isMobile ? 0.26 : 0.06);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0x384b6b, isMobile ? 0.16 : 0.09);
  sunLight.position.set(28, 45, -35);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(isMobile ? 512 : 2048, isMobile ? 512 : 2048);
  sunLight.shadow.camera.left = -110;
  sunLight.shadow.camera.right = 110;
  sunLight.shadow.camera.top = 110;
  sunLight.shadow.camera.bottom = -110;
  sunLight.shadow.camera.far = 260;
  sunLight.shadow.bias = -0.002;
  sunLight.shadow.normalBias = 0.08;
  scene.add(sunLight);

  // Subtle blue stadium accent light near home plate
  const accentLight = new THREE.PointLight(0x4f94ff, 0.6, 12);
  accentLight.position.set(0, 3.8, -3.5);
  scene.add(accentLight);

  // Focused infield spotlight illuminating pitcher's mound & home plate in the dark (Photo 0fae0165)
  const fieldSpot = new THREE.SpotLight(0xfff4e0, 180, 130, Math.PI * 0.18, 0.65, 1.3);
  fieldSpot.position.set(0, 34, -42);
  fieldSpot.target.position.set(0, -6.4, -76);
  scene.add(fieldSpot);
  scene.add(fieldSpot.target);

  setProgress(0.45, '生成地磚與建築材質...');

  const floorTex = createFloorTileTextures();
  const borderFloorTex = createBorderTileTextures();
  const darkStripTex = createDarkStripTextures();
  const whiteLineTex = createWhiteLineTextures();
  const greenLineTex = createGreenLineTextures();
  const concreteTex = createConcreteTexture('#cdcbc2', false);
  const wallTex = createConcreteTexture('#c6c7c2', true);
  wallTex.repeat.set(6, 2);

  const ceilingPaintTex = new THREE.Texture();
  ceilingPaintTex.wrapS = THREE.RepeatWrapping;
  ceilingPaintTex.wrapT = THREE.RepeatWrapping;
  ceilingPaintTex.colorSpace = THREE.SRGBColorSpace;
  ceilingPaintTex.repeat.set(3, 3);

  const whitePaintTex = new THREE.TextureLoader().load('./assets/white-paint-tex.jpg', (tex) => {
    ceilingPaintTex.image = tex.image;
    ceilingPaintTex.needsUpdate = true;
  });
  whitePaintTex.wrapS = THREE.RepeatWrapping;
  whitePaintTex.wrapT = THREE.RepeatWrapping;
  whitePaintTex.colorSpace = THREE.SRGBColorSpace;
  whitePaintTex.repeat.set(1, 2);

  // Lightweight shared micro-grain roughness map (128x128) to break up flat PBR surfaces
  const microCanvas = document.createElement('canvas');
  microCanvas.width = 128;
  microCanvas.height = 128;
  const microCtx = microCanvas.getContext('2d');
  const microImg = microCtx.createImageData(128, 128);
  for (let i = 0; i < microImg.data.length; i += 4) {
    const v = 185 + Math.floor(Math.random() * 55);
    microImg.data[i] = v;
    microImg.data[i + 1] = v;
    microImg.data[i + 2] = v;
    microImg.data[i + 3] = 255;
  }
  microCtx.putImageData(microImg, 0, 0);
  const microRoughnessTex = new THREE.CanvasTexture(microCanvas);
  microRoughnessTex.wrapS = THREE.RepeatWrapping;
  microRoughnessTex.wrapT = THREE.RepeatWrapping;
  microRoughnessTex.repeat.set(4, 4);

  const materials = {
    floorMat: new THREE.MeshStandardMaterial({
      map: floorTex.map,
      roughnessMap: floorTex.roughnessMap,
      roughness: 0.92,
      metalness: 0.02,
      envMapIntensity: 0.05,
    }),
    darkStripMat: new THREE.MeshStandardMaterial({
      map: darkStripTex.map,
      roughnessMap: darkStripTex.roughnessMap,
      roughness: 0.92,
      metalness: 0.02,
      envMapIntensity: 0.06,
    }),
    whiteLineMat: new THREE.MeshStandardMaterial({
      map: whiteLineTex.map,
      roughnessMap: whiteLineTex.roughnessMap,
      roughness: 0.9,
      metalness: 0.02,
      envMapIntensity: 0.06,
    }),
    greenLineMat: new THREE.MeshStandardMaterial({
      map: greenLineTex.map,
      roughnessMap: greenLineTex.roughnessMap,
      roughness: 0.9,
      metalness: 0.02,
      envMapIntensity: 0.06,
    }),
    borderFloorMat: new THREE.MeshStandardMaterial({
      map: borderFloorTex.map,
      roughnessMap: borderFloorTex.roughnessMap,
      roughness: 0.94,
      metalness: 0.02,
      envMapIntensity: 0.05,
    }),
    tactileMat: new THREE.MeshStandardMaterial({
      map: createTactileTexture(),
      roughness: 0.85,
    }),
    concreteMat: new THREE.MeshStandardMaterial({
      map: concreteTex,
      roughnessMap: microRoughnessTex,
      roughness: 0.88,
      envMapIntensity: 0.18,
    }),
    pillarPaintMat: new THREE.MeshStandardMaterial({
      map: whitePaintTex,
      roughnessMap: microRoughnessTex,
      roughness: 0.38,
      metalness: 0.04,
      envMapIntensity: 0.22,
    }),
    ceilingPaintTex,
    ceilingPaintMat: new THREE.MeshStandardMaterial({
      map: ceilingPaintTex,
      color: 0xa8bad4,
      roughness: 0.45,
      metalness: 0.0,
      envMapIntensity: 0.0,
      emissiveMap: ceilingPaintTex,
      emissive: new THREE.Color(0x7c90ad),
      emissiveIntensity: 0.15,
      side: THREE.DoubleSide,
    }),
    wallMat: new THREE.MeshStandardMaterial({
      map: wallTex,
      roughness: 0.82,
    }),
    steelMat: new THREE.MeshStandardMaterial({
      color: 0x7b838e,
      roughnessMap: microRoughnessTex,
      roughness: 0.36,
      metalness: 0.78,
      envMapIntensity: 0.65,
    }),
    greenRailMat: new THREE.MeshStandardMaterial({
      color: 0x1c6b47,
      roughnessMap: microRoughnessTex,
      roughness: 0.44,
      metalness: 0.32,
      envMapIntensity: 0.45,
    }),
    guardiansBlueMat: new THREE.MeshStandardMaterial({
      color: 0x153063,
      roughnessMap: microRoughnessTex,
      roughness: 0.52,
      metalness: 0.14,
      envMapIntensity: 0.30,
    }),
    barrierMat: new THREE.MeshStandardMaterial({
      color: 0x1e242e,
      roughnessMap: microRoughnessTex,
      roughness: 0.40,
      metalness: 0.45,
      envMapIntensity: 0.45,
    }),
    lightStripMat: new THREE.MeshBasicMaterial({
      color: 0xf8fbff,
    }),
  };

  setProgress(0.7, '建置 2F 內野環狀大廳與看台...');

  const concourseGroup = buildConcourse(scene, materials);
  const pillarsGroup = buildPillars(scene, materials);
  const stairsGroup = buildStairs(scene, materials);
  const boothsGroup = buildBooths(scene, materials);
  const infieldGroup = buildInfield(scene, materials);
  buildSurroundings(scene);

  setProgress(0.95, '準備就緒...');
  const player = createPlayerController(camera, canvas, zoneBadgeEl);

  const gameLoop = createGameLoop({
    scene,
    player,
    materials,
    isMobile,
    fieldLights: { hemiLight, sunLight, fieldSpot },
    requestShadowUpdate,
    setLightShowFov: (active) => {
      if (!isMobile) return;
      lightShowFovActive = !!active;
      desiredPortraitHFov = lightShowFovActive ? 90 : basePortraitHFov;
    },
    groups: {
      concourse: concourseGroup,
      pillars: pillarsGroup,
      stairs: stairsGroup,
      booths: boothsGroup,
      infield: infieldGroup,
    },
    ui: {
      inningBadge: document.getElementById('inningBadge'),
      modeBadge: document.getElementById('modeBadge'),
      toastEl: document.getElementById('gameToast'),
      fadeEl: document.getElementById('transitionFade'),
      victoryEl: document.getElementById('victoryOverlay'),
      victoryStatsEl: document.getElementById('victoryStats'),
      subtitleEl: document.getElementById('storySubtitle'),
      skipIntroBtn: document.getElementById('skipIntroBtn'),
      elevatorPanel: document.getElementById('elevatorPanel'),
      openingOverlay: document.getElementById('openingOverlay'),
      controlsHint: document.getElementById('controlsHint'),
    },
  });

  document.getElementById('panelModeCBtn')?.addEventListener('click', () => {
    gameLoop.chooseIntroMode('both');
  });
  document.getElementById('restartBtn')?.addEventListener('click', () => gameLoop.restart());

  const muteBtn = document.getElementById('muteBtn');
  if (muteBtn) {
    const syncMuteLabel = () => {
      muteBtn.textContent = gameLoop.isGlobalMuted() ? '音效：靜音' : '音效：開';
    };
    syncMuteLabel();
    const stopTouch = (e) => e.stopPropagation();
    muteBtn.addEventListener('pointerdown', stopTouch);
    muteBtn.addEventListener('touchstart', stopTouch, { passive: true });
    muteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      gameLoop.setGlobalMuted(!gameLoop.isGlobalMuted());
      syncMuteLabel();
    });
  }

  window.addEventListener('resize', () => {
    updateCameraFov();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  setProgress(0.97, '載入異常事件 3D 模型中 (Loading...)');
  if (gameLoop.readyPromise) {
    await gameLoop.readyPromise;
  }
  requestShadowUpdate();
  setTimeout(requestShadowUpdate, 3000);
  setProgress(1, '完成');
  setTimeout(() => {
    loaderEl.classList.add('hidden');
  }, 250);

  let prevTime = performance.now();
  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - prevTime) / 1000);
    prevTime = now;

    player.update(dt);
    gameLoop.update(dt, now * 0.001);
    if (Math.abs(portraitTargetHFov - desiredPortraitHFov) > 0.05) {
      portraitTargetHFov += (desiredPortraitHFov - portraitTargetHFov) * Math.min(1, dt * 4.5);
      updateCameraFov();
    }
    renderer.render(scene, camera);
  }

  if (import.meta.env.DEV) {
    import('./game/debugPanel.js').then(({ mountDebugPanel }) => {
      mountDebugPanel(gameLoop, {
        getPortraitHFov: () => basePortraitHFov,
        setPortraitHFov: (v) => {
          basePortraitHFov = v;
          if (!lightShowFovActive) {
            desiredPortraitHFov = v;
            portraitTargetHFov = v;
            updateCameraFov();
          }
        },
      });
    });
  }

  requestAnimationFrame(animate);
}

init();
