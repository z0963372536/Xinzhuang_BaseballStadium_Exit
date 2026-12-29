import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { PILLAR_PAIRS, setTrashCanColliders } from '../geo/layout.js';
import { createNightAmbience } from './nightAudio.js';
import { createLightShowFans } from './lightShowPhase1.js';
import { createExtraAnomalies } from './extraAnomalies.js';

const COMPENDIUM_KEY = 'xinchangcastle_encountered_anomalies_v1';
const ANOMALY_COMPENDIUM = [
  { id: 'red_lights', name: '新莊冥燈' },
  { id: 'flipped_signs', name: '反指標' },
  { id: 'blue_power_scoreboard', name: '藍色力量' },
  { id: 'blackout_elevator', name: '誰關燈?' },
  { id: 'dancing_coach', name: '暗號打不完' },
  { id: 'trash_cans_outer', name: '垃圾桶本來就在這邊?' },
  { id: 'extra_trash_can', name: '再來一桶' },
  { id: 'net_gone_baseballs', name: '小心界外球' },
  { id: 'service_desk_figure', name: '服務台的藍色背影' },
  { id: 'outfield_light_tower_on', name: '中流砥柱' },
  { id: 'floor_pattern_blue', name: '固若金邦' },
  { id: 'heavy_thunderstorm', name: '雨咒邦' },
  { id: 'burning_trash_can', name: '比博人傳還燃垃圾桶' },
  { id: 'outfield_sitting_person', name: '是誰還不回家?' },
  { id: 'sweeping_worker', name: '永不回頭的清潔員' },
  { id: 'beard_chen_santa', name: '聖誕鬍鬚陳' },
  { id: 'sign_swap_circle', name: '跑錯棚的燈箱' },
  { id: 'store_open_red', name: '牛血牛汗' },
  { id: 'tv_static_alert', name: '沒收的轉播' },
  { id: 'light_show_phase1', name: '護國神山燈光秀', secret: true },
];

function getEncounteredSet() {
  try {
    const raw = localStorage.getItem(COMPENDIUM_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}

function recordEncounteredAnomaly(id) {
  if (!id || id === 'normal') return;
  try {
    const set = getEncounteredSet();
    if (!set.has(id)) {
      set.add(id);
      localStorage.setItem(COMPENDIUM_KEY, JSON.stringify([...set]));
    }
  } catch {
    // Ignore storage errors in private browsing
  }
}

/**
 * 9-Inning Exit-8 Style Loop & Anomaly Controller for Xinzhuang Stadium 2F.
 */
export function createGameLoop({
  scene,
  player,
  materials,
  groups,
  ui,
  isMobile = false,
  fieldLights = null,
  requestShadowUpdate = null,
  setLightShowFov = null,
}) {
  const nightAmbience = createNightAmbience();

  // Shared mobile Audio unlock registry & anti-pop fade helpers
  const AUDIO_MUTE_KEY = 'game_audio_muted';
  let globalMuted = false;
  try {
    globalMuted = localStorage.getItem(AUDIO_MUTE_KEY) === '1';
  } catch {}
  nightAmbience.setGlobalMuted(globalMuted);

  const audioFadeTimers = new WeakMap();
  function cancelAudioFade(audioEl, restoreVol = null) {
    if (!audioEl) return;
    const prevTimer = audioFadeTimers.get(audioEl);
    if (prevTimer) {
      clearInterval(prevTimer);
      audioFadeTimers.delete(audioEl);
    }
    if (restoreVol !== null) {
      audioEl.volume = restoreVol;
    }
  }
  function fadeOutAndPause(audioEl, ms = 100) {
    if (!audioEl) return;
    cancelAudioFade(audioEl);
    if (audioEl.paused) {
      audioEl.currentTime = 0;
      return;
    }
    const startVol = audioEl.volume;
    const steps = Math.max(2, Math.round(ms / 20));
    let step = 0;
    const timer = setInterval(() => {
      step++;
      const t = step / steps;
      audioEl.volume = Math.max(0, startVol * (1 - t));
      if (step >= steps) {
        clearInterval(timer);
        audioFadeTimers.delete(audioEl);
        audioEl.pause();
        audioEl.currentTime = 0;
        audioEl.volume = startVol;
      }
    }, Math.max(15, Math.round(ms / steps)));
    audioFadeTimers.set(audioEl, timer);
  }

  const unlockableAudios = [];
  const unlockedAudios = new WeakSet();
  function registerAudioForUnlock(audioEl) {
    if (audioEl && !unlockableAudios.includes(audioEl)) {
      audioEl.muted = globalMuted;
      unlockableAudios.push(audioEl);
    }
    return audioEl;
  }
  function setGlobalMuted(muted) {
    globalMuted = !!muted;
    nightAmbience.setGlobalMuted(globalMuted);
    for (const a of unlockableAudios) {
      a.muted = globalMuted;
    }
    try {
      localStorage.setItem(AUDIO_MUTE_KEY, globalMuted ? '1' : '0');
    } catch {}
  }
  function unlockAllRegisteredAudios() {
    for (const a of unlockableAudios) {
      if (unlockedAudios.has(a)) continue;
      const prevVol = a.volume;
      a.muted = true;
      a.play()
        .then(() => {
          a.pause();
          a.currentTime = 0;
          a.muted = globalMuted;
          a.volume = prevVol;
          unlockedAudios.add(a);
        })
        .catch(() => {
          a.muted = globalMuted;
          a.volume = prevVol;
        });
    }
  }
  window.addEventListener('pointerdown', unlockAllRegisteredAudios, { passive: true });
  window.addEventListener('touchstart', unlockAllRegisteredAudios, { passive: true });
  window.addEventListener('keydown', unlockAllRegisteredAudios, { passive: true });

  const state = {
    phase: 'intro_walk', // 'intro_walk' | 'intro_panel' | 'intro_ding' | 'playing'
    introStep: 0,
    mode: 'both',
    activeWing: 'right', // 'right' | 'left'
    committedSide: null,
    pendingWingAnomaly: false,
    inning: 1,
    hasAnomaly: false,
    anomalyId: null,
    anomalyScope: 'center', // 'left' | 'right' | 'center'
    lastVisitedSide: 'right',
    hasEnteredWing: false,
    mistakes: 0,
    startTime: performance.now(),
    transitioning: false,
    finished: false,
    dingTimer: 0,
    closingTimer: 0,
  };

  function playElevatorDing() {
    nightAmbience.playElevatorDing(() => {
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const playTone = (freq, startOffset, dur) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset);
          gain.gain.setValueAtTime(0.001, ctx.currentTime + startOffset);
          gain.gain.exponentialRampToValueAtTime(0.24, ctx.currentTime + startOffset + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0008, ctx.currentTime + startOffset + dur);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(ctx.currentTime + startOffset);
          osc.stop(ctx.currentTime + startOffset + dur);
        };
        playTone(880, 0, 0.9);
        playTone(1318.5, 0.16, 1.15);
      } catch {
        // Ignore audio errors if blocked by browser policy
      }
    });
  }

  function setSubtitle(text) {
    if (!ui.subtitleEl) return;
    if (!text) {
      ui.subtitleEl.classList.add('hidden');
      ui.subtitleEl.textContent = '';
    } else {
      ui.subtitleEl.textContent = text;
      ui.subtitleEl.classList.remove('hidden');
    }
  }

  const fpsMonitorEl = document.getElementById('fpsMonitor');
  let fpsFrameCount = 0;
  let fpsLastMs = performance.now();

  const anomalyGroup = new THREE.Group();
  scene.add(anomalyGroup);

  // Wing-closure barrier shutter (blocks the inactive side at bay 13 or bay 15)
  const barrierGroup = new THREE.Group();
  scene.add(barrierGroup);

  const barrierMesh = buildWingBarrier();
  barrierGroup.add(barrierMesh);

  // Find animated elevator doors & LED inning marquee in boothsGroup
  let elevatorDoors = null;
  let prevDoorWantOpen = null;
  let inningMarquee = null;
  let lastInningMqDraw = -1;
  let lastInningMqKey = '';
  let exteriorInningMarquee = null;
  let lastExtMqDraw = -1;
  let lastExtMqInning = -1;
  let extMarqueeScrollTime = 0;
  let randomizeCorridorLights = null;
  if (groups.booths) {
    groups.booths.traverse((obj) => {
      if (obj.userData?.elevatorDoors) elevatorDoors = obj.userData.elevatorDoors;
      if (obj.userData?.inningMarquee) inningMarquee = obj.userData.inningMarquee;
      if (obj.userData?.exteriorInningMarquee) exteriorInningMarquee = obj.userData.exteriorInningMarquee;
    });
  }
  scene.traverse((obj) => {
    if (obj.userData?.randomizeCorridorLights) {
      randomizeCorridorLights = obj.userData.randomizeCorridorLights;
    }
  });

  // Cache original emissive/color values we may mutate during anomalies
  const origLightColor = materials.lightStripMat.color.clone();
  let mobileCorridorBoostFactor = 1.9;
  let mobileFieldBoostFactor = 1.8;
  const baseHemiInt = fieldLights?.hemiLight ? fieldLights.hemiLight.intensity : 0.32;
  const baseSunInt = fieldLights?.sunLight ? fieldLights.sunLight.intensity : 0.22;
  const baseSpotInt = fieldLights?.fieldSpot ? fieldLights.fieldSpot.intensity : 180;

  function applyMobileFieldBoost(enabled) {
    if (!isMobile || !fieldLights) return;
    const f = enabled ? mobileFieldBoostFactor : 1.0;
    if (fieldLights.hemiLight) fieldLights.hemiLight.intensity = baseHemiInt * f;
    if (fieldLights.sunLight) fieldLights.sunLight.intensity = baseSunInt * f;
    if (fieldLights.fieldSpot) fieldLights.fieldSpot.intensity = baseSpotInt * (enabled ? 0.85 + 0.35 * f : 1.0);
    scene.environmentIntensity = origEnvIntensity * (enabled ? 0.8 + 0.25 * f : 1.0);
  }

  let marqueeHoldTimer = 2.0;
  let marqueeScrollTime = 0;
  const isMobileMarquee =
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    window.matchMedia?.('(pointer: coarse)').matches;
  let mobileMarqueeScale = 0.72; // Mobile-only scale (desktop stays 1.0 / 42px)

  function resetMarqueeHold() {
    marqueeHoldTimer = 2.0;
    marqueeScrollTime = 0;
    lastInningMqDraw = -1;
  }
  const bluePowerTex = new THREE.TextureLoader().load('./assets/blue-power.jpg');
  bluePowerTex.colorSpace = THREE.SRGBColorSpace;
  const faFubonTex = new THREE.TextureLoader().load('./assets/fa_ccby_fubon.jpg');
  faFubonTex.colorSpace = THREE.SRGBColorSpace;

  function buildWingBarrier() {
    const g = new THREE.Group();
    const shMat = new THREE.MeshStandardMaterial({
      color: 0x262e3d,
      roughness: 0.5,
      metalness: 0.55,
      side: THREE.DoubleSide,
    });
    const wall = new THREE.Mesh(new THREE.BoxGeometry(7.6, 4.4, 0.08), shMat);
    wall.position.y = 2.2;
    g.add(wall);

    const signCanvas = document.createElement('canvas');
    signCanvas.width = 512;
    signCanvas.height = 128;
    const ctx = signCanvas.getContext('2d');
    ctx.fillStyle = '#7f1d1d';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#fca5a5';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 500, 116);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 42px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('本側已散場封閉', 256, 62);
    ctx.font = '24px "Noto Sans TC", sans-serif';
    ctx.fillStyle = '#fecaca';
    ctx.fillText('請往另一側或回電梯', 256, 102);

    const tex = new THREE.CanvasTexture(signCanvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const plaqueMat = new THREE.MeshBasicMaterial({ map: tex });
    const plaqueGeo = new THREE.PlaneGeometry(3.2, 0.8);

    const plaqueFront = new THREE.Mesh(plaqueGeo, plaqueMat);
    plaqueFront.position.set(0, 1.85, 0.06);
    g.add(plaqueFront);

    const plaqueBack = new THREE.Mesh(plaqueGeo, plaqueMat);
    plaqueBack.rotation.y = Math.PI;
    plaqueBack.position.set(0, 1.85, -0.06);
    g.add(plaqueBack);

    return g;
  }

  function positionBarrier(closedWing) {
    // Place barrier across inner-to-outer line at 左2 (i=13) when Left is closed, or 右2 (i=16) when Right is closed
    const p = closedWing === 'left' ? PILLAR_PAIRS[13] : PILLAR_PAIRS[16];
    const midX = (p.inner.x + p.outer.x) * 0.5;
    const midZ = (p.inner.z + p.outer.z) * 0.5;
    const angle = Math.atan2(p.outer.x - p.inner.x, p.outer.z - p.inner.z);
    barrierGroup.position.set(midX, 0, midZ);
    barrierGroup.rotation.y = angle + Math.PI / 2;
  }

  const savedLights = new Map();
  const savedEmissives = new Map();
  const origEnvIntensity = scene.environmentIntensity ?? 1.0;
  const tmpLightPos = new THREE.Vector3();
  let blackoutPending = false;

  // Pre-create blackout elevator beacon & reusable anomaly PointLight with intensity 0
  // so toggling any anomaly never triggers WebGL shader recompilation
  const elevBeacon = new THREE.PointLight(0xe0f2fe, 0, 18, 1.5);
  elevBeacon.position.set(0, 2.6, -6.6);
  scene.add(elevBeacon);

  const anomalyPointLight = new THREE.PointLight(0xffffff, 0, 55);
  scene.add(anomalyPointLight);
  const redCorridorPointLight = new THREE.PointLight(0xcc1111, 0, 24, 1.6);
  redCorridorPointLight.castShadow = false;
  scene.add(redCorridorPointLight);

  // Preload CC-BY pitcher model (CHRIST-STUDY) shaded as a mysterious dark shadow figure in the coach's box
  let coachDancerGroup = null;
  let coachDancerGroupRight = null;
  let coachDancerPending = false;
  let coachTargetX = 31.17;
  let coachSpotMesh = null;
  if (isMobile) {
    const csCanvas = document.createElement('canvas');
    csCanvas.width = 64;
    csCanvas.height = 64;
    const csCtx = csCanvas.getContext('2d');
    const csGrad = csCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
    csGrad.addColorStop(0.0, 'rgba(219, 234, 254, 0.72)');
    csGrad.addColorStop(0.55, 'rgba(147, 197, 253, 0.28)');
    csGrad.addColorStop(1.0, 'rgba(147, 197, 253, 0.0)');
    csCtx.fillStyle = csGrad;
    csCtx.fillRect(0, 0, 64, 64);
    coachSpotMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(5.5, 5.5),
      new THREE.MeshBasicMaterial({
        map: new THREE.CanvasTexture(csCanvas),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    coachSpotMesh.rotation.x = -Math.PI / 2;
    coachSpotMesh.castShadow = false;
    coachSpotMesh.receiveShadow = false;
    coachSpotMesh.visible = false;
    scene.add(coachSpotMesh);
  }
  const shadowFigureMat = new THREE.MeshStandardMaterial({
    color: 0x050608,
    roughness: 0.92,
    metalness: 0.05,
  });
  const gltfLoader = new GLTFLoader();
  gltfLoader.setMeshoptDecoder(MeshoptDecoder);
  gltfLoader.load(
    `${import.meta.env.BASE_URL}assets/models/pitcher_baseball_ccby_CHRIST-STUDY.glb`,
    (gltf) => {
      const root = gltf.scene;
      root.updateMatrixWorld(true);
      const box = new THREE.Box3();
      root.traverse((obj) => {
        if (obj.isMesh) {
          obj.frustumCulled = false;
          obj.material = shadowFigureMat;
          box.expandByObject(obj);
        }
      });
      if (box.isEmpty()) box.setFromObject(root);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const scale = size.y > 0.001 ? 3.2 / size.y : 1;

      const wrapper = new THREE.Group();
      root.scale.multiplyScalar(scale);
      root.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
      wrapper.add(root);
      wrapper.visible = false;
      scene.add(wrapper);
      coachDancerGroup = wrapper;

      const rightClone = wrapper.clone();
      rightClone.visible = false;
      scene.add(rightClone);
      coachDancerGroupRight = rightClone;
    },
    undefined,
    () => {}
  );

  // Preload CC-BY baseball model (hammaadakhtar) for the net-gone flying baseballs anomaly
  const flyingBallsGroup = new THREE.Group();
  flyingBallsGroup.visible = false;
  scene.add(flyingBallsGroup);
  const flyingBalls = [];
  let flyingBallsActive = false;
  let netGonePendingTrigger = false;
  let netGonePitchingLoop = false;
  let nextBallCooldown = 0;
  let singleBallFlightT = 0;
  let fallBallTimer = null;
  const fallBallAudio = registerAudioForUnlock(new Audio('./assets/sound/voice/fallball.mp3'));
  fallBallAudio.loop = false;
  fallBallAudio.preload = 'auto';
  fallBallAudio.volume = 0.85;

  const whatIsThatAudio1 = registerAudioForUnlock(new Audio('./assets/sound/voice/whatisthat.mp3'));
  whatIsThatAudio1.loop = false;
  whatIsThatAudio1.preload = 'auto';
  whatIsThatAudio1.volume = 0.88;

  const whatIsThatAudio2 = registerAudioForUnlock(new Audio('./assets/sound/voice/whatisthat2.mp3'));
  whatIsThatAudio2.loop = false;
  whatIsThatAudio2.preload = 'auto';
  whatIsThatAudio2.volume = 0.88;

  let consecutiveMissAnomalyId = null;
  let consecutiveMissCount = 0;
  let missedHintPlayedThisRound = false;

  function startSingleBallFlight() {
    if (fallBallTimer !== null) {
      clearTimeout(fallBallTimer);
      fallBallTimer = null;
    }
    if (!state.hasAnomaly || state.anomalyId !== 'net_gone_baseballs') return;
    netGonePitchingLoop = true;
    flyingBallsActive = true;
    flyingBallsGroup.visible = true;
    singleBallFlightT = 0;
    const p = player.getPosition();
    if (flyingBalls[0]) {
      flyingBalls[0].origin.x = p.x < 0 ? -4.5 : 4.5;
      flyingBalls[0].targetX = p.x;
      flyingBalls[0].targetZ = p.z;
    }
  }

  const baseballPreloadPromise = new Promise((resolve) => {
    gltfLoader.load(
      `${import.meta.env.BASE_URL}assets/models/baseball_ccby_hammaadakhtar.glb`,
      (gltf) => {
        const root = gltf.scene;
        root.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);
        const maxDim = Math.max(size.x, size.y, size.z, 0.001);
        const scale = 0.30 / maxDim; // ~30cm baseball: clearly visible without looking oversized

        const proto = new THREE.Group();
        root.scale.multiplyScalar(scale);
        root.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
        root.traverse((o) => {
          if (o.isMesh) {
            o.castShadow = false;
            o.receiveShadow = false;
          }
        });
        proto.add(root);
        lightShowFans.userData.setBaseballProto?.(proto);

        const ball = proto.clone();
        flyingBallsGroup.add(ball);
        flyingBalls.push({
          mesh: ball,
          origin: { x: 4.5, y: -4.2, z: -76 },
          targetX: 0,
          targetZ: -14,
        });
        console.info('[Preload] Loaded baseball_ccby_hammaadakhtar.glb');
        resolve();
      },
      undefined,
      (err) => {
        console.error('[Preload] Failed baseball_ccby_hammaadakhtar.glb', err);
        resolve();
      }
    );
  });

  function activateScoreboardAnomaly() {
    if (!groups.infield?.userData.sbScreenMat) return;
    const m = groups.infield.userData.sbScreenMat;
    const chosenTex = Math.random() < 0.5 ? bluePowerTex : faFubonTex;
    m.map = chosenTex;
    m.color.setHex(0xffffff);
    m.toneMapped = false;
    m.fog = false;
    m.needsUpdate = true;
  }

  function activateTrashCanAnomaly() {
    const entries = groups.pillars?.userData.trashCanEntries;
    if (!entries || entries.length === 0) return;
    const newColliders = [];
    for (const e of entries) {
      e.mesh.position.set(e.outerX, 0, e.outerZ);
      e.mesh.rotation.y = e.rotY + Math.PI;
      newColliders.push({ x: e.outerX, z: e.outerZ });
    }
    setTrashCanColliders(newColliders);
  }

  function activateNetGoneAnomaly() {
    if (groups.infield?.userData.netGroup) {
      groups.infield.userData.netGroup.visible = false;
    }
    netGonePendingTrigger = true;
    flyingBallsActive = false;
    flyingBallsGroup.visible = false;
  }

  const lightShowFans = createLightShowFans(
    groups.infield?.userData.fanSeatAnchors || [],
    750,
    {
      canopyBayMats: groups.infield?.userData.canopyBayMats || [],
      canopySpotAnchors: groups.infield?.userData.canopySpotAnchors || [],
      ledRibbonMat: groups.infield?.userData.ledRibbonMat || null,
      rightScoreboardMesh: groups.infield?.userData.rightScoreboardMesh || null,
      leftScoreboardMesh: groups.infield?.userData.leftScoreboardMesh || null,
      upperFanSeatAnchors: groups.infield?.userData.upperFanSeatAnchors || [],
      outfieldLightAnchors: groups.infield?.userData.outfieldLightAnchors || [],
      registerAudioForUnlock,
      onFastballImpact: () => {
        if (ui.fadeEl) {
          ui.fadeEl.classList.add('active');
          setTimeout(() => ui.fadeEl.classList.remove('active'), 260);
        }
      },
      onSubBassHit: () => nightAmbience.playSubBassHit(0.22, 0.85),
      onLightShowEnded: () => {
        if (state.anomalyId === 'light_show_phase1' && lightShowFans.visible) {
          clearAnomalies();
        }
      },
    }
  );
  scene.add(lightShowFans);

  const extraAnomalies = createExtraAnomalies({
    scene,
    materials,
    groups,
    origEnvIntensity: scene.environmentIntensity,
    pillarPairs: PILLAR_PAIRS,
    isMobile,
    setAmbienceMuted: (muted) => nightAmbience.setAmbienceMuted(muted),
    registerAudioForUnlock,
    fadeOutAndPause,
    cancelAudioFade,
  });

  let lightsCached = false;
  const cachedLightObjs = [];
  const cachedEmissiveMats = [];

  function ensureLightsCached() {
    if (lightsCached) return;
    lightsCached = true;
    scene.traverse((obj) => {
      if (obj === elevBeacon || obj === anomalyPointLight || obj === redCorridorPointLight || obj === lightShowFans) return;
      let p = obj.parent;
      while (p) {
        if (p === anomalyGroup || p === lightShowFans) return;
        p = p.parent;
      }
      obj.getWorldPosition(tmpLightPos);
      const distToElev = Math.hypot(tmpLightPos.x, tmpLightPos.z - -7.4);
      if (distToElev < 3.6) return;

      if (obj.isLight) {
        cachedLightObjs.push(obj);
      } else if (obj.isMesh && obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m && typeof m.emissiveIntensity === 'number' && m.emissiveIntensity > 0 && !cachedEmissiveMats.includes(m)) {
            cachedEmissiveMats.push(m);
          }
        }
      }
    });
  }

  function cacheAndDimStadium(envIntensity = 0.04, hemiFloor = 0.015, spotKeep = 0) {
    ensureLightsCached();
    for (const obj of cachedLightObjs) {
      if (!savedLights.has(obj)) savedLights.set(obj, obj.intensity);
      if (obj.isAmbientLight || obj.isHemisphereLight) {
        obj.intensity = hemiFloor;
      } else if (obj.isSpotLight && obj.intensity > 50 && spotKeep > 0) {
        // Keep subtle infield fieldSpot outline for light show readability without pitch-black field
        obj.intensity = savedLights.get(obj) * spotKeep;
      } else {
        obj.intensity = 0;
      }
    }
    for (const m of cachedEmissiveMats) {
      if (!savedEmissives.has(m)) savedEmissives.set(m, m.emissiveIntensity);
      m.emissiveIntensity = 0;
    }
    scene.environmentIntensity = envIntensity;
    materials.lightStripMat.color.setHex(0x090b10);
  }

  function clearAnomalies() {
    blackoutPending = false;
    coachDancerPending = false;
    netGonePendingTrigger = false;
    netGonePitchingLoop = false;
    nextBallCooldown = 0;
    if (fallBallTimer !== null) {
      clearTimeout(fallBallTimer);
      fallBallTimer = null;
    }
    fadeOutAndPause(fallBallAudio, 100);
    flyingBallsActive = false;
    flyingBallsGroup.visible = false;
    lightShowFans.visible = false;
    setLightShowFov?.(false);
    if (lightShowFans.userData.resetVisuals) lightShowFans.userData.resetVisuals();
    extraAnomalies.clear();
    if (groups.infield?.userData.netGroup) {
      groups.infield.userData.netGroup.visible = true;
    }
    const entries = groups.pillars?.userData.trashCanEntries;
    if (entries && entries.length > 0) {
      const innerColliders = [];
      for (const e of entries) {
        e.mesh.position.set(e.innerX, 0, e.innerZ);
        e.mesh.rotation.y = e.rotY;
        innerColliders.push({ x: e.innerX, z: e.innerZ });
      }
      setTrashCanColliders(innerColliders);
    }
    if (coachDancerGroup) coachDancerGroup.visible = false;
    if (coachDancerGroupRight) coachDancerGroupRight.visible = false;
    if (coachSpotMesh) coachSpotMesh.visible = false;
    missedHintPlayedThisRound = false;
    elevBeacon.intensity = 0;
    anomalyPointLight.intensity = 0;
    redCorridorPointLight.intensity = 0;
    applyMobileFieldBoost(false);
    groups.concourse?.userData.setMobileCorridorBoost?.(false);
    groups.concourse?.userData.setCorridorRedMode?.(false);
    scene.environmentIntensity = origEnvIntensity;
    for (const [light, origInt] of savedLights.entries()) {
      light.intensity = origInt;
    }
    savedLights.clear();
    for (const [mat, origEmissive] of savedEmissives.entries()) {
      mat.emissiveIntensity = origEmissive;
    }
    savedEmissives.clear();
    while (anomalyGroup.children.length > 0) {
      const child = anomalyGroup.children.pop();
      anomalyGroup.remove(child);
    }
    materials.lightStripMat.color.copy(origLightColor);
    if (groups.pillars) {
      groups.pillars.traverse((obj) => {
        if (obj.userData.isSectionSign) {
          obj.rotation.z = 0;
        }
      });
    }
    if (groups.infield?.userData.sbScreenMat) {
      const m = groups.infield.userData.sbScreenMat;
      m.map = null;
      m.color.setHex(0x0d121a);
      m.needsUpdate = true;
    }
    requestShadowUpdate?.();
  }

  function spawnAnomaly(wing, forcedPick = null) {
    const isRight = wing === 'right';
    const midBay = isRight ? 20 : 9;
    const pMid = PILLAR_PAIRS[midBay];
    const midPos = {
      x: (pMid.inner.x + pMid.outer.x) * 0.5,
      z: (pMid.inner.z + pMid.outer.z) * 0.5,
    };

    const anomalyPool = [
      'red_lights',
      'flipped_signs',
      'blue_power_scoreboard',
      'blackout_elevator',
      'dancing_coach',
      'trash_cans_outer',
      'net_gone_baseballs',
      'extra_trash_can',
      'service_desk_figure',
      'outfield_light_tower_on',
      'floor_pattern_blue',
      'heavy_thunderstorm',
      'burning_trash_can',
      'outfield_sitting_person',
      'sweeping_worker',
      'beard_chen_santa',
      'sign_swap_circle',
      'store_open_red',
      'tv_static_alert',
      ...(state.inning === 9 ? ['light_show_phase1'] : []),
    ];
    const pick = forcedPick || anomalyPool[Math.floor(Math.random() * anomalyPool.length)];
    state.anomalyId = pick;

    state.anomalyScope = 'center';

    if (pick === 'red_lights') {
      groups.concourse?.userData.setMobileCorridorBoost?.(false);
      materials.lightStripMat.color.setHex(0xff1e2d);
      groups.concourse?.userData.setCorridorRedMode?.(true);
      anomalyPointLight.color.setHex(0xff2222);
      anomalyPointLight.intensity = 14;
      anomalyPointLight.distance = 26;
      anomalyPointLight.position.set(midPos.x, 3.6, midPos.z);
      redCorridorPointLight.color.setHex(0xcc1111);
      redCorridorPointLight.intensity = 12;
      redCorridorPointLight.position.set(0, 3.6, -15.5);
    } else if (pick === 'flipped_signs') {
      if (groups.pillars) {
        groups.pillars.traverse((obj) => {
          if (obj.userData.isSectionSign) {
            obj.rotation.z = Math.PI;
          }
        });
      }
    } else if (pick === 'dancing_coach') {
      coachTargetX = isRight ? 31.17 : -31.17;
      coachDancerPending = true;
    } else if (pick === 'trash_cans_outer') {
      activateTrashCanAnomaly();
    } else if (pick === 'net_gone_baseballs') {
      activateNetGoneAnomaly();
    } else if (pick === 'blue_power_scoreboard') {
      activateScoreboardAnomaly();
    } else if (pick === 'extra_trash_can') {
      extraAnomalies.activateExtraTrashCan();
    } else if (pick === 'service_desk_figure') {
      extraAnomalies.activateServiceDeskFigure();
    } else if (pick === 'outfield_light_tower_on') {
      applyMobileFieldBoost(false);
      extraAnomalies.activateOutfieldTower();
    } else if (pick === 'floor_pattern_blue') {
      extraAnomalies.activateFloorBlue();
    } else if (pick === 'heavy_thunderstorm') {
      applyMobileFieldBoost(false);
      extraAnomalies.activateThunderstorm();
    } else if (pick === 'burning_trash_can') {
      extraAnomalies.activateBurningTrashCan();
    } else if (pick === 'outfield_sitting_person') {
      extraAnomalies.activateOutfieldSittingPerson();
    } else if (pick === 'sweeping_worker') {
      extraAnomalies.activateSweepingWorker();
    } else if (pick === 'beard_chen_santa') {
      extraAnomalies.activateBeardChenSanta();
    } else if (pick === 'sign_swap_circle') {
      extraAnomalies.activateSignSwapCircle();
    } else if (pick === 'store_open_red') {
      extraAnomalies.activateStoreOpenRed();
    } else if (pick === 'tv_static_alert') {
      extraAnomalies.activateTvStaticAlert();
    } else if (pick === 'light_show_phase1') {
      applyMobileFieldBoost(false);
      groups.concourse?.userData.setMobileCorridorBoost?.(false);
      setLightShowFov?.(true);
      cacheAndDimStadium(0.01, 0.02, 0.06);
      lightShowFans.visible = true;
      nightAmbience.playSubBassHit(0.24, 0.9);
    } else if (pick === 'blackout_elevator') {
      applyMobileFieldBoost(false);
      groups.concourse?.userData.setMobileCorridorBoost?.(false);
      // Reuse pre-cached non-elevator lights & emissive materials (no runtime scene.traverse)
      ensureLightsCached();
      for (const obj of cachedLightObjs) {
        if (!savedLights.has(obj)) savedLights.set(obj, obj.intensity);
      }
      for (const m of cachedEmissiveMats) {
        if (!savedEmissives.has(m)) savedEmissives.set(m, m.emissiveIntensity);
      }

      blackoutPending = true;
    }
    requestShadowUpdate?.();
  }

  function updateHud() {
    if (ui.inningBadge) {
      ui.inningBadge.textContent = `第 ${state.inning} 局 / 9 局`;
    }
    if (ui.modeBadge) {
      ui.modeBadge.textContent = '雙側模式';
    }
  }

  function showToast(text, isError = false) {
    if (!ui.toastEl) return;
    ui.toastEl.textContent = text;
    ui.toastEl.classList.remove('error', 'visible');
    if (isError) ui.toastEl.classList.add('error');
    void ui.toastEl.offsetWidth;
    ui.toastEl.classList.add('visible');
    setTimeout(() => ui.toastEl.classList.remove('visible'), 2600);
  }

  function setupRound(resetInning = false, keepView = false, forcedPick = null) {
    if (resetInning) {
      state.inning = 1;
      state.finished = false;
      state.mistakes = 0;
      state.startTime = performance.now();
    }

    clearAnomalies();
    state.hasEnteredWing = false;
    state.committedSide = null;
    state.pendingWingAnomaly = false;
    barrierGroup.visible = false;

    // Inning 1 is always normal unless forced; Innings 2..9 have ~60% anomaly chance
    state.hasAnomaly =
      forcedPick === 'normal'
        ? false
        : forcedPick
          ? true
          : state.inning > 1 && Math.random() < 0.6;
    if (state.hasAnomaly) {
      if (forcedPick) {
        spawnAnomaly(state.lastVisitedSide || 'right', forcedPick);
      } else {
        const spawnWing = Math.random() < 0.5 ? 'right' : 'left';
        spawnAnomaly(spawnWing);
      }
    } else {
      state.anomalyId = null;
      state.anomalyScope = 'center';
    }

    if (
      isMobile &&
      (!state.hasAnomaly ||
        (state.anomalyId !== 'light_show_phase1' &&
          state.anomalyId !== 'red_lights' &&
          state.anomalyId !== 'blackout_elevator'))
    ) {
      groups.concourse?.userData.setMobileCorridorBoost?.(true, mobileCorridorBoostFactor);
    }
    if (
      isMobile &&
      (!state.hasAnomaly ||
        (state.anomalyId !== 'light_show_phase1' &&
          state.anomalyId !== 'blackout_elevator' &&
          state.anomalyId !== 'heavy_thunderstorm' &&
          state.anomalyId !== 'outfield_light_tower_on'))
    ) {
      applyMobileFieldBoost(true);
    }

    // Spawn inside the elevator cab facing out toward the lobby & concourse; doors slide open!
    if (elevatorDoors) {
      elevatorDoors.openAmount = 0;
      elevatorDoors.left.position.x = elevatorDoors.midX - 0.355;
      elevatorDoors.right.position.x = elevatorDoors.midX + 0.355;
    }
    if (!keepView) {
      // Spawn inside the elevator cab with a natural level view facing the doors
      player.teleport(0.0, -6.05, 0.0, 0.0);
    }
    updateHud();
  }

  function triggerRoundResolution(choseForward, exitSide = state.lastVisitedSide) {
    if (state.transitioning || state.finished) return;
    state.transitioning = true;
    player.setFrozen(true);

    // Judge only the side the player actually walked down (center anomalies apply to both sides)
    const anomalyAppliesToSide =
      state.hasAnomaly &&
      (state.anomalyScope === 'center' || state.anomalyScope === exitSide);

    const correct = choseForward ? !anomalyAppliesToSide : anomalyAppliesToSide;
    const fadeDelay = choseForward ? 1500 : 1200; // Wait for fade-out + elevator running sound before ding
    if (choseForward) {
      setTimeout(() => {
        if (state.transitioning && !state.finished) nightAmbience.playElevatorMove();
      }, 280);
    } else {
      nightAmbience.playElevatorMove();
    }
    if (ui.fadeEl) {
      setTimeout(() => {
        ui.fadeEl.classList.add('active');
      }, choseForward ? 0 : 450);
    }

    setTimeout(() => {
      if (correct) {
        if (state.hasAnomaly && state.anomalyId) {
          recordEncounteredAnomaly(state.anomalyId);
        }
        consecutiveMissAnomalyId = null;
        consecutiveMissCount = 0;
        state.inning += 1;
        if (state.inning > 9) {
          state.finished = true;
          if (document.pointerLockElement) document.exitPointerLock();
          if (ui.victoryEl) {
            const sec = Math.round((performance.now() - state.startTime) / 1000);
            ui.victoryStatsEl.textContent = `通關時間：${sec} 秒 · 失誤次數：${state.mistakes} 次`;
            renderCompendium();
            showVictorySequence();
          }
        } else {
          setupRound(false);
          playElevatorDing();
        }
      } else {
        if (state.hasAnomaly && state.anomalyId) {
          if (state.anomalyId === consecutiveMissAnomalyId) {
            consecutiveMissCount += 1;
          } else {
            consecutiveMissAnomalyId = state.anomalyId;
            consecutiveMissCount = 1;
          }
        } else {
          consecutiveMissAnomalyId = null;
          consecutiveMissCount = 0;
        }
        state.mistakes += 1;
        state.inning = 1;
        setupRound(false);
        playElevatorDing();
      }

      setTimeout(() => {
        if (ui.fadeEl) ui.fadeEl.classList.remove('active', 'fail');
        resetMarqueeHold();
        state.transitioning = false;
        // Brief pause while elevator doors slide open so holding W doesn't dash through closed doors
        setTimeout(() => {
          if (!state.finished && state.phase === 'playing') {
            player.setFrozen(false);
          }
        }, 750);
      }, 380);
    }, fadeDelay);
  }

  function startIntro() {
    clearAnomalies();
    barrierGroup.visible = false;
    state.phase = 'intro_walk';
    state.introStep = 0;
    player.setFrozen(false);
    state.inning = 1;
    state.finished = false;
    state.mistakes = 0;
    if (ui.skipIntroBtn) ui.skipIntroBtn.classList.remove('hidden');
    if (ui.elevatorPanel) ui.elevatorPanel.classList.add('hidden');
    if (ui.controlsHint) ui.controlsHint.classList.remove('hidden');

    // Start at outermost wing (randomly Left A11 or Right B11), facing inward toward home plate
    const startRight = Math.random() < 0.5;
    const pStart = PILLAR_PAIRS[startRight ? 28 : 1];
    const sx = (pStart.inner.x + pStart.outer.x) * 0.5;
    const sz = (pStart.inner.z + pStart.outer.z) * 0.5;
    const pNext = PILLAR_PAIRS[startRight ? 27 : 2];
    const nx = (pNext.inner.x + pNext.outer.x) * 0.5;
    const nz = (pNext.inner.z + pNext.outer.z) * 0.5;
    const yaw = Math.atan2(-(nx - sx), -(nz - sz));

    player.teleport(sx, sz, yaw, -0.04);
    updateHud();
    setSubtitle('');

    // Show full-screen black opening story card in the center
    if (ui.openingOverlay) {
      ui.openingOverlay.classList.remove('hidden', 'fade-out');
      const dismiss = () => {
        if (ui.openingOverlay.classList.contains('fade-out')) return;
        ui.openingOverlay.classList.add('fade-out');
        setTimeout(() => ui.openingOverlay.classList.add('hidden'), 680);
      };
      ui.openingOverlay.onclick = dismiss;
      setTimeout(dismiss, 4500);
    }
  }

  function finishIntroWithMode(_chosenMode) {
    state.mode = 'both';
    if (ui.elevatorPanel) ui.elevatorPanel.classList.add('hidden');
    if (ui.controlsHint) ui.controlsHint.classList.remove('hidden');
    if (ui.skipIntroBtn) ui.skipIntroBtn.classList.add('hidden');

    state.phase = 'intro_ding';
    state.dingTimer = 2.6;
    state.inning = 1;
    state.mistakes = 0;
    state.startTime = performance.now();
    if (randomizeCorridorLights) randomizeCorridorLights();
    requestShadowUpdate?.();
    updateHud();
    player.teleport(0.0, -6.05, 0.0, 0.0);
    resetMarqueeHold();
    playElevatorDing();
    nightAmbience.start();
    setSubtitle('');
  }

  const elevCreditsBtn = document.getElementById('elevCreditsBtn');
  const elevCreditsBox = document.getElementById('elevCreditsBox');
  if (elevCreditsBtn && elevCreditsBox) {
    elevCreditsBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      elevCreditsBox.classList.toggle('hidden');
    });
  }

  const endingLine1 = document.getElementById('endingLine1');
  const endingPhotoWrap = document.getElementById('endingPhotoWrap');
  const endingPhotoEl = document.getElementById('endingPhoto');
  const endingFooter = document.getElementById('endingFooter');
  const toggleCompendiumBtn = document.getElementById('toggleCompendiumBtn');
  const compendiumPanel = document.getElementById('compendiumPanel');
  let endingTimers = [];

  if (toggleCompendiumBtn && compendiumPanel) {
    toggleCompendiumBtn.addEventListener('click', () => {
      compendiumPanel.classList.toggle('hidden');
    });
  }

  function renderCompendium() {
    const encountered = getEncounteredSet();
    if (toggleCompendiumBtn) {
      toggleCompendiumBtn.textContent = `異常遭遇圖鑑（已遭遇 ${encountered.size} / ${ANOMALY_COMPENDIUM.length} 種）▾`;
    }
    if (!compendiumPanel) return;
    compendiumPanel.innerHTML = '';
    for (const item of ANOMALY_COMPENDIUM) {
      const unlocked = encountered.has(item.id);
      const div = document.createElement('div');
      div.className = `comp-item${unlocked ? ' unlocked' : ''}`;
      const label = item.secret && !unlocked ? '???' : item.name;
      div.textContent = `${unlocked ? '✓' : '·'} ${label}`;
      compendiumPanel.appendChild(div);
    }
  }

  function showVictorySequence() {
    for (const t of endingTimers) clearTimeout(t);
    endingTimers = [];
    if (endingLine1) endingLine1.classList.remove('show');
    if (endingPhotoWrap) endingPhotoWrap.classList.remove('show');
    if (endingPhotoEl) {
      endingPhotoEl.src = `${import.meta.env.BASE_URL}assets/leave.jpg`;
      endingPhotoEl.style.display = 'block';
    }
    if (endingFooter) endingFooter.classList.remove('show');
    if (compendiumPanel) compendiumPanel.classList.add('hidden');
    if (ui.victoryEl) ui.victoryEl.classList.remove('hidden');
    endingTimers.push(setTimeout(() => endingLine1?.classList.add('show'), 200));
    endingTimers.push(setTimeout(() => endingPhotoWrap?.classList.add('show'), 1600));
    endingTimers.push(setTimeout(() => endingFooter?.classList.add('show'), 2400));
  }

  // Start with the opening narrative sequence
  startIntro();

  return {
    readyPromise: Promise.all([extraAnomalies.preloadPromise, baseballPreloadPromise]),
    getDebugState() {
      return {
        inning: state.inning,
        phase: state.phase,
        mode: state.mode,
        hasAnomaly: state.hasAnomaly,
        anomalyId: state.anomalyId,
        anomalyScope: state.anomalyScope,
        marqueeScale: mobileMarqueeScale,
      };
    },
    setMarqueeScale(scale) {
      mobileMarqueeScale = Math.max(0.45, Math.min(1.25, Number(scale) || 0.72));
    },
    setMobileCorridorBoostFactor(factor) {
      mobileCorridorBoostFactor = Math.max(1.0, Math.min(3.5, Number(factor) || 1.9));
      const normalLighting =
        !state.hasAnomaly ||
        (state.anomalyId !== 'light_show_phase1' &&
          state.anomalyId !== 'red_lights' &&
          state.anomalyId !== 'blackout_elevator');
      if (isMobile && normalLighting) {
        groups.concourse?.userData.setMobileCorridorBoost?.(true, mobileCorridorBoostFactor);
      }
    },
    setMobileFieldBoostFactor(factor) {
      mobileFieldBoostFactor = Math.max(1.0, Math.min(3.5, Number(factor) || 1.8));
      const normalField =
        !state.hasAnomaly ||
        (state.anomalyId !== 'light_show_phase1' &&
          state.anomalyId !== 'blackout_elevator' &&
          state.anomalyId !== 'heavy_thunderstorm' &&
          state.anomalyId !== 'outfield_light_tower_on');
      if (isMobile && normalField) {
        applyMobileFieldBoost(true);
      }
    },
    forceRound(anomalyId, targetInning) {
      if (ui.openingOverlay) ui.openingOverlay.classList.add('hidden');
      if (ui.elevatorPanel) ui.elevatorPanel.classList.add('hidden');
      if (ui.skipIntroBtn) ui.skipIntroBtn.classList.add('hidden');
      if (ui.victoryEl) ui.victoryEl.classList.add('hidden');
      if (ui.fadeEl) ui.fadeEl.classList.remove('active', 'fail');
      state.transitioning = false;
      state.finished = false;
      state.phase = 'playing';
      player.setFrozen(false);
      setSubtitle('');
      if (typeof targetInning === 'number') state.inning = targetInning;
      if (randomizeCorridorLights) randomizeCorridorLights();
      setupRound(false, false, anomalyId);
      nightAmbience.start();
    },
    setMode(_newMode) {
      state.mode = 'both';
      if (randomizeCorridorLights) randomizeCorridorLights();
      if (ui.victoryEl) ui.victoryEl.classList.add('hidden');
      if (ui.elevatorPanel) ui.elevatorPanel.classList.add('hidden');
      if (ui.skipIntroBtn) ui.skipIntroBtn.classList.add('hidden');
      player.setFrozen(false);
      state.phase = 'playing';
      setSubtitle('');
      setupRound(true);
      showToast('已重置：雙側模式');
    },
    chooseIntroMode(mode) {
      finishIntroWithMode(mode);
    },
    skipIntro() {
      if (ui.skipIntroBtn) ui.skipIntroBtn.classList.add('hidden');
      if (ui.elevatorPanel) ui.elevatorPanel.classList.add('hidden');
      if (ui.openingOverlay) ui.openingOverlay.classList.add('hidden');
      player.setFrozen(false);
      state.phase = 'playing';
      setSubtitle('');
      setupRound(true);
    },
    restart() {
      if (ui.victoryEl) ui.victoryEl.classList.add('hidden');
      startIntro();
    },
    setGlobalMuted,
    isGlobalMuted: () => globalMuted,
    update(dt, nowSec) {
      fpsFrameCount += 1;
      const fpsNowMs = performance.now();
      if (fpsNowMs - fpsLastMs >= 500) {
        const fpsVal = Math.round((fpsFrameCount * 1000) / (fpsNowMs - fpsLastMs));
        if (fpsMonitorEl) fpsMonitorEl.textContent = `FPS: ${fpsVal}`;
        fpsFrameCount = 0;
        fpsLastMs = fpsNowMs;
      }

      const pos = player.getPosition();
      nightAmbience.updateSpatial(pos, player.getYaw());

      // Smoothly animate elevator doors using distance to the doorway plane (with hysteresis)
      if (elevatorDoors) {
        const doorDist =
          pos.z > -7.4
            ? Math.abs(pos.x)
            : Math.hypot(pos.x, pos.z - -7.4);
        const blackoutOpen =
          state.hasAnomaly && state.anomalyId === 'blackout_elevator' && !blackoutPending;
        let wantOpen;
        if (
          state.transitioning ||
          state.phase === 'intro_closing' ||
          state.phase === 'intro_panel' ||
          state.phase === 'intro_ding'
        ) {
          wantOpen = 0;
        } else if (blackoutOpen) {
          wantOpen = 1;
        } else if (prevDoorWantOpen === 1) {
          wantOpen = doorDist < 2.25 ? 1 : 0;
        } else {
          wantOpen = doorDist < 1.95 ? 1 : 0;
        }
        if (
          prevDoorWantOpen !== null &&
          wantOpen !== prevDoorWantOpen &&
          (state.phase === 'playing' || state.phase === 'intro_walk')
        ) {
          nightAmbience.playElevatorDoor(wantOpen === 1);
        }
        prevDoorWantOpen = wantOpen;
        const speed =
          state.transitioning || state.phase === 'intro_closing' || state.phase === 'intro_panel'
            ? 3.2
            : 2.2;
        elevatorDoors.openAmount += (wantOpen - elevatorDoors.openAmount) * Math.min(1, dt * speed);
        const slide = 0.355 + elevatorDoors.openAmount * 0.67;
        elevatorDoors.left.position.x = elevatorDoors.midX - slide;
        elevatorDoors.right.position.x = elevatorDoors.midX + slide;
      }

      // Scroll LED Inning Marquee above the elevator ("第 X 局 / 9 局 · 新莊棒球場 2F")
      // Throttled (~18 FPS) & distance-culled (distElev < 14) to avoid per-frame Canvas uploads
      if (inningMarquee) {
        if (marqueeHoldTimer > 0) {
          marqueeHoldTimer = Math.max(0, marqueeHoldTimer - dt);
        } else {
          marqueeScrollTime += dt;
        }
        const distElev = Math.hypot(pos.x, pos.z - -7.4);
        const mqKey = `${state.inning}_${isMobileMarquee ? mobileMarqueeScale : 1}`;
        const needsRedraw =
          lastInningMqDraw < 0 ||
          mqKey !== lastInningMqKey ||
          (marqueeHoldTimer <= 0 && nowSec - lastInningMqDraw >= 0.055);
        if (distElev < 14 && needsRedraw) {
          lastInningMqDraw = nowSec;
          lastInningMqKey = mqKey;
          const ctx = inningMarquee.canvas.getContext('2d');
          ctx.fillStyle = '#090d16';
          ctx.fillRect(0, 0, 512, 96);
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
          ctx.lineWidth = 1;
          for (let gy = 8; gy < 96; gy += 8) {
            ctx.beginPath();
            ctx.moveTo(0, gy);
            ctx.lineTo(512, gy);
            ctx.stroke();
          }
          const msg = `第 ${state.inning} 局 / 9 局   ·   新莊棒球場 2F   ·   `;
          const activeScale = isMobileMarquee ? mobileMarqueeScale : 1.0;
          const fontSize = Math.round(42 * activeScale);
          const baselineY = Math.round(48 + fontSize * 0.34);
          const startPadX = isMobileMarquee ? 16 : 0;
          ctx.font = `bold ${fontSize}px "Noto Sans TC", monospace`;
          ctx.fillStyle = '#fb923c';
          ctx.textAlign = 'left';
          const textW = ctx.measureText(msg).width;
          const offset = (marqueeScrollTime * 90) % textW;
          ctx.fillText(msg, startPadX - offset, baselineY);
          ctx.fillText(msg, startPadX + textW - offset, baselineY);
          inningMarquee.tex.needsUpdate = true;
        }
      }

      // Throttled (~18 FPS) & distance-culled exterior elevator lintel LED marquee
      if (exteriorInningMarquee) {
        const isPrePatrol =
          state.phase === 'intro_walk' ||
          state.phase === 'intro_closing' ||
          state.phase === 'intro_panel';
        if (!isPrePatrol) extMarqueeScrollTime += dt;
        const distElev = Math.hypot(pos.x, pos.z - -7.4);
        const inningKey = isPrePatrol ? '2F' : state.finished || state.inning > 9 ? 99 : state.inning;
        const needsRedraw =
          lastExtMqDraw < 0 ||
          inningKey !== lastExtMqInning ||
          (!isPrePatrol && nowSec - lastExtMqDraw >= 0.055);
        if (distElev < 28 && needsRedraw) {
          lastExtMqDraw = nowSec;
          lastExtMqInning = inningKey;
          const eCtx = exteriorInningMarquee.canvas.getContext('2d');
          eCtx.fillStyle = '#060a12';
          eCtx.fillRect(0, 0, 512, 96);
          eCtx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
          eCtx.lineWidth = 1;
          for (let gy = 6; gy < 96; gy += 6) {
            eCtx.beginPath();
            eCtx.moveTo(0, gy);
            eCtx.lineTo(512, gy);
            eCtx.stroke();
          }
          eCtx.fillStyle = '#fb923c';
          eCtx.textBaseline = 'middle';
          if (isPrePatrol) {
            eCtx.font = 'bold 54px "Noto Sans TC", monospace';
            eCtx.textAlign = 'center';
            eCtx.fillText('2F', 256, 50);
          } else {
            const ordMap = ['1ST', '2ND', '3RD', '4TH', '5TH', '6TH', '7TH', '8TH', '9TH'];
            const extMsg =
              inningKey === 99
                ? '   ●   GAME SET   |   比賽結束   ●   '
                : `   ●   目前局數：第 ${state.inning} 局   |   ${ordMap[Math.max(0, Math.min(8, state.inning - 1))]} INNING   ●   `;
            eCtx.font = 'bold 34px "Noto Sans TC", monospace';
            eCtx.textAlign = 'left';
            const tw = eCtx.measureText(extMsg).width;
            const off = (extMarqueeScrollTime * 85) % tw;
            eCtx.fillText(extMsg, 24 - off, 50);
            eCtx.fillText(extMsg, 24 + tw - off, 50);
          }
          exteriorInningMarquee.tex.needsUpdate = true;
        }
      }

      // Intro Phase 1 & 2: Walk from outfield end to home-plate shutters -> enter elevator
      if (state.phase === 'intro_walk') {
        const distHome = Math.hypot(pos.x, pos.z - -16.2);
        if (state.introStep === 0 && distHome < 12.0) {
          state.introStep = 1;
          setSubtitle('走到本壘後方才發現大入口鐵門也拉下來了……看來只好搭電梯下去了。');
        }
        if (Math.abs(pos.x) < 0.72 && pos.z > -6.35) {
          player.setFrozen(true);
          state.phase = 'intro_closing';
          state.closingTimer = 0.78;
          setSubtitle('');
          nightAmbience.playElevatorDoor(false);
        }
        return;
      }

      if (state.phase === 'intro_closing') {
        state.closingTimer -= dt;
        if (state.closingTimer <= 0) {
          state.phase = 'intro_panel';
          if (document.pointerLockElement) document.exitPointerLock();
          if (ui.elevatorPanel) ui.elevatorPanel.classList.remove('hidden');
          if (ui.controlsHint) ui.controlsHint.classList.add('hidden');
        }
        return;
      }

      if (state.phase === 'intro_panel') {
        return;
      }

      // Intro Phase 3: "Ding!" — keep player's own first-person camera view without forcing/snapping angles
      if (state.phase === 'intro_ding') {
        state.dingTimer -= dt;
        if (state.dingTimer <= 0) {
          player.setFrozen(false);
          state.phase = 'playing';
          setSubtitle('');
          setupRound(true, true);
          showToast('無異變請走往兩側外野，有異變請回到電梯');
        }
        return;
      }

      if (state.transitioning || state.finished) return;

      // Trigger halfway blackout once the player walks ~26m down either wing
      if (blackoutPending && Math.hypot(pos.x, pos.z - -12.0) > 26) {
        blackoutPending = false;
        nightAmbience.playFloodlightOff();
        scene.environmentIntensity = 0.04;
        materials.lightStripMat.color.setHex(0x090b10);
        for (const [light] of savedLights.entries()) {
          light.intensity = light.isAmbientLight || light.isHemisphereLight ? 0.015 : 0;
        }
        for (const [mat] of savedEmissives.entries()) {
          mat.emissiveIntensity = 0;
        }
        // Brighten the pre-created open elevator cab beacon so it shines down the dark concourse without shader hitch
        elevBeacon.intensity = 9;
      }

      // Reveal dark shadow pitchers in BOTH 1B (+31.17) and 3B (-31.17) coach's boxes
      if (coachDancerPending && Math.hypot(pos.x, pos.z - -12.0) > 18) {
        coachDancerPending = false;
        const activeSideX = pos.x < 0 ? -31.17 : 31.17;
        if (coachDancerGroup) {
          coachDancerGroup.position.set(-31.17, -6.4, -84.97);
          coachDancerGroup.lookAt(pos.x, -6.4, pos.z);
          coachDancerGroup.visible = true;
        }
        if (coachDancerGroupRight) {
          coachDancerGroupRight.position.set(31.17, -6.4, -84.97);
          coachDancerGroupRight.lookAt(pos.x, -6.4, pos.z);
          coachDancerGroupRight.visible = true;
        }
        anomalyPointLight.color.setHex(0xdbeafe);
        anomalyPointLight.intensity = isMobile ? 42 : 26;
        anomalyPointLight.distance = isMobile ? 28 : 22;
        anomalyPointLight.position.set(activeSideX, -2.5, -84.97);
        if (coachSpotMesh) {
          coachSpotMesh.position.set(activeSideX, -6.34, -84.97);
          coachSpotMesh.visible = true;
        }
      }
      if (coachDancerGroup && coachDancerGroup.visible) {
        coachDancerGroup.lookAt(pos.x, -6.4, pos.z);
        if (coachDancerGroupRight && coachDancerGroupRight.visible) {
          coachDancerGroupRight.lookAt(pos.x, -6.4, pos.z);
        }
        const activeSideX = pos.x < 0 ? -31.17 : 31.17;
        anomalyPointLight.position.set(activeSideX, -2.5, -84.97);
        if (coachSpotMesh) coachSpotMesh.position.set(activeSideX, -6.34, -84.97);
      }

      // Mobile-only: after missing the same anomaly 3 times in a row, play hint voice near outfield
      if (
        isMobile &&
        state.hasAnomaly &&
        state.anomalyId &&
        state.anomalyId === consecutiveMissAnomalyId &&
        consecutiveMissCount >= 3 &&
        !missedHintPlayedThisRound &&
        pos.z < -72
      ) {
        missedHintPlayedThisRound = true;
        const hintAudio = Math.random() < 0.5 ? whatIsThatAudio1 : whatIsThatAudio2;
        hintAudio.currentTime = 0;
        hintAudio.play().catch(() => {});
      }

      if (lightShowFans.visible && lightShowFans.userData.updateFans) {
        lightShowFans.userData.updateFans(nowSec, pos);
      }
      extraAnomalies.update(dt, nowSec, pos, player.getYaw());

      // Trigger fallball.mp3 then unconditionally start single-ball pitching after 0.75s (decoupled from ended callback)
      if (netGonePendingTrigger) {
        const pastA3orB3 = pos.z < Math.min(PILLAR_PAIRS[10].inner.z, PILLAR_PAIRS[19].inner.z);
        if (pastA3orB3) {
          netGonePendingTrigger = false;
          cancelAudioFade(fallBallAudio, 0.85);
          fallBallAudio.currentTime = 0;
          fallBallAudio.play().catch(() => {});
          fallBallTimer = setTimeout(startSingleBallFlight, 750);
        }
      }

      // Animate continuous single-ball pitching (1 ball at a time, 1.5..2.5s interval)
      if (netGonePitchingLoop && flyingBalls.length > 0) {
        if (flyingBallsActive) {
          const b = flyingBalls[0];
          singleBallFlightT = Math.min(1, singleBallFlightT + dt * 0.58);
          const t = singleBallFlightT;
          const bx = THREE.MathUtils.lerp(b.origin.x, b.targetX, t);
          const bz = THREE.MathUtils.lerp(b.origin.z, b.targetZ, t);
          const by = THREE.MathUtils.lerp(b.origin.y, 1.55, t) + Math.sin(t * Math.PI) * 4.2;
          b.mesh.position.set(bx, by, bz);
          b.mesh.rotation.x += dt * 11;
          b.mesh.rotation.z += dt * 8;
          if (t >= 1) {
            flyingBallsActive = false;
            flyingBallsGroup.visible = false;
            nextBallCooldown = 1.5 + Math.random() * 1.0;
          }
        } else {
          nextBallCooldown -= dt;
          if (nextBallCooldown <= 0) {
            startSingleBallFlight();
          }
        }
      }

      // Track which wing the player is exploring
      if (pos.x < -4.0) state.lastVisitedSide = 'left';
      else if (pos.x > 4.0) state.lastVisitedSide = 'right';

      // Only arm the elevator turn-back trigger after the player has walked out into the main concourse (z < -14.5)
      if (!state.hasEnteredWing && pos.z < -14.5) {
        state.hasEnteredWing = true;
      }

      // Forward exit trigger pushed past P29/P0 to the end fence & gate frame
      for (const [endIdx, prevIdx] of [
        [0, 1],
        [29, 28],
      ]) {
        const pEnd = PILLAR_PAIRS[endIdx];
        const pPrev = PILLAR_PAIRS[prevIdx];
        const endMidX = (pEnd.inner.x + pEnd.outer.x) * 0.5;
        const endMidZ = (pEnd.inner.z + pEnd.outer.z) * 0.5;
        const prevMidX = (pPrev.inner.x + pPrev.outer.x) * 0.5;
        const prevMidZ = (pPrev.inner.z + pPrev.outer.z) * 0.5;
        const fdx = endMidX - prevMidX;
        const fdz = endMidZ - prevMidZ;
        const fLen = Math.hypot(fdx, fdz) || 1;
        const trigX = endMidX + (fdx / fLen) * 2.8;
        const trigZ = endMidZ + (fdz / fLen) * 2.8;
        if (Math.hypot(pos.x - trigX, pos.z - trigZ) < 2.4) {
          triggerRoundResolution(true, endIdx === 0 ? 'left' : 'right');
          return;
        }
      }

      // Turn-back trigger: only fires once player walks all the way inside the elevator cab!
      if (state.hasEnteredWing && Math.abs(pos.x) < 0.72 && pos.z > -6.35) {
        triggerRoundResolution(false, state.lastVisitedSide);
      }
    },
  };
}
