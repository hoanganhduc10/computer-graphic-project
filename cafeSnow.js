// cafeSnow.js
import * as THREE from 'three';

// Snow configuration
const SNOW_FLAKE_COUNT = 1200;
const SNOW_FLAKE_SIZE = 0.28;
const SNOW_FLAKE_OPACITY = 0.95;
const SNOW_COLOR = 0xffffff;

// Outer ground area
const SNOW_OUTER_LIMIT = 10;
// Inner cafe room exclusion
const SNOW_INNER_LIMIT = 5.3;

// Vertical range
const SNOW_SPAWN_HEIGHT = 10;
const SNOW_GROUND_HEIGHT = 0.05;
const SNOW_RESPAWN_SPREAD = 0.6;

// Motion
const SNOW_FALL_SPEED_MIN = 0.9;
const SNOW_FALL_SPEED_MAX = 1.9;
const SNOW_SWAY_AMPLITUDE_MIN = 0.15;
const SNOW_SWAY_AMPLITUDE_MAX = 0.5;
const SNOW_SWAY_SPEED_MIN = 0.6;
const SNOW_SWAY_SPEED_MAX = 1.6;
const SNOW_MAX_DELTA = 0.05;
const SNOW_DEFAULT_DELTA = 0.016;

// Texture
const SNOW_TEXTURE_SIZE = 64;


let activeSnowSystem = null;

/**
 * Generates a soft, round flake sprite using a radial gradient on a canvas.
 * @returns {THREE.CanvasTexture}
 */
function createSnowflakeTexture() {
  const textureCanvas = document.createElement('canvas');
  textureCanvas.width = SNOW_TEXTURE_SIZE;
  textureCanvas.height = SNOW_TEXTURE_SIZE;

  const canvasContext = textureCanvas.getContext('2d');
  const center = SNOW_TEXTURE_SIZE / 2;

  const radialGradient = canvasContext.createRadialGradient(
    center, center, 0,
    center, center, center
  );
  radialGradient.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  radialGradient.addColorStop(0.35, 'rgba(255, 255, 255, 0.9)');
  radialGradient.addColorStop(0.7, 'rgba(255, 255, 255, 0.35)');
  radialGradient.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');

  canvasContext.fillStyle = radialGradient;
  canvasContext.fillRect(0, 0, SNOW_TEXTURE_SIZE, SNOW_TEXTURE_SIZE);

  const snowflakeTexture = new THREE.CanvasTexture(textureCanvas);
  snowflakeTexture.colorSpace = THREE.SRGBColorSpace;
  snowflakeTexture.needsUpdate = true;
  return snowflakeTexture;
}

/**
 * Writes a random x/z 
 * @param {Float32Array} positionArray
 * @param {number} flakeIndex
 */
function randomizeFlakeHorizontalPosition(positionArray, flakeIndex) {
  const positionOffset = flakeIndex * 3;
  let candidateX = 0;
  let candidateZ = 0;

  do {
    candidateX = (Math.random() * 2 - 1) * SNOW_OUTER_LIMIT;
    candidateZ = (Math.random() * 2 - 1) * SNOW_OUTER_LIMIT;
  } while (
    Math.abs(candidateX) < SNOW_INNER_LIMIT &&
    Math.abs(candidateZ) < SNOW_INNER_LIMIT
  );

  positionArray[positionOffset] = candidateX;
  positionArray[positionOffset + 2] = candidateZ;
}

/**
 * Creates the snow system and registers it as the active one.
 * @returns {{
 *   snowGroup: THREE.Group,
 *   snowPoints: THREE.Points,
 *   update: (delta: number) => void,
 *   dispose: () => void
 * }}
 */
export function createSnowSystem() {
  const snowGroup = new THREE.Group();
  snowGroup.name = 'CafeSnowGroup';

  // Per-flake data, allocated once and reused every frame
  const flakePositions = new Float32Array(SNOW_FLAKE_COUNT * 3);
  const flakeFallSpeeds = new Float32Array(SNOW_FLAKE_COUNT);
  const flakeSwayPhases = new Float32Array(SNOW_FLAKE_COUNT);
  const flakeSwayAmplitudes = new Float32Array(SNOW_FLAKE_COUNT);
  const flakeSwaySpeeds = new Float32Array(SNOW_FLAKE_COUNT);

  for (let flakeIndex = 0; flakeIndex < SNOW_FLAKE_COUNT; flakeIndex++) {
    randomizeFlakeHorizontalPosition(flakePositions, flakeIndex);

    // Spread initial heights so snow is already falling across the full column
    flakePositions[flakeIndex * 3 + 1] =
      SNOW_GROUND_HEIGHT + Math.random() * (SNOW_SPAWN_HEIGHT - SNOW_GROUND_HEIGHT);

    flakeFallSpeeds[flakeIndex] =
      SNOW_FALL_SPEED_MIN + Math.random() * (SNOW_FALL_SPEED_MAX - SNOW_FALL_SPEED_MIN);
    flakeSwayPhases[flakeIndex] = Math.random() * Math.PI * 2;
    flakeSwayAmplitudes[flakeIndex] =
      SNOW_SWAY_AMPLITUDE_MIN +
      Math.random() * (SNOW_SWAY_AMPLITUDE_MAX - SNOW_SWAY_AMPLITUDE_MIN);
    flakeSwaySpeeds[flakeIndex] =
      SNOW_SWAY_SPEED_MIN + Math.random() * (SNOW_SWAY_SPEED_MAX - SNOW_SWAY_SPEED_MIN);
  }

  // Geometry
  const snowGeometry = new THREE.BufferGeometry();
  const snowPositionAttribute = new THREE.BufferAttribute(flakePositions, 3);
  snowPositionAttribute.setUsage(THREE.DynamicDrawUsage);
  snowGeometry.setAttribute('position', snowPositionAttribute);

  // Material with the soft round flake texture
  const snowflakeTexture = createSnowflakeTexture();
  const snowMaterial = new THREE.PointsMaterial({
    color: SNOW_COLOR,
    size: SNOW_FLAKE_SIZE,
    sizeAttenuation: true,
    map: snowflakeTexture,
    transparent: true,
    opacity: SNOW_FLAKE_OPACITY,
    alphaTest: 0.01,
    depthWrite: false,
  });

  const snowPoints = new THREE.Points(snowGeometry, snowMaterial);
  snowPoints.name = 'CafeSnowPoints';
  // Positions change every frame, so the initial bounding sphere is unreliable
  snowPoints.frustumCulled = false;
  snowGroup.add(snowPoints);

  let snowElapsedTime = 0;

  /**
   * Advances the snowfall by one frame.
   * @param {number} delta Frame time in seconds
   */
  function update(delta) {
    const dt = Math.min(delta || SNOW_DEFAULT_DELTA, SNOW_MAX_DELTA);
    snowElapsedTime += dt;

    for (let flakeIndex = 0; flakeIndex < SNOW_FLAKE_COUNT; flakeIndex++) {
      const positionOffset = flakeIndex * 3;

      let flakeX = flakePositions[positionOffset];
      let flakeY = flakePositions[positionOffset + 1];
      let flakeZ = flakePositions[positionOffset + 2];

      // Fall downward
      flakeY -= flakeFallSpeeds[flakeIndex] * dt;

      if (flakeY <= SNOW_GROUND_HEIGHT) {
        // Respawn at the top with a fresh street/yard position
        randomizeFlakeHorizontalPosition(flakePositions, flakeIndex);
        flakeX = flakePositions[positionOffset];
        flakeZ = flakePositions[positionOffset + 2];
        flakeY = SNOW_SPAWN_HEIGHT - Math.random() * SNOW_RESPAWN_SPREAD;
      } else {
        // Gentle sine sway on x and z
        const swayPhase =
          snowElapsedTime * flakeSwaySpeeds[flakeIndex] + flakeSwayPhases[flakeIndex];
        const swayAmplitude = flakeSwayAmplitudes[flakeIndex];
        flakeX += Math.sin(swayPhase) * swayAmplitude * dt;
        flakeZ += Math.cos(swayPhase * 0.8) * swayAmplitude * dt;

        // Clamp inside the outer 20x20 area
        if (flakeX > SNOW_OUTER_LIMIT) flakeX = SNOW_OUTER_LIMIT;
        else if (flakeX < -SNOW_OUTER_LIMIT) flakeX = -SNOW_OUTER_LIMIT;
        if (flakeZ > SNOW_OUTER_LIMIT) flakeZ = SNOW_OUTER_LIMIT;
        else if (flakeZ < -SNOW_OUTER_LIMIT) flakeZ = -SNOW_OUTER_LIMIT;

        // Keep flakes out of the cafe footprint by pushing them to the nearest edge
        if (Math.abs(flakeX) < SNOW_INNER_LIMIT && Math.abs(flakeZ) < SNOW_INNER_LIMIT) {
          const pushDistanceX = SNOW_INNER_LIMIT - Math.abs(flakeX);
          const pushDistanceZ = SNOW_INNER_LIMIT - Math.abs(flakeZ);
          if (pushDistanceX < pushDistanceZ) {
            flakeX = flakeX >= 0 ? SNOW_INNER_LIMIT : -SNOW_INNER_LIMIT;
          } else {
            flakeZ = flakeZ >= 0 ? SNOW_INNER_LIMIT : -SNOW_INNER_LIMIT;
          }
        }
      }

      flakePositions[positionOffset] = flakeX;
      flakePositions[positionOffset + 1] = flakeY;
      flakePositions[positionOffset + 2] = flakeZ;
    }

    // Upload the new positions to the GPU
    snowPositionAttribute.needsUpdate = true;
  }

  /** Releases GPU resources. */
  function dispose() {
    snowGeometry.dispose();
    snowMaterial.dispose();
    snowflakeTexture.dispose();
    if (activeSnowSystem === snowSystem) {
      activeSnowSystem = null;
    }
  }

  const snowSystem = { snowGroup, snowPoints, update, dispose };
  activeSnowSystem = snowSystem;
  return snowSystem;
}

/**
 * Convenience wrapper: creates the snow system and returns its group.
 * @returns {THREE.Group}
 */
export function createCafeSnow() {
  return createSnowSystem().snowGroup;
}

/**
 * Updates the active snow system 
 * @param {number} delta Frame time in seconds
 */
export function updateCafeSnow(delta) {
  if (activeSnowSystem) {
    activeSnowSystem.update(delta);
  }
}