/**
 * Spatialized Web Audio nighttime soundscape for Xinzhuang Baseball Stadium:
 * - Looping night park insect ambience (stronger near 1B / Scenic Lake park side)
 * - Occasional scooter & car pass-bys along Hexing St. (和興街, outside 3B / A-wing, no traffic lights)
 * - Automatic elevator muffling when inside/near the home-plate elevator
 */
export function createNightAmbience() {
  const ASSETS = {
    ambience: './assets/freesound_community-night-ambience-59071.mp3',
    scooter: './assets/freesound_community-scooter-drive-by-96779.mp3',
    car: './assets/soundque-car-passing-sound-soundque-field-recording-442774.mp3',
    elevatorDing: './assets/freesound_community-elevator-ding-at-arenco-tower-dubai-38520.mp3',
    elevatorDoor: './assets/freesoundfx-elevator-door-opening-2-sounds-included-462112.mp3',
    elevatorMove: './assets/freesound_community-elevatorlowersnd-77873.mp3',
    floodlightOff: './assets/freesound_community-light-switch-turn-on-47753.mp3',
  };

  // Virtual Hexing St. (和興街) road line outside 3B / Left wing (A1-A11)
  const ROAD_START = { x: -24, y: 0, z: 24 };
  const ROAD_END = { x: -102, y: 0, z: -118 };

  let ctx = null;
  let masterGain = null;
  let ambienceGain = null;
  let ambienceFilter = null;
  let indoorHumGain = null;
  let indoorHumOsc = null;
  let trafficBusGain = null;
  let trafficFilter = null;

  let started = false;
  let loading = false;
  let ambienceMuted = false;
  let globalMuted = false;
  const buffers = {
    ambience: null,
    scooter: null,
    car: null,
    elevatorDing: null,
    elevatorDoor: null,
    elevatorMove: null,
    floodlightOff: null,
  };
  let doorSegments = null;

  let ambienceSource = null;
  let nextVehicleTimer = null;
  let lastDistToElev = 0;
  const activeVehicles = new Set();

  function ensureContext() {
    if (ctx) {
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return ctx;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    ctx = new AudioCtx();

    masterGain = ctx.createGain();
    masterGain.gain.value = globalMuted ? 0.0001 : 1.0;
    masterGain.connect(ctx.destination);

    // Subtle 58Hz indoor concourse HVAC / ballast hum (kept very low at ~0.022)
    const humFilter = ctx.createBiquadFilter();
    humFilter.type = 'lowpass';
    humFilter.frequency.value = 140;
    indoorHumGain = ctx.createGain();
    indoorHumGain.gain.value = 0.0001;
    humFilter.connect(indoorHumGain);
    indoorHumGain.connect(masterGain);

    indoorHumOsc = ctx.createOscillator();
    indoorHumOsc.type = 'triangle';
    indoorHumOsc.frequency.value = 58;
    indoorHumOsc.connect(humFilter);
    indoorHumOsc.start(0);

    // Night park ambience bus
    ambienceFilter = ctx.createBiquadFilter();
    ambienceFilter.type = 'lowpass';
    ambienceFilter.frequency.value = 6500;

    ambienceGain = ctx.createGain();
    ambienceGain.gain.value = 0.0001;
    ambienceFilter.connect(ambienceGain);
    ambienceGain.connect(masterGain);

    // Hexing St. traffic bus (distance-muffled by stadium concrete)
    trafficFilter = ctx.createBiquadFilter();
    trafficFilter.type = 'lowpass';
    trafficFilter.frequency.value = 3200;

    trafficBusGain = ctx.createGain();
    trafficBusGain.gain.value = 0.55;
    trafficFilter.connect(trafficBusGain);
    trafficBusGain.connect(masterGain);

    return ctx;
  }

  async function loadAllBuffers(audioCtx) {
    if (loading) return;
    loading = true;
    const entries = Object.entries(ASSETS);
    await Promise.all(
      entries.map(async ([key, url]) => {
        try {
          const res = await fetch(url);
          if (!res.ok) return;
          const arr = await res.arrayBuffer();
          buffers[key] = await audioCtx.decodeAudioData(arr);
        } catch {
          // Ignore individual audio load errors
        }
      })
    );
    if (started && buffers.ambience && !ambienceSource) {
      startAmbienceLoop();
    }
    if (buffers.elevatorDoor && !doorSegments) {
      doorSegments = splitTwoSegments(buffers.elevatorDoor);
    }
  }

  /**
   * Automatically splits a 2-sound AudioBuffer by finding the quietest gap in the middle
   * and trimming leading/trailing silence from both halves.
   */
  function splitTwoSegments(buffer) {
    const data = buffer.getChannelData(0);
    const sr = buffer.sampleRate;
    const winSamples = Math.max(1, Math.floor(sr * 0.02)); // 20ms RMS window
    const numWins = Math.floor(data.length / winSamples);
    if (numWins < 10) {
      const half = buffer.duration * 0.48;
      return [
        { offset: 0, duration: half },
        { offset: buffer.duration * 0.52, duration: half },
      ];
    }

    const rms = new Float32Array(numWins);
    let maxRms = 0;
    for (let w = 0; w < numWins; w++) {
      let sum = 0;
      const base = w * winSamples;
      for (let j = 0; j < winSamples; j++) {
        const s = data[base + j];
        sum += s * s;
      }
      const val = Math.sqrt(sum / winSamples);
      rms[w] = val;
      if (val > maxRms) maxRms = val;
    }

    const winSec = winSamples / sr;
    const startW = Math.floor(numWins * 0.2);
    const endW = Math.floor(numWins * 0.8);
    let minWin = Math.floor(numWins * 0.5);
    let minEnergy = Infinity;
    // Smooth 5-window average to locate the true silent gap between the two sounds
    for (let w = startW; w < endW - 5; w++) {
      const avg = (rms[w] + rms[w + 1] + rms[w + 2] + rms[w + 3] + rms[w + 4]) / 5;
      if (avg < minEnergy) {
        minEnergy = avg;
        minWin = w + 2;
      }
    }

    const thresh = Math.max(0.002, maxRms * 0.035);
    const trimBounds = (wFrom, wTo) => {
      let first = wFrom;
      let last = wTo;
      while (first < wTo && rms[first] < thresh) first++;
      while (last > first && rms[last - 1] < thresh) last--;
      const offset = Math.max(0, (first - 1) * winSec);
      const end = Math.min(buffer.duration, (last + 2) * winSec);
      return {
        offset,
        duration: Math.max(0.25, end - offset),
      };
    };

    return [trimBounds(0, minWin), trimBounds(minWin, numWins)];
  }

  function playElevatorDing(fallbackFn) {
    const audioCtx = ensureContext();
    if (!audioCtx || !buffers.elevatorDing) {
      if (fallbackFn) fallbackFn();
      return;
    }
    const src = audioCtx.createBufferSource();
    src.buffer = buffers.elevatorDing;
    const gain = audioCtx.createGain();
    gain.gain.value = 0.52;
    src.connect(gain);
    gain.connect(masterGain);
    src.start(0);
  }

  function playElevatorDoor(isOpening) {
    const audioCtx = ensureContext();
    if (!audioCtx || !buffers.elevatorDoor) return;
    if (!doorSegments) doorSegments = splitTwoSegments(buffers.elevatorDoor);
    const seg = doorSegments[isOpening ? 0 : 1] || doorSegments[0];
    const src = audioCtx.createBufferSource();
    src.buffer = buffers.elevatorDoor;
    src.playbackRate.value = isOpening ? 0.95 : 0.86;
    const gain = audioCtx.createGain();
    const now = audioCtx.currentTime;
    const dur = Math.min(1.8, seg.duration / src.playbackRate.value);
    const distScale = lastDistToElev <= 2.5 ? 1 : 1 / (1 + (lastDistToElev - 2.5) * 0.16);
    const peakGain = 0.26 * distScale;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + 0.04);
    gain.gain.setValueAtTime(peakGain, now + Math.max(0.05, dur - 0.1));
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    // Distance muffling + 3D directional panning toward the elevator doorway (0, 1.5, -7.4)
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = Math.max(1200, 12000 * distScale);

    const panner = audioCtx.createPanner();
    panner.panningModel = 'HRTF';
    panner.distanceModel = 'inverse';
    panner.refDistance = 1;
    panner.rolloffFactor = 0; // Volume handled explicitly by distScale
    if (panner.positionX) {
      panner.positionX.value = 0;
      panner.positionY.value = 1.5;
      panner.positionZ.value = -7.4;
    }

    src.connect(filter);
    filter.connect(gain);
    gain.connect(panner);
    panner.connect(masterGain);
    src.start(now, seg.offset, seg.duration);
  }

  function playElevatorMove() {
    const audioCtx = ensureContext();
    if (!audioCtx || !buffers.elevatorMove) return;
    const src = audioCtx.createBufferSource();
    src.buffer = buffers.elevatorMove;
    const gain = audioCtx.createGain();
    const now = audioCtx.currentTime;
    const offset = Math.min(2.0, Math.max(0, buffers.elevatorMove.duration - 0.5));
    const dur = Math.min(1.8, buffers.elevatorMove.duration - offset);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.32, now + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(gain);
    gain.connect(masterGain);
    src.start(now, offset, dur);
  }

  function playFloodlightOff() {
    const audioCtx = ensureContext();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;

    // 1. Heavy breaker switch clunk (pitched down slightly for stadium floodlight feel)
    if (buffers.floodlightOff) {
      const src = audioCtx.createBufferSource();
      src.buffer = buffers.floodlightOff;
      src.playbackRate.value = 0.78;
      const gain = audioCtx.createGain();
      gain.gain.value = 0.75;
      src.connect(gain);
      gain.connect(masterGain);
      src.start(now);
    }

    // 2. Subtle deep transformer power-down hum (95Hz -> 34Hz)
    const osc = audioCtx.createOscillator();
    const humGain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(95, now + 0.02);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.7);
    humGain.gain.setValueAtTime(0.001, now);
    humGain.gain.linearRampToValueAtTime(0.16, now + 0.05);
    humGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.72);
    osc.connect(humGain);
    humGain.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.75);
  }

  function startAmbienceLoop() {
    if (!ctx || !buffers.ambience || ambienceSource) return;
    const src = ctx.createBufferSource();
    src.buffer = buffers.ambience;
    src.loop = true;
    src.connect(ambienceFilter);
    src.start(0);
    ambienceSource = src;

    ambienceGain.gain.cancelScheduledValues(ctx.currentTime);
    ambienceGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    ambienceGain.gain.linearRampToValueAtTime(0.28, ctx.currentTime + 1.8);
  }

  function triggerVehiclePass() {
    if (!ctx || ctx.state !== 'running' || !started) return;

    const pool = [];
    if (buffers.scooter) pool.push({ buf: buffers.scooter, type: 'scooter' });
    if (buffers.car) pool.push({ buf: buffers.car, type: 'car' });
    if (pool.length === 0) return;

    // Slightly favor scooters (~60%) since Hexing St. in Xinzhuang has lots of night scooters
    const pick =
      pool.length === 2
        ? Math.random() < 0.6
          ? pool[0]
          : pool[1]
        : pool[0];

    const src = ctx.createBufferSource();
    src.buffer = pick.buf;
    src.playbackRate.value = 0.94 + Math.random() * 0.12;

    const panner = ctx.createPanner();
    panner.panningModel = 'HRTF';
    panner.distanceModel = 'inverse';
    panner.refDistance = 16;
    panner.maxDistance = 180;
    panner.rolloffFactor = 1.15;

    const clipGain = ctx.createGain();
    const peak = pick.type === 'scooter' ? 0.4 : 0.24;
    const dur = pick.buf.duration / src.playbackRate.value;
    const now = ctx.currentTime;

    clipGain.gain.setValueAtTime(0.0001, now);
    clipGain.gain.linearRampToValueAtTime(peak, now + Math.min(1.1, dur * 0.25));
    clipGain.gain.setValueAtTime(peak, now + Math.max(0.2, dur * 0.72));
    clipGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    // Randomize direction: South->North (toward Fuxing Rd.) or North->South (toward Park Rd.)
    const forwardDir = Math.random() < 0.5;
    const startPt = forwardDir ? ROAD_START : ROAD_END;
    const endPt = forwardDir ? ROAD_END : ROAD_START;

    panner.positionX.setValueAtTime(startPt.x, now);
    panner.positionY.setValueAtTime(startPt.y, now);
    panner.positionZ.setValueAtTime(startPt.z, now);
    panner.positionX.linearRampToValueAtTime(endPt.x, now + dur);
    panner.positionY.linearRampToValueAtTime(endPt.y, now + dur);
    panner.positionZ.linearRampToValueAtTime(endPt.z, now + dur);

    src.connect(panner);
    panner.connect(clipGain);
    clipGain.connect(trafficFilter);

    const entry = { src };
    activeVehicles.add(entry);
    src.onended = () => {
      activeVehicles.delete(entry);
    };
    src.start(now);
  }

  function scheduleNextVehicle(delayMs) {
    if (nextVehicleTimer !== null) clearTimeout(nextVehicleTimer);
    nextVehicleTimer = window.setTimeout(() => {
      triggerVehiclePass();
      // Next car/scooter in 11-26s (Hexing St. has no traffic lights, steady occasional pass-bys)
      scheduleNextVehicle(11000 + Math.random() * 15000);
    }, delayMs);
  }

  function start() {
    const audioCtx = ensureContext();
    if (!audioCtx) return;

    if (!started) {
      started = true;
      loadAllBuffers(audioCtx);
      // First distant scooter/car passes by 5-9s after entering the night stadium
      scheduleNextVehicle(5000 + Math.random() * 4000);
    } else if (buffers.ambience && !ambienceSource) {
      startAmbienceLoop();
    }
  }

  /**
   * Sync Web Audio listener & spatial occlusion with player position and look yaw.
   */
  function updateSpatial(pos, yaw) {
    if (!ctx || !started || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    // Update 3D listener position & facing vector
    const listener = ctx.listener;
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    if (listener.positionX) {
      listener.positionX.setTargetAtTime(pos.x, now, 0.05);
      listener.positionY.setTargetAtTime(pos.y, now, 0.05);
      listener.positionZ.setTargetAtTime(pos.z, now, 0.05);
      listener.forwardX.setTargetAtTime(fx, now, 0.05);
      listener.forwardY.setTargetAtTime(0, now, 0.05);
      listener.forwardZ.setTargetAtTime(fz, now, 0.05);
      listener.upX.setTargetAtTime(0, now, 0.05);
      listener.upY.setTargetAtTime(1, now, 0.05);
      listener.upZ.setTargetAtTime(0, now, 0.05);
    }

    const distToElev = Math.hypot(pos.x, pos.z - -7.4);
    lastDistToElev = distToElev;
    const inElevator = distToElev < 2.4;

    // 1. Park cricket ambience:
    //    - Muffled inside elevator (0.11)
    //    - Slightly richer on 1B / right wing (x > 8, facing Scenic Lake & Sports Park)
    let targetAmbGain = 0.28;
    let targetAmbFreq = 6500;
    if (inElevator) {
      targetAmbGain = 0.1;
      targetAmbFreq = 950;
    } else if (pos.x > 8) {
      targetAmbGain = 0.34;
      targetAmbFreq = 7500;
    }
    if (ambienceMuted) targetAmbGain = 0.0001;
    ambienceGain?.gain.setTargetAtTime(targetAmbGain, now, 0.25);
    ambienceFilter?.frequency.setTargetAtTime(targetAmbFreq, now, 0.35);

    // Subtle indoor corridor hum (only audible outside elevator & inside stadium concourse)
    const targetHum = ambienceMuted || inElevator ? 0.0001 : Math.abs(pos.z) < 95 ? 0.022 : 0.008;
    indoorHumGain?.gain.setTargetAtTime(targetHum, now, 0.35);

    // 2. Hexing St. traffic occlusion (outside stadium concrete wall):
    //    - 3B / A-wing (x < -5) is closest to Hexing St.
    //    - Center / Home plate -> moderate
    //    - 1B / B-wing (x > 8) is across the stadium bowl -> faint & muffled
    let targetTrafficGain = 0.36;
    let targetTrafficFreq = 1800;
    if (inElevator) {
      targetTrafficGain = 0.12;
      targetTrafficFreq = 650;
    } else if (pos.x < -5) {
      targetTrafficGain = 0.52;
      targetTrafficFreq = 3200;
    } else if (pos.x > 8) {
      targetTrafficGain = 0.18;
      targetTrafficFreq = 900;
    }
    trafficBusGain?.gain.setTargetAtTime(targetTrafficGain, now, 0.35);
    trafficFilter?.frequency.setTargetAtTime(targetTrafficFreq, now, 0.35);
  }

  const unlockHandler = () => {
    start();
  };
  const resumeIfVisible = () => {
    if (document.visibilityState === 'visible') {
      if (ctx && (ctx.state === 'suspended' || ctx.state === 'interrupted')) {
        ctx.resume().catch(() => {});
      }
    } else if (document.visibilityState === 'hidden') {
      if (ctx && ctx.state === 'running') {
        ctx.suspend().catch(() => {});
      }
    }
  };
  const focusResumeHandler = () => {
    if (ctx && (ctx.state === 'suspended' || ctx.state === 'interrupted')) {
      ctx.resume().catch(() => {});
    }
  };
  window.addEventListener('pointerdown', unlockHandler, { passive: true });
  window.addEventListener('touchstart', unlockHandler, { passive: true });
  window.addEventListener('keydown', unlockHandler, { passive: true });
  document.addEventListener('visibilitychange', resumeIfVisible);
  window.addEventListener('focus', focusResumeHandler);

  function playSubBassHit(peak = 0.24, dur = 0.9) {
    const audioCtx = ensureContext();
    if (!audioCtx || audioCtx.state !== 'running' || !masterGain || globalMuted) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const filter = audioCtx.createBiquadFilter();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(65, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + dur);
    filter.type = 'lowpass';
    filter.frequency.value = 140;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + dur);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
    osc.start(now);
    osc.stop(now + dur + 0.03);
  }

  return {
    start,
    setAmbienceMuted(muted) {
      ambienceMuted = !!muted;
      if (ctx && ambienceGain) {
        const now = ctx.currentTime;
        ambienceGain.gain.setTargetAtTime(ambienceMuted ? 0.0001 : 0.28, now, 0.2);
      }
    },
    setGlobalMuted(muted) {
      globalMuted = !!muted;
      if (ctx && masterGain) {
        masterGain.gain.setTargetAtTime(globalMuted ? 0.0001 : 1.0, ctx.currentTime, 0.04);
      }
    },
    updateSpatial,
    playElevatorDing,
    playElevatorDoor,
    playElevatorMove,
    playFloodlightOff,
    playSubBassHit,
    dispose() {
      if (nextVehicleTimer !== null) clearTimeout(nextVehicleTimer);
      window.removeEventListener('pointerdown', unlockHandler);
      window.removeEventListener('touchstart', unlockHandler);
      window.removeEventListener('keydown', unlockHandler);
      document.removeEventListener('visibilitychange', resumeIfVisible);
      window.removeEventListener('focus', focusResumeHandler);
      if (indoorHumOsc) {
        try {
          indoorHumOsc.stop();
        } catch {}
      }
      if (ambienceSource) {
        try {
          ambienceSource.stop();
        } catch {}
      }
      for (const v of activeVehicles) {
        try {
          v.src.stop();
        } catch {}
      }
      if (ctx) ctx.close().catch(() => {});
    },
  };
}
