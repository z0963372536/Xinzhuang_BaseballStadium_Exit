import * as THREE from 'three';

/**
 * Creates a procedural equirectangular environment probe (simulating dusk sky +
 * stadium concourse warm bounce light) for realistic floor/metal reflections.
 * Can be replaced later with a real 360 photo (`art/Probe.webp`).
 */
export function createProceduralProbe(renderer) {
  const width = 512;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  // Sky / upper hemisphere (dusk stadium blue -> bright horizon)
  const skyGrad = ctx.createLinearGradient(0, 0, 0, height * 0.55);
  skyGrad.addColorStop(0.0, '#1e325c');
  skyGrad.addColorStop(0.55, '#4668a6');
  skyGrad.addColorStop(1.0, '#9cb5d9');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height * 0.55);

  // Lower hemisphere (cool blue-gray concourse mosaic tile bounce)
  const floorGrad = ctx.createLinearGradient(0, height * 0.5, 0, height);
  floorGrad.addColorStop(0.0, '#4f5d73');
  floorGrad.addColorStop(1.0, '#2a3342');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, height * 0.5, width, height * 0.5);

  // Bright fluorescent light strips & stadium floodlights in the probe
  ctx.fillStyle = 'rgba(255, 250, 235, 0.9)';
  for (let x = 32; x < width; x += 64) {
    ctx.fillRect(x, 62, 26, 8);
  }
  ctx.fillStyle = 'rgba(130, 185, 255, 0.85)';
  ctx.beginPath();
  ctx.arc(width * 0.72, 86, 14, 0, Math.PI * 2);
  ctx.fill();

  const equirect = new THREE.CanvasTexture(canvas);
  equirect.colorSpace = THREE.SRGBColorSpace;
  equirect.mapping = THREE.EquirectangularReflectionMapping;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envMap = pmrem.fromEquirectangular(equirect).texture;
  equirect.dispose();
  pmrem.dispose();

  return envMap;
}
