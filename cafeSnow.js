import * as THREE from 'three';

// Snow globe constants aligned with cafeScene.js (local y = 0 is SNOW_LEVEL_Y = -15.0)
const GLOBE_RADIUS = 31.0;
const WORLD_GLOBE_CENTER_Y = -5.0;
const SNOW_LEVEL_Y = -15.0;
const GLOBE_CENTER_Y = WORLD_GLOBE_CENTER_Y - SNOW_LEVEL_Y; // +10.0 in local snow space

const GLOBE_CUT_DY = -SNOW_LEVEL_Y + WORLD_GLOBE_CENTER_Y; // -10.0
const GLOBE_CUT_RADIUS = Math.sqrt(
  Math.max(0, GLOBE_RADIUS * GLOBE_RADIUS - GLOBE_CUT_DY * GLOBE_CUT_DY)
); // ~29.343

const SNOW_FLAKE_COUNT = 1000;
const SNOW_FLAKE_SIZE = 0.85;
const SNOW_FLAKE_OPACITY = 0.92;
const SNOW_COLOR = 0xffffff;
const SNOW_TEXTURE_SIZE = 64;

// Dome limits (local y = 0 is the snow floor)
const SNOW_GROUND_HEIGHT = 0.05;
const SNOW_WALL_MARGIN = 0.6;
const SNOW_TOP_MARGIN = 0.6;
const SNOW_MAX_WALL_RADIUS = GLOBE_CUT_RADIUS - SNOW_WALL_MARGIN;
const SNOW_MAX_SPAWN_RADIUS = SNOW_MAX_WALL_RADIUS;
const SNOW_RESPAWN_SPREAD = 3.0;

// Updated for WALL_HEIGHT = 14.0 (roof ridge ~19.1 in local coordinates)
const SNOW_CAFE_HALF_LIMIT = 16.6;
const ROOF_CLEARANCE_Y = 19.5;

// Chimney smoke constants (aligned with chimney top at local y = 21.0)
const CHIMNEY_SMOKE_X = -7.0;
const CHIMNEY_SMOKE_Z = -8.0;
const CHIMNEY_SMOKE_START_Y = 21.25;
const SMOKE_HEX_COUNT = 9;
const SMOKE_HEX_RADIUS = 0.52;
const SMOKE_HEX_HEIGHT = 0.42;
const SMOKE_LIFETIME = 6.2;
const SMOKE_RISE_HEIGHT = 8.5;
const SMOKE_COLOR = 0xa8b2bd;
const SMOKE_MAX_OPACITY = 0.42;

let activeSnowSystem = null;

function createSnowflakeTexture() {
  const textureCanvas = document.createElement('canvas');
  textureCanvas.width = SNOW_TEXTURE_SIZE;
  textureCanvas.height = SNOW_TEXTURE_SIZE;

  const canvasContext = textureCanvas.getContext('2d');
  const center = SNOW_TEXTURE_SIZE / 2;
  const radialGradient = canvasContext.createRadialGradient(
    center,
    center,
    0,
    center,
    center,
    center
  );
  radialGradient.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  radialGradient.addColorStop(0.35, 'rgba(255, 255, 255, 0.88)');
  radialGradient.addColorStop(0.7, 'rgba(255, 255, 255, 0.3)');
  radialGradient.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  canvasContext.fillStyle = radialGradient;
  canvasContext.fillRect(0, 0, SNOW_TEXTURE_SIZE, SNOW_TEXTURE_SIZE);

  const snowflakeTexture = new THREE.CanvasTexture(textureCanvas);
  snowflakeTexture.colorSpace = THREE.SRGBColorSpace;
  return snowflakeTexture;
}

// Highest valid local y inside the glass dome at horizontal radius r
function getDomeMaxY(radius) {
  const clampedRadius = Math.min(radius, GLOBE_RADIUS);
  return (
    GLOBE_CENTER_Y +
    Math.sqrt(Math.max(0, GLOBE_RADIUS * GLOBE_RADIUS - clampedRadius * clampedRadius))
  );
}

// Block snow only inside the cafe volume below roof clearance
function isBlockedByCafe(x, y, z) {
  const insideFootprint =
    Math.abs(x) < SNOW_CAFE_HALF_LIMIT && Math.abs(z) < SNOW_CAFE_HALF_LIMIT;
  return insideFootprint && y < ROOF_CLEARANCE_Y;
}

function placeFlake(positionArray, flakeIndex, atTop) {
  const positionOffset = flakeIndex * 3;
  let candidateX = 0;
  let candidateY = 0;
  let candidateZ = 0;
  let candidateRadius = 0;

  for (let attempt = 0; attempt < 12; attempt++) {
    candidateRadius = SNOW_MAX_SPAWN_RADIUS * Math.sqrt(Math.random());
    const candidateAngle = Math.random() * Math.PI * 2;
    candidateX = Math.cos(candidateAngle) * candidateRadius;
    candidateZ = Math.sin(candidateAngle) * candidateRadius;

    const maxY = getDomeMaxY(candidateRadius) - SNOW_TOP_MARGIN;
    if (maxY <= SNOW_GROUND_HEIGHT + 0.2) continue;

    if (atTop) {
      candidateY = maxY - Math.random() * SNOW_RESPAWN_SPREAD;
    } else {
      candidateY = SNOW_GROUND_HEIGHT + Math.random() * (maxY - SNOW_GROUND_HEIGHT);
    }

    candidateY = Math.max(candidateY, SNOW_GROUND_HEIGHT + 0.1);

    if (!isBlockedByCafe(candidateX, candidateY, candidateZ)) {
      break;
    }
  }

  positionArray[positionOffset] = candidateX;
  positionArray[positionOffset + 1] = candidateY;
  positionArray[positionOffset + 2] = candidateZ;
}

function createHexSmokeSystem() {
  const smokeGroup = new THREE.Group();
  smokeGroup.name = 'ChimneyHexSmoke';
  smokeGroup.position.set(CHIMNEY_SMOKE_X, CHIMNEY_SMOKE_START_Y, CHIMNEY_SMOKE_Z);

  // Hexagonal prism with gentle volume so each puff reads as a 3D hexagon
  const hexGeometry = new THREE.CylinderGeometry(
    SMOKE_HEX_RADIUS * 0.92,
    SMOKE_HEX_RADIUS,
    SMOKE_HEX_HEIGHT,
    6
  );
  const hexMeshes = [];

  for (let index = 0; index < SMOKE_HEX_COUNT; index++) {
    const hexMaterial = new THREE.MeshStandardMaterial({
      color: SMOKE_COLOR,
      roughness: 0.95,
      metalness: 0.0,
      flatShading: true,
      transparent: true,
      opacity: 0,
      depthWrite: false
    });
    const hexMesh = new THREE.Mesh(hexGeometry, hexMaterial);
    hexMesh.name = `SmokeHex${index + 1}`;
    hexMesh.renderOrder = 2;
    hexMesh.userData.phaseOffset = index / SMOKE_HEX_COUNT;
    hexMesh.userData.driftAngle = index * 1.15;
    hexMesh.userData.spinSpeed = (index % 2 === 0 ? 1 : -1) * 0.35;
    smokeGroup.add(hexMesh);
    hexMeshes.push(hexMesh);
  }

  let smokeTime = 0;

  function update(dt) {
    smokeTime += dt;

    for (let index = 0; index < hexMeshes.length; index++) {
      const hexMesh = hexMeshes[index];
      const elapsed = smokeTime + hexMesh.userData.phaseOffset * SMOKE_LIFETIME;
      const t = (elapsed % SMOKE_LIFETIME) / SMOKE_LIFETIME;

      const easeOutHeight = 1 - Math.pow(1 - t, 1.35);
      const windDriftX = t * 2.2 + Math.sin(t * 2.4 + hexMesh.userData.driftAngle) * 0.35 * t;
      const driftZ = Math.cos(t * 2.0 + hexMesh.userData.driftAngle) * 0.55 * t;

      hexMesh.position.set(
        windDriftX,
        easeOutHeight * SMOKE_RISE_HEIGHT,
        driftZ
      );

      hexMesh.rotation.y = smokeTime * hexMesh.userData.spinSpeed + hexMesh.userData.driftAngle;
      hexMesh.rotation.x = Math.sin(t * 2.2 + hexMesh.userData.driftAngle) * 0.14 * t;
      hexMesh.rotation.z = Math.cos(t * 1.8 + hexMesh.userData.driftAngle) * 0.14 * t;

      const puffScale = 0.35 + Math.pow(t, 0.75) * 1.25;
      hexMesh.scale.set(puffScale, puffScale * (0.85 + t * 0.35), puffScale);

      const fadeIn = Math.min(1, t / 0.18);
      const fadeOut = Math.pow(1 - t, 1.4);
      hexMesh.material.opacity = SMOKE_MAX_OPACITY * fadeIn * fadeOut;
    }
  }

  function dispose() {
    hexGeometry.dispose();
    for (const hexMesh of hexMeshes) {
      hexMesh.material.dispose();
    }
  }

  return { smokeGroup, update, dispose };
}

export function createSnowSystem() {
  const snowGroup = new THREE.Group();
  snowGroup.name = 'CafeSnowGroup';

  const flakePositions = new Float32Array(SNOW_FLAKE_COUNT * 3);
  const flakeFallSpeeds = new Float32Array(SNOW_FLAKE_COUNT);
  const flakeSwayPhases = new Float32Array(SNOW_FLAKE_COUNT);
  const flakeSwayAmplitudes = new Float32Array(SNOW_FLAKE_COUNT);
  const flakeSwaySpeeds = new Float32Array(SNOW_FLAKE_COUNT);

  const fallSpeedMin = 2.0;
  const fallSpeedMax = 4.0;
  const swayAmpMin = 0.4;
  const swayAmpMax = 1.2;
  const swaySpeedMin = 0.6;
  const swaySpeedMax = 1.6;

  for (let flakeIndex = 0; flakeIndex < SNOW_FLAKE_COUNT; flakeIndex++) {
    placeFlake(flakePositions, flakeIndex, false);
    flakeFallSpeeds[flakeIndex] =
      fallSpeedMin + Math.random() * (fallSpeedMax - fallSpeedMin);
    flakeSwayPhases[flakeIndex] = Math.random() * Math.PI * 2;
    flakeSwayAmplitudes[flakeIndex] =
      swayAmpMin + Math.random() * (swayAmpMax - swayAmpMin);
    flakeSwaySpeeds[flakeIndex] =
      swaySpeedMin + Math.random() * (swaySpeedMax - swaySpeedMin);
  }

  const snowGeometry = new THREE.BufferGeometry();
  const snowPositionAttribute = new THREE.BufferAttribute(flakePositions, 3);
  snowPositionAttribute.setUsage(THREE.DynamicDrawUsage);
  snowGeometry.setAttribute('position', snowPositionAttribute);

  const snowflakeTexture = createSnowflakeTexture();
  const snowMaterial = new THREE.PointsMaterial({
    color: SNOW_COLOR,
    size: SNOW_FLAKE_SIZE,
    sizeAttenuation: true,
    map: snowflakeTexture,
    transparent: true,
    opacity: SNOW_FLAKE_OPACITY,
    alphaTest: 0.01,
    depthWrite: false
  });

  const snowPoints = new THREE.Points(snowGeometry, snowMaterial);
  snowPoints.name = 'CafeSnowPoints';
  snowPoints.frustumCulled = false;
  snowGroup.add(snowPoints);

  const hexSmoke = createHexSmokeSystem();
  snowGroup.add(hexSmoke.smokeGroup);

  let snowElapsedTime = 0;
  const maxDelta = 0.05;
  const defaultDelta = 0.016;

  function update(delta) {
    const dt = Math.min(delta || defaultDelta, maxDelta);
    snowElapsedTime += dt;

    for (let flakeIndex = 0; flakeIndex < SNOW_FLAKE_COUNT; flakeIndex++) {
      const positionOffset = flakeIndex * 3;

      let flakeX = flakePositions[positionOffset];
      let flakeY = flakePositions[positionOffset + 1];
      let flakeZ = flakePositions[positionOffset + 2];

      const swayPhase =
        snowElapsedTime * flakeSwaySpeeds[flakeIndex] + flakeSwayPhases[flakeIndex];
      const swayAmplitude = flakeSwayAmplitudes[flakeIndex];

      flakeY -= flakeFallSpeeds[flakeIndex] * dt;
      flakeX += Math.sin(swayPhase) * swayAmplitude * dt;
      flakeZ += Math.cos(swayPhase * 0.8) * swayAmplitude * dt;

      const flakeRadius = Math.hypot(flakeX, flakeZ);
      const isOutsideDome =
        flakeRadius > SNOW_MAX_WALL_RADIUS ||
        flakeY > getDomeMaxY(flakeRadius) - SNOW_TOP_MARGIN;

      if (
        flakeY <= SNOW_GROUND_HEIGHT ||
        isOutsideDome ||
        isBlockedByCafe(flakeX, flakeY, flakeZ)
      ) {
        placeFlake(flakePositions, flakeIndex, true);
      } else {
        flakePositions[positionOffset] = flakeX;
        flakePositions[positionOffset + 1] = flakeY;
        flakePositions[positionOffset + 2] = flakeZ;
      }
    }

    snowPositionAttribute.needsUpdate = true;
    hexSmoke.update(dt);
  }

  function dispose() {
    snowGeometry.dispose();
    snowMaterial.dispose();
    snowflakeTexture.dispose();
    hexSmoke.dispose();
    if (activeSnowSystem === snowSystem) {
      activeSnowSystem = null;
    }
  }

  const snowSystem = { snowGroup, snowPoints, update, dispose };
  activeSnowSystem = snowSystem;
  return snowSystem;
}

export function createCafeSnow() {
  return createSnowSystem().snowGroup;
}

export function updateCafeSnow(delta) {
  if (activeSnowSystem) {
    activeSnowSystem.update(delta);
  }
}
