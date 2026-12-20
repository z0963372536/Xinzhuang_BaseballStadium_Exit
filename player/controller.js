import * as THREE from 'three';
import { clampToConcourse, getZoneLabel } from '../geo/layout.js';

/**
 * First-person concourse controller using Pointer Lock + WASD movement.
 */
export function createPlayerController(camera, canvas, zoneBadgeEl) {
  const keys = new Set();
  const state = {
    yaw: 0,
    pitch: 0,
    eyeHeight: 1.65,
    walkSpeed: 4.8,
    sprintSpeed: 8.2,
    locked: false,
  };

  // Start inside the center home-plate bay looking along the concourse
  camera.position.set(0.0, state.eyeHeight, -16.2);
  state.yaw = 0.65;
  state.pitch = -0.06;
  camera.rotation.order = 'YXZ';

  canvas.addEventListener('click', () => {
    if (!state.locked) {
      canvas.requestPointerLock();
    }
  });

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
      }

      if (move.lengthSq() > 0) {
        move.normalize();
        const speed = keys.has('ShiftLeft') || keys.has('ShiftRight')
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
