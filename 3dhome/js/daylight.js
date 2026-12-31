/**
 * Daylight cycle: adjusts scene lighting based on time-of-day slider.
 */
import * as THREE from "three";
import { scene, amb, hemi, key, fill, rim, SCENE_BG, applySceneFog, requestRender } from "./scene.js";
import { setFloorDaylight } from "./floor-finish.js";
import { state } from "./state.js";

export const DEFAULT_DAYLIGHT_TIME = 22;
let currentTime = DEFAULT_DAYLIGHT_TIME;
let sceneCorrection = 1;
let solar = null;
let sky = '';
export function setSky(condition) {
  if (condition === sky) return;
  sky = condition;
  applyDaylight();
}

export function syncSolar(entity) {
  const { azimuth, elevation } = entity?.attributes ?? {};
  const next = !state.editMode && ['above_horizon', 'below_horizon'].includes(entity?.state)
    && Number.isFinite(azimuth) && Number.isFinite(elevation) ? { azimuth, elevation } : null;
  if (next?.azimuth === solar?.azimuth && next?.elevation === solar?.elevation) return;
  solar = next;
  applyDaylight();
}

export function setSceneLightCorrection(mode) {
  sceneCorrection = { reading: 0.98, entertainment: 1, away: 0.86, sleep: 0.8 }[mode] ?? 1;
  applyDaylight(currentTime);
}

/** Interpolate color between two hex colors */
function lerpColor(a, b, t) {
  const ca = new THREE.Color(a);
  const cb = new THREE.Color(b);
  return ca.lerp(cb, t);
}

/**
 * Apply daylight settings for a given hour (6~22).
 */
export function applyDaylight(hour = currentTime) {
  hour = Math.max(6, Math.min(22, Number(hour) || DEFAULT_DAYLIGHT_TIME));
  currentTime = hour;
  const t = (hour - 6) / 16; // 0 at 6:00, 1 at 22:00

  const sunAngle = t * Math.PI;
  const sun = !state.editMode && solar;
  const noon = sun ? THREE.MathUtils.smoothstep(sun.elevation, -6, 35) : Math.max(0, Math.cos((hour - 13) / 9 * Math.PI / 2));
  const night = 1 - THREE.MathUtils.smoothstep(noon, 0, 0.45);
  // Both workspaces use the same fog and light response behind the palette.
  scene.background.setHex(SCENE_BG);
  scene.fog?.color.copy(scene.background);
  document.documentElement.style.setProperty('--scene-background', `#${scene.background.getHexString()}`);
  if (sun && sun.elevation > 0) {
    // South runs along +X from the kitchen toward the living room. Orbit moves only the camera.
    const az = THREE.MathUtils.degToRad(sun.azimuth - 90);
    const el = THREE.MathUtils.degToRad(Math.max(12, sun.elevation));
    key.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).multiplyScalar(18);
  } else key.position.set(-3 + Math.cos(sunAngle) * 1.2, 9, 6);
  key.intensity = (0.17 + noon * 0.76) * sceneCorrection;

  const warmth = Math.abs(t - 0.45) * 2;
  // Neutral moonlight keeps graphite surfaces grey. Device lights still use
  // their own color temperatures, independent of the time of day.
  key.color.copy(lerpColor(0xf2f4f8, 0xe8c8a0, warmth * 0.35)).lerp(new THREE.Color(0xaeb7c7), night);

  setFloorDaylight(sun ? THREE.MathUtils.smoothstep(sun.elevation, 0, 12) : 0);
  key.shadow.intensity = sun ? 0.16 + 0.77 * THREE.MathUtils.smoothstep(sun.elevation, 0, 16) : 1;
  if (sun) {
    const daylight = THREE.MathUtils.smoothstep(sun.elevation, -3, 7);
    const direct = THREE.MathUtils.smoothstep(sun.elevation, 0, 12);
    key.color.setHex(0xaeb7c7).lerp(new THREE.Color(0xffbc76), daylight)
      .lerp(new THREE.Color(0xfff8ed), THREE.MathUtils.smoothstep(sun.elevation, 5, 38));
    key.intensity = (0.17 + direct * (1.85 + noon * 1.02)) * sceneCorrection;
  }

  if (sun && sun.elevation > 0) {
    const wet = /rain|snow|pour|hail|fog/.test(sky);
    const cover = wet ? .62 : sky === 'cloudy' ? .42 : sky === 'partlycloudy' ? .16 : 0;
    key.intensity *= 1-cover;
    key.shadow.intensity *= 1-cover*.7;
    key.color.lerp(new THREE.Color(0xc5dffe),cover);
  }
  document.documentElement.style.setProperty('--sun-brightness',
    String(sun ? .9+.1*THREE.MathUtils.smoothstep(sun.elevation,-6,0) : 1));
  amb.intensity = (0.09 + noon * 0.35) * sceneCorrection;
  amb.color.copy(lerpColor(0x909caf, 0xb8c4d0, noon));

  hemi.intensity = (0.11 + noon * 0.23) * sceneCorrection;
  hemi.color.copy(lerpColor(0xadb8c9, 0xdce4ee, noon));
  fill.intensity = (0.025 + noon * 0.135) * sceneCorrection;
  rim.color.copy(lerpColor(0xb5bdc9, 0xc8d0dc, noon));
  rim.intensity = (0.12 - noon * 0.02) * sceneCorrection;
  scene.environmentIntensity = (0.055 + noon * 0.225) * sceneCorrection;

  applySceneFog(state.viewMode, 1 - noon);
  requestRender();
}

export function getDaylightTime() {
  return currentTime;
}
