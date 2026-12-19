import * as THREE from 'three';
import { PILLAR_PAIRS } from '../geo/layout.js';

/**
 * 9-Inning Exit-8 Style Loop & Anomaly Controller for Xinzhuang Stadium 2F.
 * Supports:
 * - Mode A ('single'): Fixed Right wing (B1 -> B11)
 * - Mode C ('random_elevator'): Random Left (A1 -> A11) or Right (B1 -> B11) from home-plate elevator
 */
export function createGameLoop({ scene, player, materials, groups, ui }) {
  const state = {
    mode: 'single', // 'single' (Mode A) | 'random_elevator' (Mode C)
    activeWing: 'right', // 'right' | 'left'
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
  };

  const anomalyGroup = new THREE.Group();
  scene.add(anomalyGroup);

  // Wing-closure barrier shutter (blocks the inactive side at bay 13 or bay 15)
  const barrierGroup = new THREE.Group();
  scene.add(barrierGroup);

  const barrierMesh = buildWingBarrier();
  barrierGroup.add(barrierMesh);

  // Find animated elevator doors & LED inning marquee in boothsGroup
  let elevatorDoors = null;
  let inningMarquee = null;
  if (groups.booths) {
    groups.booths.traverse((obj) => {
      if (obj.userData?.elevatorDoors) elevatorDoors = obj.userData.elevatorDoors;
      if (obj.userData?.inningMarquee) inningMarquee = obj.userData.inningMarquee;
    });
  }

  // Cache original emissive/color values we may mutate during anomalies
  const origLightColor = materials.lightStripMat.color.clone();
  const bluePowerTex = new THREE.TextureLoader().load('/assets/blue-power.jpg');
  bluePowerTex.colorSpace = THREE.SRGBColorSpace;

  function buildWingBarrier() {
    const g = new THREE.Group();
    const shMat = new THREE.MeshStandardMaterial({
      color: 0x1b222e,
      roughness: 0.6,
      metalness: 0.4,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
    });
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 4.4), shMat);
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
    ctx.fillText('請往另一側前進', 256, 102);

    const tex = new THREE.CanvasTexture(signCanvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const plaque = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 0.8),
      new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })
    );
    plaque.position.set(0, 1.85, 0.05);
    g.add(plaque);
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

  function clearAnomalies() {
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
      groups.infield.userData.sbScreenMat.map = groups.infield.userData.origSbMap;
      groups.infield.userData.sbScreenMat.needsUpdate = true;
    }
  }

  function spawnAnomaly(wing) {
    const isRight = wing === 'right';
    const midBay = isRight ? 20 : 9;
    const farBay = isRight ? 26 : 3;
    const pMid = PILLAR_PAIRS[midBay];
    const pFar = PILLAR_PAIRS[farBay];
    const midPos = {
      x: (pMid.inner.x + pMid.outer.x) * 0.5,
      z: (pMid.inner.z + pMid.outer.z) * 0.5,
    };
    const farPos = {
      x: (pFar.inner.x + pFar.outer.x) * 0.5,
      z: (pFar.inner.z + pFar.outer.z) * 0.5,
    };

    const anomalyPool = [
      'red_lights',
      'giant_baseball',
      'shadow_figure',
      'floating_chairs',
      'blood_puddle',
      'glowing_eyes',
      'flipped_signs',
      'blinding_tower',
      'blue_power_scoreboard',
    ];
    const pick = anomalyPool[Math.floor(Math.random() * anomalyPool.length)];
    state.anomalyId = pick;

    // Global / center-field anomalies count for BOTH sides; wing-specific anomalies only count on their own side
    const isCenterAnomaly =
      pick === 'red_lights' || pick === 'flipped_signs' || pick === 'blue_power_scoreboard';
    state.anomalyScope = isCenterAnomaly ? 'center' : wing;

    if (pick === 'red_lights') {
      materials.lightStripMat.color.setHex(0xff1e2d);
      const redGlow = new THREE.PointLight(0xff1e2d, 10, 26);
      redGlow.position.set(midPos.x, 3.6, midPos.z);
      anomalyGroup.add(redGlow);
    } else if (pick === 'giant_baseball') {
      const ball = new THREE.Mesh(
        new THREE.SphereGeometry(1.55, 24, 24),
        new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.55 })
      );
      ball.position.set(midPos.x, 2.0, midPos.z);
      ball.userData.floatBase = 2.0;
      anomalyGroup.add(ball);
      const ballLight = new THREE.PointLight(0xffffff, 4, 12);
      ballLight.position.set(midPos.x, 3.6, midPos.z);
      anomalyGroup.add(ballLight);
    } else if (pick === 'shadow_figure') {
      const fig = new THREE.Group();
      const mat = new THREE.MeshBasicMaterial({ color: 0x050608 });
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 1.55, 12), mat);
      body.position.y = 0.85;
      fig.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 12), mat);
      head.position.y = 1.82;
      fig.add(head);
      // Glowing white eyes
      const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      for (const ex of [-0.07, 0.07]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), eyeMat);
        eye.position.set(ex, 1.84, 0.18);
        fig.add(eye);
      }
      fig.position.set(farPos.x, 0, farPos.z);
      fig.lookAt(0, 1.65, -16.2);
      fig.userData.isShadowFigure = true;
      anomalyGroup.add(fig);
    } else if (pick === 'floating_chairs') {
      const chairMat = new THREE.MeshStandardMaterial({ color: 0x1d7a46, roughness: 0.45 });
      for (let k = 0; k < 5; k++) {
        const p = PILLAR_PAIRS[isRight ? 18 + k * 2 : 11 - k * 2];
        const cx = (p.inner.x + p.outer.x) * 0.5;
        const cz = (p.inner.z + p.outer.z) * 0.5;
        const chair = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.48, 0.44), chairMat);
        chair.position.set(cx, 2.25 + (k % 2) * 0.35, cz);
        chair.rotation.set(0.3, k * 1.1, 0.2);
        chair.userData.floatBase = chair.position.y;
        anomalyGroup.add(chair);
      }
    } else if (pick === 'blood_puddle') {
      const puddle = new THREE.Mesh(
        new THREE.CircleGeometry(2.3, 24),
        new THREE.MeshStandardMaterial({
          color: 0x6b0505,
          roughness: 0.12,
          metalness: 0.2,
          transparent: true,
          opacity: 0.9,
        })
      );
      puddle.rotation.x = -Math.PI / 2;
      puddle.position.set(midPos.x, 0.015, midPos.z);
      anomalyGroup.add(puddle);
    } else if (pick === 'glowing_eyes') {
      const pStair = PILLAR_PAIRS[isRight ? 21 : 7];
      const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff3b3b });
      for (let k = 0; k < 6; k++) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), eyeMat);
        eye.position.set(
          pStair.outer.x + (k - 2.5) * 0.35,
          1.35 + (k % 2) * 0.18,
          pStair.outer.z
        );
        anomalyGroup.add(eye);
      }
    } else if (pick === 'flipped_signs') {
      if (groups.pillars) {
        groups.pillars.traverse((obj) => {
          if (obj.userData.isSectionSign) {
            obj.rotation.z = Math.PI;
          }
        });
      }
    } else if (pick === 'blinding_tower') {
      const pEnd = PILLAR_PAIRS[isRight ? 29 : 0];
      const flare = new THREE.PointLight(0xe0f2fe, 45, 55);
      flare.position.set(pEnd.outer.x, 12, pEnd.outer.z);
      anomalyGroup.add(flare);
    } else if (pick === 'blue_power_scoreboard') {
      if (groups.infield?.userData.sbScreenMat) {
        groups.infield.userData.sbScreenMat.map = bluePowerTex;
        groups.infield.userData.sbScreenMat.needsUpdate = true;
      }
    }
  }

  function updateHud() {
    if (ui.inningBadge) {
      ui.inningBadge.textContent = `第 ${state.inning} 局 / 9 局`;
    }
    if (ui.modeBadge) {
      ui.modeBadge.textContent =
        state.mode === 'single'
          ? '模式 A：單側精華 (B1→B11)'
          : `模式 C：電梯雙向 (${state.activeWing === 'right' ? '一壘側 B 區' : '三壘側 A 區'})`;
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

  function setupRound(resetInning = false) {
    if (resetInning) {
      state.inning = 1;
      state.finished = false;
      state.mistakes = 0;
      state.startTime = performance.now();
    }

    clearAnomalies();
    state.hasEnteredWing = false;

    // Pick active wing based on mode
    if (state.mode === 'single') {
      state.activeWing = 'right';
    } else {
      state.activeWing = Math.random() < 0.5 ? 'right' : 'left';
    }

    // Keep both Left & Right sides open so player can walk freely on either wing
    barrierGroup.visible = false;

    // Inning 1 is always normal so the player sees the baseline; Innings 2..9 have ~60% anomaly chance
    state.hasAnomaly = state.inning > 1 && Math.random() < 0.6;
    if (state.hasAnomaly) {
      // In single/both-open mode, spawn wing anomalies on either left or right randomly, or center
      const spawnWing = Math.random() < 0.5 ? 'right' : 'left';
      spawnAnomaly(spawnWing);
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
    player.teleport(0.0, -6.7, 0.0, -0.04);
    updateHud();
  }

  function triggerRoundResolution(choseForward, exitSide = state.lastVisitedSide) {
    if (state.transitioning || state.finished) return;
    state.transitioning = true;

    // Judge only the side the player actually walked down (center anomalies apply to both sides)
    const anomalyAppliesToSide =
      state.hasAnomaly &&
      (state.anomalyScope === 'center' || state.anomalyScope === exitSide);

    const correct = choseForward ? !anomalyAppliesToSide : anomalyAppliesToSide;
    const fadeDelay = choseForward ? 360 : 580; // Brief extra moment when entering elevator so doors begin closing
    if (ui.fadeEl) {
      setTimeout(() => {
        ui.fadeEl.classList.toggle('fail', !correct);
        ui.fadeEl.classList.add('active');
      }, choseForward ? 0 : 220);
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
          showToast(
            choseForward ? `進入第 ${state.inning} 局（無異變）` : `成功發現異變折返！進入第 ${state.inning} 局`
          );
          setupRound(false);
        }
      } else {
        state.mistakes += 1;
        state.inning = 1;
        showToast(
          choseForward ? '場內其實有異變！退回第 1 局' : '其實沒有異變！退回第 1 局',
          true
        );
        setupRound(false);
      }

      setTimeout(() => {
        if (ui.fadeEl) ui.fadeEl.classList.remove('active', 'fail');
        state.transitioning = false;
      }, 280);
    }, fadeDelay);
  }

  // Initialize first round
  setupRound(true);

  return {
    setMode(newMode) {
      state.mode = newMode === 'random_elevator' ? 'random_elevator' : 'single';
      if (ui.victoryEl) ui.victoryEl.classList.add('hidden');
      setupRound(true);
      showToast(state.mode === 'single' ? '已切換：方案 A 單側模式' : '已切換：方案 C 電梯雙向模式');
    },
    restart() {
      if (ui.victoryEl) ui.victoryEl.classList.add('hidden');
      setupRound(true);
    },
    update(dt, nowSec) {
      const pos = player.getPosition();

      // Smoothly animate elevator doors (open when near/inside at start, close during turn-back transition)
      if (elevatorDoors) {
        const distElev = Math.hypot(pos.x, pos.z - -7.4);
        const wantOpen = state.transitioning ? 0 : (distElev < 4.6 ? 1 : 0);
        const speed = state.transitioning ? 3.2 : 2.2;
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

      if (state.transitioning || state.finished) return;

      // Animate floating anomalies
      for (const child of anomalyGroup.children) {
        if (child.userData.floatBase !== undefined) {
          child.position.y = child.userData.floatBase + Math.sin(nowSec * 2.2) * 0.14;
          child.rotation.y += dt * 0.45;
        }
        if (child.userData.isShadowFigure) {
          const p = player.getPosition();
          if (Math.hypot(p.x - child.position.x, p.z - child.position.z) < 7.5) {
            child.visible = false;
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

      // Turn-back trigger: only fires if player has walked out into the concourse and then walked back into the elevator!
      if (state.hasEnteredWing && Math.abs(pos.x) < 1.4 && pos.z > -8.1) {
        triggerRoundResolution(false, state.lastVisitedSide);
      }
    },
  };
}
