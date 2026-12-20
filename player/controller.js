import * as THREE from 'three';
import { clampToConcourse, getZoneLabel } from '../geo/layout.js';

/**
 * First-person concourse controller using Pointer Lock + WASD on desktop,
 * and BL12-style dual-touch controls (left transparent joystick + right drag-to-look) on mobile.
 */
export function createPlayerController(camera, canvas, zoneBadgeEl) {
  const keys = new Set();
  const isTouchDevice =
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    window.matchMedia?.('(pointer: coarse)').matches;

  const state = {
    yaw: 0,
    pitch: 0,
    eyeHeight: 1.65,
    walkSpeed: 4.8,
    sprintSpeed: 8.2,
    locked: false,
    frozen: false,
  };

  // Start inside the center home-plate bay looking along the concourse
  camera.position.set(0.0, state.eyeHeight, -16.2);
  state.yaw = 0.65;
  state.pitch = -0.06;
  camera.rotation.order = 'YXZ';

  canvas.addEventListener('click', () => {
    if (isTouchDevice) return;
    if (!state.locked && canvas.requestPointerLock) {
      try {
        canvas.requestPointerLock();
      } catch {}
    }
  });

  // Mobile BL12-style dual-touch controls
  const mobileControls = document.getElementById('mobileControls');
  const touchMoveZone = document.getElementById('touchMoveZone');
  const joystickBase = document.getElementById('joystickBase');
  const joystickKnob = document.getElementById('joystickKnob');
  const touchLookZone = document.getElementById('touchLookZone');
  const controlsHint = document.getElementById('controlsHint');

  const joyState = { activeId: null, x: 0, y: 0, originX: 0, originY: 0 };
  const lookState = { activeId: null, lastX: 0, lastY: 0 };
  const maxJoyRadius = 42;

  if (isTouchDevice && mobileControls) {
    mobileControls.classList.add('active');
    if (controlsHint) {
      controlsHint.textContent = '左側透明搖桿移動 · 右側滑動轉動視角';
    }
  }

  function resetJoystick() {
    joyState.activeId = null;
    joyState.x = 0;
    joyState.y = 0;
    if (joystickBase) joystickBase.classList.remove('dragging');
    if (joystickKnob) joystickKnob.style.transform = 'translate(0px, 0px)';
  }

  if (touchMoveZone && joystickBase && joystickKnob) {
    touchMoveZone.addEventListener('touchstart', (e) => {
      if (joyState.activeId !== null) return;
      const t = e.changedTouches[0];
      if (!t) return;
      e.preventDefault();
      const rect = joystickBase.getBoundingClientRect();
      joyState.activeId = t.identifier;
      joyState.originX = rect.left + rect.width * 0.5;
      joyState.originY = rect.top + rect.height * 0.5;
      joystickBase.classList.add('dragging');
      updateJoystickFromTouch(t);
    }, { passive: false });

    touchMoveZone.addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === joyState.activeId) {
          e.preventDefault();
          updateJoystickFromTouch(t);
          break;
        }
      }
    }, { passive: false });

    const endJoy = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === joyState.activeId) {
          resetJoystick();
          break;
        }
      }
    };
    touchMoveZone.addEventListener('touchend', endJoy);
    touchMoveZone.addEventListener('touchcancel', endJoy);
  }

  function updateJoystickFromTouch(t) {
    let dx = t.clientX - joyState.originX;
    let dy = t.clientY - joyState.originY;
    const dist = Math.hypot(dx, dy);
    if (dist > maxJoyRadius) {
      dx = (dx / dist) * maxJoyRadius;
      dy = (dy / dist) * maxJoyRadius;
    }
    joystickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    joyState.x = dx / maxJoyRadius;
    joyState.y = dy / maxJoyRadius;
  }

  if (touchLookZone) {
    touchLookZone.addEventListener('touchstart', (e) => {
      if (lookState.activeId !== null) return;
      const t = e.changedTouches[0];
      if (!t) return;
      e.preventDefault();
      lookState.activeId = t.identifier;
      lookState.lastX = t.clientX;
      lookState.lastY = t.clientY;
    }, { passive: false });

    touchLookZone.addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === lookState.activeId) {
          e.preventDefault();
          const dx = t.clientX - lookState.lastX;
          const dy = t.clientY - lookState.lastY;
          lookState.lastX = t.clientX;
          lookState.lastY = t.clientY;
          const touchSens = 0.0042;
          state.yaw -= dx * touchSens;
          state.pitch = Math.max(
            -Math.PI * 0.44,
            Math.min(Math.PI * 0.44, state.pitch - dy * touchSens)
          );
          break;
        }
      }
    }, { passive: false });

    const endLook = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === lookState.activeId) {
          lookState.activeId = null;
          break;
        }
      }
    };
    touchLookZone.addEventListener('touchend', endLook);
    touchLookZone.addEventListener('touchcancel', endLook);
  }

  document.addEventListener('pointerlockchange', () => {
    state.locked = document.pointerLockElement === canvas;
  });

  document.addEventListener('mousemove', (e) => {
    if (!state.locked) return;
    const sensitivity = 0.0021;
    state.yaw -= e.movementX * sensitivity;
    state.pitch = Math.max(
      -Math.PI * 0.44,
      Math.min(Math.PI * 0.44, state.pitch - e.movementY * sensitivity)
    );
  });

  window.addEventListener('keydown', (e) => {
    keys.add(e.code);
  });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
  });

  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();
  const move = new THREE.Vector3();
  let lastZone = '';

  return {
    teleport(x, z, yaw = state.yaw, pitch = -0.04) {
      camera.position.set(x, state.eyeHeight, z);
      state.yaw = yaw;
      state.pitch = pitch;
      camera.rotation.y = state.yaw;
      camera.rotation.x = state.pitch;
    },
    getPosition() {
      return camera.position;
    },
    getYaw() {
      return state.yaw;
    },
    setFrozen(frozen) {
      state.frozen = Boolean(frozen);
    },
    update(dt) {
      camera.rotation.y = state.yaw;
      camera.rotation.x = state.pitch;

      move.set(0, 0, 0);
      forward.set(-Math.sin(state.yaw), 0, -Math.cos(state.yaw));
      right.set(Math.cos(state.yaw), 0, -Math.sin(state.yaw));

      if (!state.frozen) {
        if (keys.has('KeyW') || keys.has('ArrowUp')) move.add(forward);
        if (keys.has('KeyS') || keys.has('ArrowDown')) move.sub(forward);
        if (keys.has('KeyD') || keys.has('ArrowRight')) move.add(right);
        if (keys.has('KeyA') || keys.has('ArrowLeft')) move.sub(right);

        const joyMag = Math.hypot(joyState.x, joyState.y);
        if (joyMag > 0.12) {
          move.addScaledVector(forward, -joyState.y);
          move.addScaledVector(right, joyState.x);
        }
      }

      if (move.lengthSq() > 0) {
        const joyMag = Math.hypot(joyState.x, joyState.y);
        const joySprint = joyMag > 0.85;
        move.normalize();
        const speed = keys.has('ShiftLeft') || keys.has('ShiftRight') || joySprint
          ? state.sprintSpeed
          : state.walkSpeed;

        const nextX = camera.position.x + move.x * speed * dt;
        const nextZ = camera.position.z + move.z * speed * dt;
        const clamped = clampToConcourse(nextX, nextZ);

        camera.position.x = clamped.x;
        camera.position.z = clamped.z;
      }

      camera.position.y = state.eyeHeight;

      if (zoneBadgeEl) {
        const label = getZoneLabel(camera.position.x, camera.position.z);
        if (label !== lastZone) {
          zoneBadgeEl.textContent = label;
          lastZone = label;
        }
      }
    },
  };
}
