import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { PILLAR_PAIRS } from '../geo/layout.js';
import { createNightAmbience } from './nightAudio.js';

/**
 * 9-Inning Exit-8 Style Loop & Anomaly Controller for Xinzhuang Stadium 2F.
 * Supports:
 * - Mode A ('single'): Fixed Right wing (B1 -> B11)
 * - Mode C ('random_elevator'): Random Left (A1 -> A11) or Right (B1 -> B11) from home-plate elevator
 */
export function createGameLoop({ scene, player, materials, groups, ui }) {
  const nightAmbience = createNightAmbience();
  const state = {
    phase: 'intro_walk', // 'intro_walk' | 'intro_panel' | 'intro_ding' | 'playing'
    introStep: 0,
    mode: 'single', // 'single' (A: 單側模式) | 'both' (B: 雙側模式)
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
  let randomizeCorridorLights = null;
  if (groups.booths) {
    groups.booths.traverse((obj) => {
      if (obj.userData?.elevatorDoors) elevatorDoors = obj.userData.elevatorDoors;
      if (obj.userData?.inningMarquee) inningMarquee = obj.userData.inningMarquee;
    });
  }
  scene.traverse((obj) => {
    if (obj.userData?.randomizeCorridorLights) {
      randomizeCorridorLights = obj.userData.randomizeCorridorLights;
    }
  });

  // Cache original emissive/color values we may mutate during anomalies
  const origLightColor = materials.lightStripMat.color.clone();
  const bluePowerTex = new THREE.TextureLoader().load('/assets/blue-power.jpg');
  bluePowerTex.colorSpace = THREE.SRGBColorSpace;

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

  // Preload CC-BY animated baseball player (JohnyxTR) for the dancing coach's-box anomaly
  let coachDancerGroup = null;
  let coachMixer = null;
  let coachDancerPending = false;
  let coachTargetX = 31.17;
  new GLTFLoader().load(
    '/assets/animated_baseball_player_ccby_JohnyxTR.glb',
    (gltf) => {
      const root = gltf.scene;
      root.updateMatrixWorld(true);
      const box = new THREE.Box3();
      root.traverse((obj) => {
        if (obj.isMesh) {
          obj.frustumCulled = false;
          const matName = Array.isArray(obj.material) ? '' : (obj.material?.name || '');
          if (/Accesorios/i.test(obj.name) || /Accesorios/i.test(matName) || obj.name === 'Object_9') {
            obj.visible = false;
          } else {
            box.expandByObject(obj);
          }
        }
      });
      if (box.isEmpty()) box.setFromObject(root);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const scale = size.y > 0.001 ? 2.05 / size.y : 1;

      const wrapper = new THREE.Group();
      root.scale.multiplyScalar(scale);
      root.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
      wrapper.add(root);
      wrapper.visible = false;
      scene.add(wrapper);
      coachDancerGroup = wrapper;

      if (gltf.animations && gltf.animations.length > 0) {
        coachMixer = new THREE.AnimationMixer(root);
        const action = coachMixer.clipAction(gltf.animations[0]);
        action.play();
      }
    },
    undefined,
    () => {}
  );

  function clearAnomalies() {
    blackoutPending = false;
    coachDancerPending = false;
    if (coachDancerGroup) coachDancerGroup.visible = false;
    elevBeacon.intensity = 0;
    anomalyPointLight.intensity = 0;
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
      m.emissiveMap = null;
      m.emissive.setHex(0x000000);
      m.color.setHex(0x0d121a);
      m.needsUpdate = true;
    }
  }

  function spawnAnomaly(wing) {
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
    ];
    const pick = anomalyPool[Math.floor(Math.random() * anomalyPool.length)];
    state.anomalyId = pick;

    state.anomalyScope = pick === 'dancing_coach' ? wing : 'center';

    if (pick === 'red_lights') {
      materials.lightStripMat.color.setHex(0xff1e2d);
      anomalyPointLight.color.setHex(0xff1e2d);
      anomalyPointLight.intensity = 10;
      anomalyPointLight.distance = 26;
      anomalyPointLight.position.set(midPos.x, 3.6, midPos.z);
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
    } else if (pick === 'blue_power_scoreboard') {
      if (groups.infield?.userData.sbScreenMat) {
        const m = groups.infield.userData.sbScreenMat;
        m.map = bluePowerTex;
        m.emissiveMap = bluePowerTex;
        m.emissive.setHex(0xffffff);
        m.emissiveIntensity = 0.85;
        m.color.setHex(0xffffff);
        m.needsUpdate = true;
      }
    } else if (pick === 'blackout_elevator') {
      // Cache all non-elevator lights & emissive materials once, then plunge stadium into darkness
      scene.traverse((obj) => {
        if (obj === elevBeacon || obj === anomalyPointLight) return;
        let p = obj.parent;
        while (p) {
          if (p === anomalyGroup) return;
          p = p.parent;
        }
        obj.getWorldPosition(tmpLightPos);
        const distToElev = Math.hypot(tmpLightPos.x, tmpLightPos.z - -7.4);
        if (distToElev < 3.6) return; // Keep elevator cab light & marquee bright!

        if (obj.isLight) {
          if (!savedLights.has(obj)) {
            savedLights.set(obj, obj.intensity);
          }
        } else if (obj.isMesh && obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if (m && typeof m.emissiveIntensity === 'number' && m.emissiveIntensity > 0 && !savedEmissives.has(m)) {
              savedEmissives.set(m, m.emissiveIntensity);
            }
          }
        }
      });

      blackoutPending = true;
    }
  }

  function updateHud() {
    if (ui.inningBadge) {
      ui.inningBadge.textContent = `第 ${state.inning} 局 / 9 局`;
    }
    if (ui.modeBadge) {
      ui.modeBadge.textContent =
        state.mode === 'single' ? 'A：單側模式' : 'B：雙側模式';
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

  function setupRound(resetInning = false, keepView = false) {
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

    // Inning 1 is always normal so the player sees the baseline; Innings 2..9 have ~60% anomaly chance
    state.hasAnomaly = state.inning > 1 && Math.random() < 0.6;
    if (state.hasAnomaly) {
      if (state.mode === 'single') {
        // In Mode A, spawn center anomaly immediately or wait until player picks Left/Right to spawn on that wing
        if (Math.random() < 0.35) {
          const centerPool = ['red_lights', 'flipped_signs', 'blue_power_scoreboard'];
          const pick = centerPool[Math.floor(Math.random() * centerPool.length)];
          state.anomalyId = pick;
          state.anomalyScope = 'center';
          if (pick === 'red_lights') {
            materials.lightStripMat.color.setHex(0xff1e2d);
          } else if (pick === 'flipped_signs' && groups.pillars) {
            groups.pillars.traverse((obj) => {
              if (obj.userData.isSectionSign) obj.rotation.z = Math.PI;
            });
          } else if (pick === 'blue_power_scoreboard' && groups.infield?.userData.sbScreenMat) {
            const m = groups.infield.userData.sbScreenMat;
            m.map = bluePowerTex;
            m.emissiveMap = bluePowerTex;
            m.emissive.setHex(0xffffff);
            m.emissiveIntensity = 0.85;
            m.color.setHex(0xffffff);
            m.needsUpdate = true;
          }
        } else {
          state.pendingWingAnomaly = true;
        }
      } else {
        const spawnWing = Math.random() < 0.5 ? 'right' : 'left';
        spawnAnomaly(spawnWing);
      }
    } else {
      state.anomalyId = null;
      state.anomalyScope = 'center';
    }

    // Spawn inside the elevator cab facing out toward the lobby & concourse; doors slide open!
    if (elevatorDoors) {
      elevatorDoors.openAmount = 0;
      elevatorDoors.left.position.x = elevatorDoors.midX - 0.355;
      elevatorDoors.right.position.x = elevatorDoors.midX + 0.355;
    }
    if (!keepView) {
      // Match post-mode-selection spawn inside the elevator cab looking up at the LED marquee
      player.teleport(0.0, -6.05, 0.0, 0.74);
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
        state.inning += 1;
        if (state.inning > 9) {
          state.finished = true;
          if (document.pointerLockElement) document.exitPointerLock();
          if (ui.victoryEl) {
            const sec = Math.round((performance.now() - state.startTime) / 1000);
            ui.victoryStatsEl.textContent = `通關時間：${sec} 秒 · 失誤次數：${state.mistakes} 次`;
            ui.victoryEl.classList.remove('hidden');
          }
        } else {
          setupRound(false);
          playElevatorDing();
        }
      } else {
        state.mistakes += 1;
        state.inning = 1;
        setupRound(false);
        playElevatorDing();
      }

      setTimeout(() => {
        if (ui.fadeEl) ui.fadeEl.classList.remove('active', 'fail');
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

  function finishIntroWithMode(chosenMode) {
    state.mode = chosenMode === 'both' || chosenMode === 'random_elevator' ? 'both' : 'single';
    if (ui.elevatorPanel) ui.elevatorPanel.classList.add('hidden');
    if (ui.skipIntroBtn) ui.skipIntroBtn.classList.add('hidden');

    state.phase = 'intro_ding';
    state.dingTimer = 2.6;
    state.inning = 1;
    state.mistakes = 0;
    state.startTime = performance.now();
    if (randomizeCorridorLights) randomizeCorridorLights();
    updateHud();
    player.teleport(0.0, -6.05, 0.0, 0.74);
    playElevatorDing();
    nightAmbience.start();
    setSubtitle('');
  }

  // Start with the opening narrative sequence
  startIntro();

  return {
    setMode(newMode) {
      state.mode = newMode === 'both' || newMode === 'random_elevator' ? 'both' : 'single';
      if (randomizeCorridorLights) randomizeCorridorLights();
      if (ui.victoryEl) ui.victoryEl.classList.add('hidden');
      if (ui.elevatorPanel) ui.elevatorPanel.classList.add('hidden');
      if (ui.skipIntroBtn) ui.skipIntroBtn.classList.add('hidden');
      player.setFrozen(false);
      state.phase = 'playing';
      setSubtitle('');
      setupRound(true);
      showToast(state.mode === 'single' ? '已切換：A 單側模式' : '已切換：B 雙側模式');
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
    update(dt, nowSec) {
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

      // Scroll LED Inning Marquee above the elevator ("第 X 局 / 9 局")
      if (inningMarquee) {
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
        ctx.font = 'bold 42px "Noto Sans TC", monospace';
        ctx.fillStyle = '#fb923c';
        ctx.textAlign = 'left';
        const textW = ctx.measureText(msg).width;
        const offset = (nowSec * 90) % textW;
        ctx.fillText(msg, -offset, 62);
        ctx.fillText(msg, textW - offset, 62);
        inningMarquee.tex.needsUpdate = true;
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

      // Reveal the dancing baseball player in the 1B/3B coach's box after passing the pillar (~18m)
      if (coachDancerPending && Math.hypot(pos.x, pos.z - -12.0) > 18) {
        coachDancerPending = false;
        if (coachDancerGroup) {
          coachDancerGroup.position.set(coachTargetX, -6.4, -84.97);
          coachDancerGroup.lookAt(pos.x, -6.4, pos.z);
          coachDancerGroup.visible = true;
          anomalyPointLight.color.setHex(0xfde68a);
          anomalyPointLight.intensity = 28;
          anomalyPointLight.distance = 22;
          anomalyPointLight.position.set(coachTargetX, -2.5, -84.97);
        }
      }
      if (coachMixer && coachDancerGroup && coachDancerGroup.visible) {
        coachMixer.update(dt);
      }

      // Track which wing the player is exploring
      if (pos.x < -4.0) state.lastVisitedSide = 'left';
      else if (pos.x > 4.0) state.lastVisitedSide = 'right';

      // In Mode A (single), committing to Left or Right closes the opposite side's barrier & blocks passage
      if (state.mode === 'single') {
        if (!state.committedSide && (pos.x < -4.5 || pos.x > 4.5)) {
          state.committedSide = pos.x < 0 ? 'left' : 'right';
          positionBarrier(state.committedSide === 'right' ? 'left' : 'right');
          barrierGroup.visible = true;
          if (state.pendingWingAnomaly) {
            state.pendingWingAnomaly = false;
            spawnAnomaly(state.committedSide);
            updateHud();
          }
        }
        if (state.committedSide) {
          const pBar = state.committedSide === 'left' ? PILLAR_PAIRS[16] : PILLAR_PAIRS[13];
          const btx = pBar.outer.x - pBar.inner.x;
          const btz = pBar.outer.z - pBar.inner.z;
          const bLen = Math.hypot(btx, btz) || 1;
          let bnx = -btz / bLen;
          let bnz = btx / bLen;
          // Ensure normal points toward home plate (0, -16.2)
          if (bnx * (0 - pBar.inner.x) + bnz * (-16.2 - pBar.inner.z) < 0) {
            bnx = -bnx;
            bnz = -bnz;
          }
          const d = (pos.x - pBar.inner.x) * bnx + (pos.z - pBar.inner.z) * bnz;
          if (d < 0.55) {
            pos.x += bnx * (0.55 - d);
            pos.z += bnz * (0.55 - d);
          }
        }
      }

      // Only arm the elevator turn-back trigger after the player has walked out into the main concourse (z < -14.5)
      if (!state.hasEnteredWing && pos.z < -14.5) {
        state.hasEnteredWing = true;
      }

      // Forward exit trigger at EITHER outfield end (P29 on Right or P0 on Left) -> returns to elevator for next inning
      for (const endIdx of [0, 29]) {
        const pEnd = PILLAR_PAIRS[endIdx];
        const endMidX = (pEnd.inner.x + pEnd.outer.x) * 0.5;
        const endMidZ = (pEnd.inner.z + pEnd.outer.z) * 0.5;
        if (Math.hypot(pos.x - endMidX, pos.z - endMidZ) < 4.2) {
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
