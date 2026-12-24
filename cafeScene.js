import { createSnowSystem } from './cafeSnow.js';
import { createCafeElements, setCafeElementsNightMode } from './cafeElements.js';
import { createCafeLights } from './cafeLight.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createCafeRobot, runDemoLoop } from './robot.js';

export const GRID_SIZE = 30;

// Placeholder 30x30 layout: 1 = occupied cell, 0 = free cell
function buildCafeMap() {
  const mapRows = Array.from({ length: GRID_SIZE }, () => new Array(GRID_SIZE).fill(0));

  // Table spots in the dining area
  for (let rowIndex = 8; rowIndex < GRID_SIZE - 3; rowIndex += 5) {
    for (let columnIndex = 3; columnIndex < GRID_SIZE - 2; columnIndex += 6) {
      mapRows[rowIndex][columnIndex] = 1;
    }
  }

  // Corner marker
  mapRows[GRID_SIZE - 1][GRID_SIZE - 1] = 1;

  return mapRows;
}

export const cafeMap = buildCafeMap();

// Snow globe constants (world space)
const GLOBE_RADIUS = 31.0;
const GLOBE_CENTER_Y = -5.0;
const SNOW_LEVEL_Y = -15.0;
const GLOBE_BOTTOM_Y = GLOBE_CENTER_Y - GLOBE_RADIUS; // -36.0
const GLOBE_PEDESTAL_HEIGHT = 6.0;
const GLOBE_PEDESTAL_SEAT_DEPTH = 4.0;

// Horizontal cut of the sphere at the snow level
const GLOBE_CUT_DY = SNOW_LEVEL_Y - GLOBE_CENTER_Y; // -10.0
const GLOBE_CUT_RADIUS = Math.sqrt(GLOBE_RADIUS * GLOBE_RADIUS - GLOBE_CUT_DY * GLOBE_CUT_DY);
const GLOBE_CUT_THETA = Math.acos(GLOBE_CUT_DY / GLOBE_RADIUS);

// Pedestal sits under the bottom pole, partly overlapping the snow bowl
const GLOBE_PEDESTAL_TOP_Y = GLOBE_BOTTOM_Y + GLOBE_PEDESTAL_SEAT_DEPTH;
const GLOBE_PEDESTAL_TOP_RADIUS = 12.0;
const GLOBE_PEDESTAL_BOTTOM_RADIUS = 25.0;

// Globe mesh detail
const GLOBE_RADIAL_SEGMENTS = 64;
const GLOBE_GLASS_HEIGHT_SEGMENTS = 32;
const GLOBE_SNOW_ARC_STEPS = 16;
const GLOBE_RIM_TUBE_RADIUS = 0.3;

// Cafe shell constants (local space, floor at y = 0)
const WALL_HEIGHT = 14.0;
const WALL_THICKNESS = 0.4;
const HALF_GRID = GRID_SIZE / 2;

// Roof constants
const ROOF_OVERHANG = 1.0;
const ROOF_HALF_DEPTH = HALF_GRID + WALL_THICKNESS + ROOF_OVERHANG; // 16.4
const ROOF_HALF_WIDTH = ROOF_HALF_DEPTH;
const ROOF_RISE = 5.0;
const ROOF_THICKNESS = 0.4;
const ROOF_BASE_Y = WALL_HEIGHT + 0.1;
const ROOF_SNOW_THICKNESS = 0.7;
const ROOF_SLOPE_LENGTH = Math.hypot(ROOF_HALF_DEPTH, ROOF_RISE);
const ROOF_SLOPE_ANGLE = Math.atan2(ROOF_RISE, ROOF_HALF_DEPTH);

// Solid faceted snow bowl: flat top at the snow level, curved wall down to the bottom pole
function createSnowBaseMesh() {
  const profilePoints = [];

  // Closed flat snow plane from the center to the cut edge (world y)
  profilePoints.push(new THREE.Vector2(0, SNOW_LEVEL_Y));
  profilePoints.push(new THREE.Vector2(GLOBE_CUT_RADIUS, SNOW_LEVEL_Y));

  // Curved wall following the sphere from the cut down to the bottom pole
  for (let arcStep = 1; arcStep <= GLOBE_SNOW_ARC_STEPS; arcStep++) {
    const arcTheta =
      GLOBE_CUT_THETA + ((Math.PI - GLOBE_CUT_THETA) * arcStep) / GLOBE_SNOW_ARC_STEPS;
    const arcRadius = arcStep === GLOBE_SNOW_ARC_STEPS ? 0 : GLOBE_RADIUS * Math.sin(arcTheta);
    profilePoints.push(
      new THREE.Vector2(arcRadius, GLOBE_CENTER_Y + GLOBE_RADIUS * Math.cos(arcTheta))
    );
  }

  const snowBaseGeometry = new THREE.LatheGeometry(profilePoints, GLOBE_RADIAL_SEGMENTS);
  const snowBaseMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.9,
    metalness: 0.0,
    flatShading: true,
    side: THREE.DoubleSide
  });
  const snowBaseMesh = new THREE.Mesh(snowBaseGeometry, snowBaseMaterial);
  snowBaseMesh.name = 'SnowBase';
  return snowBaseMesh;
}

// Upper glass dome (above the snow level) plus rim ring
function createGlassDomeGroup() {
  const glassDomeGroup = new THREE.Group();
  glassDomeGroup.name = 'GlassDomeGroup';

  const glassGeometry = new THREE.SphereGeometry(
    GLOBE_RADIUS,
    GLOBE_RADIAL_SEGMENTS,
    GLOBE_GLASS_HEIGHT_SEGMENTS,
    0,
    Math.PI * 2,
    0,
    GLOBE_CUT_THETA
  );
  const glassMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xcfe8ff,
    transparent: true,
    opacity: 0.2,
    roughness: 0.08,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    depthWrite: false,
    side: THREE.FrontSide
  });
  const glassMesh = new THREE.Mesh(glassGeometry, glassMaterial);
  glassMesh.name = 'GlassDome';
  glassMesh.position.y = GLOBE_CENTER_Y;
  glassMesh.renderOrder = 1;
  glassDomeGroup.add(glassMesh);

  // Trim ring where the glass meets the snow
  const rimGeometry = new THREE.TorusGeometry(
    GLOBE_CUT_RADIUS,
    GLOBE_RIM_TUBE_RADIUS,
    6,
    GLOBE_RADIAL_SEGMENTS
  );
  rimGeometry.rotateX(Math.PI / 2);
  const rimMaterial = new THREE.MeshStandardMaterial({
    color: 0x8a6a45,
    roughness: 0.45,
    metalness: 0.3,
    flatShading: true
  });
  const rimMesh = new THREE.Mesh(rimGeometry, rimMaterial);
  rimMesh.name = 'GlassDomeRim';
  rimMesh.position.y = SNOW_LEVEL_Y;
  glassDomeGroup.add(rimMesh);

  return glassDomeGroup;
}

// Wooden pedestal under the bottom of the globe
function createPedestalMesh() {
  const pedestalGeometry = new THREE.CylinderGeometry(
    GLOBE_PEDESTAL_TOP_RADIUS,
    GLOBE_PEDESTAL_BOTTOM_RADIUS,
    GLOBE_PEDESTAL_HEIGHT,
    GLOBE_RADIAL_SEGMENTS
  );
  const pedestalMaterial = new THREE.MeshStandardMaterial({
    color: 0x6b4426,
    roughness: 0.7,
    metalness: 0.05,
    flatShading: true
  });
  const pedestalMesh = new THREE.Mesh(pedestalGeometry, pedestalMaterial);
  pedestalMesh.name = 'GlobePedestal';
  pedestalMesh.position.y = GLOBE_PEDESTAL_TOP_Y - GLOBE_PEDESTAL_HEIGHT / 2;
  return pedestalMesh;
}

// Deterministic pseudo-random value from a position (keeps shared vertices in sync)
function hashPosition(x, z) {
  const hashValue = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return hashValue - Math.floor(hashValue);
}

// Faceted snow slab: box with a jittered top surface
function createSnowSlabGeometry(width, thickness, depth) {
  const slabGeometry = new THREE.BoxGeometry(width, thickness, depth, 10, 1, 4);
  const slabPositions = slabGeometry.attributes.position;
  for (let vertexIndex = 0; vertexIndex < slabPositions.count; vertexIndex++) {
    const vertexX = slabPositions.getX(vertexIndex);
    const vertexY = slabPositions.getY(vertexIndex);
    const vertexZ = slabPositions.getZ(vertexIndex);
    if (vertexY > 0) {
      slabPositions.setY(vertexIndex, vertexY + (hashPosition(vertexX, vertexZ) - 0.5) * 0.3);
    }
  }
  slabGeometry.computeVertexNormals();
  return slabGeometry;
}

// Pitched roof with snow cap and gable ends (local space)
function createCafeRoof(wallMaterial) {
  const roofGroup = new THREE.Group();
  roofGroup.name = 'CafeRoofGroup';

  const roofMaterial = new THREE.MeshStandardMaterial({
    color: 0x7a3f2e,
    roughness: 0.8,
    metalness: 0.0,
    flatShading: true
  });
  const snowMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.9,
    metalness: 0.0,
    flatShading: true
  });

  const roofWidth = ROOF_HALF_WIDTH * 2;
  const slopeGeometry = new THREE.BoxGeometry(roofWidth, ROOF_THICKNESS, ROOF_SLOPE_LENGTH + 0.3);
  const snowSlabWidth = roofWidth + 0.4;
  const snowSlabDepth = ROOF_SLOPE_LENGTH + 0.2;
  // Offset of the snow slab along the slope normal (avoids z-fighting)
  const snowNormalOffset = ROOF_THICKNESS / 2 + ROOF_SNOW_THICKNESS / 2 - 0.05;

  // Front (+z) and back (-z) slopes
  [1, -1].forEach((slopeSign) => {
    const slopeName = slopeSign > 0 ? 'Front' : 'Back';
    const slopeAngle = slopeSign * ROOF_SLOPE_ANGLE;
    const slopeCenterY = ROOF_BASE_Y + ROOF_RISE / 2;
    const slopeCenterZ = (slopeSign * ROOF_HALF_DEPTH) / 2;

    const slopeMesh = new THREE.Mesh(slopeGeometry, roofMaterial);
    slopeMesh.name = `Roof${slopeName}Slope`;
    slopeMesh.position.set(0, slopeCenterY, slopeCenterZ);
    slopeMesh.rotation.x = slopeAngle;
    roofGroup.add(slopeMesh);

    const snowSlabMesh = new THREE.Mesh(
      createSnowSlabGeometry(snowSlabWidth, ROOF_SNOW_THICKNESS, snowSlabDepth),
      snowMaterial
    );
    snowSlabMesh.name = `Roof${slopeName}SnowCap`;
    snowSlabMesh.position.set(
      0,
      slopeCenterY + Math.cos(ROOF_SLOPE_ANGLE) * snowNormalOffset,
      slopeCenterZ + slopeSign * Math.sin(ROOF_SLOPE_ANGLE) * snowNormalOffset
    );
    snowSlabMesh.rotation.x = slopeAngle;
    roofGroup.add(snowSlabMesh);
  });

  // Snow along the ridge line
  const ridgeSnowMesh = new THREE.Mesh(
    new THREE.BoxGeometry(roofWidth + 0.4, 0.5, 1.4),
    snowMaterial
  );
  ridgeSnowMesh.name = 'RoofRidgeSnow';
  ridgeSnowMesh.position.set(0, ROOF_BASE_Y + ROOF_RISE + 0.45, 0);
  roofGroup.add(ridgeSnowMesh);

  // Triangular gable end walls
  const gableHalfDepth = HALF_GRID + WALL_THICKNESS;
  const gableHeight = ROOF_RISE * (gableHalfDepth / ROOF_HALF_DEPTH) - 0.15;
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-gableHalfDepth, 0);
  gableShape.lineTo(gableHalfDepth, 0);
  gableShape.lineTo(0, gableHeight);
  gableShape.closePath();
  const gableGeometry = new THREE.ExtrudeGeometry(gableShape, {
    depth: WALL_THICKNESS,
    bevelEnabled: false
  });
  gableGeometry.translate(0, 0, -WALL_THICKNESS / 2);
  gableGeometry.rotateY(Math.PI / 2);

  [1, -1].forEach((gableSign) => {
    const gableMesh = new THREE.Mesh(gableGeometry, wallMaterial);
    gableMesh.name = gableSign > 0 ? 'GableRight' : 'GableLeft';
    gableMesh.position.set(gableSign * (HALF_GRID + WALL_THICKNESS / 2), WALL_HEIGHT, 0);
    roofGroup.add(gableMesh);
  });

  return roofGroup;
}

// Window layout shared by all walls (local y, floor at 0)
const WINDOW_Y_MIN = 2.8;
const WINDOW_Y_MAX = 6.6;
const WINDOW_FRAME_THICKNESS = 0.16;
const WINDOW_FRAME_EXTRA_DEPTH = 0.08;
const WINDOW_GLASS_DEPTH = 0.04;
const WALL_EPSILON = 1e-6;

function makeWindowOpening(start, end) {
  return { start, end, yMin: WINDOW_Y_MIN, yMax: WINDOW_Y_MAX };
}

// Checks openings against wall bounds, wall height and each other
function validateWallOpenings(wallName, uMin, uMax, cutouts) {
  if (WALL_HEIGHT > ROOF_BASE_Y) {
    throw new Error(`${wallName}: WALL_HEIGHT exceeds ROOF_BASE_Y`);
  }

  const minWindowSize = WINDOW_FRAME_THICKNESS * 4;
  cutouts.forEach((cutout, cutoutIndex) => {
    const label = `${wallName} opening ${cutoutIndex + 1}`;
    if (!(cutout.start < cutout.end)) {
      throw new Error(`${label}: start must be less than end`);
    }
    if (cutout.start < uMin - WALL_EPSILON || cutout.end > uMax + WALL_EPSILON) {
      throw new Error(`${label}: outside wall range [${uMin}, ${uMax}]`);
    }
    if (cutout.yMin < 0 || !(cutout.yMin < cutout.yMax)) {
      throw new Error(`${label}: invalid vertical range`);
    }
    if (WALL_HEIGHT - cutout.yMax <= WALL_EPSILON) {
      throw new Error(`${label}: upper wall height must stay positive`);
    }
    if (
      cutout.kind === 'window' &&
      (cutout.end - cutout.start < minWindowSize || cutout.yMax - cutout.yMin < minWindowSize)
    ) {
      throw new Error(`${label}: window too small for its frame`);
    }
  });

  for (let cutoutIndex = 1; cutoutIndex < cutouts.length; cutoutIndex++) {
    if (cutouts[cutoutIndex].start < cutouts[cutoutIndex - 1].end - WALL_EPSILON) {
      throw new Error(`${wallName}: openings ${cutoutIndex} and ${cutoutIndex + 1} overlap`);
    }
  }
}

// Builds one wall from non-overlapping boxes around its openings, with a 2x2 window in each window opening.
// axis 'x': wall runs along x at z = fixedPos. axis 'z': wall runs along z at x = fixedPos.
// windows: [{ start, end, yMin, yMax }], door: { start, end, height } (wall-axis units)
function buildSegmentedWallWithWindows({
  name,
  axis,
  fixedPos,
  uMin,
  uMax,
  windows = [],
  door = null,
  wallMaterial,
  wallInteriorMaterial,
  wallExteriorMaterial,
  frameMaterial,
  glassMaterial
}) {
  const wallGroup = new THREE.Group();
  wallGroup.name = name;

  const cutouts = windows.map((windowSpec) => ({ ...windowSpec, kind: 'window' }));
  if (door) {
    cutouts.push({ start: door.start, end: door.end, yMin: 0, yMax: door.height, kind: 'door' });
  }
  cutouts.sort((first, second) => first.start - second.start);
  validateWallOpenings(name, uMin, uMax, cutouts);

  // Box spanning uA..uB along the wall and y0..y1, centered on the wall line
  function addBox(parent, meshName, material, uA, uB, y0, y1, depth) {
    const along = uB - uA;
    const height = y1 - y0;
    if (along <= WALL_EPSILON || height <= WALL_EPSILON) return;

    const boxGeometry =
      axis === 'x'
        ? new THREE.BoxGeometry(along, height, depth)
        : new THREE.BoxGeometry(depth, height, along);

    let meshMaterial = material;

    if (material === wallMaterial) {
      const faceMaterials = [
        wallMaterial, // Right (+X)
        wallMaterial, // Left (-X)
        wallMaterial, // Top
        wallMaterial, // Bottom
        wallMaterial, // Front (+Z)
        wallMaterial  // Back (-Z)
      ];

      if (axis === 'x') {
        if (fixedPos < 0) {
          faceMaterials[4] = wallInteriorMaterial;
          faceMaterials[5] = wallExteriorMaterial;
        } else {
          faceMaterials[4] = wallExteriorMaterial;
          faceMaterials[5] = wallInteriorMaterial;
        }
      } else {
        if (fixedPos < 0) {
          faceMaterials[0] = wallInteriorMaterial;
          faceMaterials[1] = wallExteriorMaterial;
        } else {
          faceMaterials[0] = wallExteriorMaterial;
          faceMaterials[1] = wallInteriorMaterial;
        }
      }

      meshMaterial = faceMaterials;
    }

    const boxMesh = new THREE.Mesh(boxGeometry, meshMaterial);

    const alongCenter = (uA + uB) / 2;
    const heightCenter = (y0 + y1) / 2;
    if (axis === 'x') {
      boxMesh.position.set(alongCenter, heightCenter, fixedPos);
    } else {
      boxMesh.position.set(fixedPos, heightCenter, alongCenter);
    }
    boxMesh.name = meshName;
    parent.add(boxMesh);
  }

  // 2x2 framed window: outer frame, center mullion, center transom, glass
  function addWindow(windowId, opening) {
    const windowGroup = new THREE.Group();
    windowGroup.name = windowId;

    const frameThickness = WINDOW_FRAME_THICKNESS;
    const frameDepth = WALL_THICKNESS + WINDOW_FRAME_EXTRA_DEPTH;
    const { start, end, yMin, yMax } = opening;
    const innerStart = start + frameThickness;
    const innerEnd = end - frameThickness;
    const innerYMin = yMin + frameThickness;
    const innerYMax = yMax - frameThickness;
    const centerU = (start + end) / 2;
    const centerY = (yMin + yMax) / 2;
    const halfFrame = frameThickness / 2;

    addBox(windowGroup, `${windowId}FrameBottom`, frameMaterial, start, end, yMin, innerYMin, frameDepth);
    addBox(windowGroup, `${windowId}FrameTop`, frameMaterial, start, end, innerYMax, yMax, frameDepth);
    addBox(windowGroup, `${windowId}FrameStart`, frameMaterial, start, innerStart, innerYMin, innerYMax, frameDepth);
    addBox(windowGroup, `${windowId}FrameEnd`, frameMaterial, innerEnd, end, innerYMin, innerYMax, frameDepth);

    // Transom is slightly shallower than the mullion so crossing faces do not z-fight
    addBox(windowGroup, `${windowId}Mullion`, frameMaterial, centerU - halfFrame, centerU + halfFrame, innerYMin, innerYMax, frameDepth);
    addBox(windowGroup, `${windowId}Transom`, frameMaterial, innerStart, innerEnd, centerY - halfFrame, centerY + halfFrame, frameDepth - 0.02);

    addBox(windowGroup, `${windowId}Glass`, glassMaterial, innerStart, innerEnd, innerYMin, innerYMax, WINDOW_GLASS_DEPTH);

    wallGroup.add(windowGroup);
  }

  // Slice the wall in order: full-height spans, then lower/upper pieces per opening
  let cursor = uMin;
  let segmentCount = 0;
  let windowCount = 0;

  cutouts.forEach((cutout) => {
    if (cutout.start - cursor > WALL_EPSILON) {
      segmentCount += 1;
      addBox(wallGroup, `${name}Segment${segmentCount}`, wallMaterial, cursor, cutout.start, 0, WALL_HEIGHT, WALL_THICKNESS);
    }

    const prefix = cutout.kind === 'door' ? `${name}Door` : `${name}Window${windowCount + 1}`;
    addBox(wallGroup, `${prefix}Lower`, wallMaterial, cutout.start, cutout.end, 0, cutout.yMin, WALL_THICKNESS);
    addBox(wallGroup, `${prefix}Upper`, wallMaterial, cutout.start, cutout.end, cutout.yMax, WALL_HEIGHT, WALL_THICKNESS);

    if (cutout.kind === 'window') {
      windowCount += 1;
      addWindow(`${name}Window${windowCount}`, cutout);
    }
    cursor = cutout.end;
  });

  if (uMax - cursor > WALL_EPSILON) {
    segmentCount += 1;
    addBox(wallGroup, `${name}Segment${segmentCount}`, wallMaterial, cursor, uMax, 0, WALL_HEIGHT, WALL_THICKNESS);
  }

  return wallGroup;
}

// Second doorway on the left wall (u = world z). Change these two values to slide it along the wall.
const SIDE_DOOR_Z_MIN = 0.0;
const SIDE_DOOR_Z_MAX = 5.0;

// Shared by both doorways
const DOOR_HEIGHT = 5.8;
const DOOR_FRAME_THICKNESS = 0.16;

// Wooden left / right / top frame. axis and fixedPos match the wall the door is cut into.
function addDoorFrame({ wallGroup, namePrefix, axis, fixedPos, start, end, material }) {
  const depth = WALL_THICKNESS + 0.08;

  function addPiece(meshName, along, height, alongCenter, heightCenter) {
    const geometry =
      axis === 'x'
        ? new THREE.BoxGeometry(along, height, depth)
        : new THREE.BoxGeometry(depth, height, along);
    const mesh = new THREE.Mesh(geometry, material);
    if (axis === 'x') {
      mesh.position.set(alongCenter, heightCenter, fixedPos);
    } else {
      mesh.position.set(fixedPos, heightCenter, alongCenter);
    }
    mesh.name = `${namePrefix}${meshName}`;
    wallGroup.add(mesh);
  }

  const half = DOOR_FRAME_THICKNESS / 2;
  addPiece('LeftFrame', DOOR_FRAME_THICKNESS, DOOR_HEIGHT, start + half, DOOR_HEIGHT / 2);
  addPiece('RightFrame', DOOR_FRAME_THICKNESS, DOOR_HEIGHT, end - half, DOOR_HEIGHT / 2);
  addPiece('TopFrame', end - start, DOOR_FRAME_THICKNESS, (start + end) / 2, DOOR_HEIGHT - half);
}

// Cánh cửa gỗ + tay nắm
function addDoorLeaf({ wallGroup, namePrefix, axis, fixedPos, start, end, material }) {
  const width = end - start - DOOR_FRAME_THICKNESS * 2;
  const height = DOOR_HEIGHT - DOOR_FRAME_THICKNESS;
  const leafDepth = 0.12;
  const center = (start + end) / 2;

  const doorGroup = new THREE.Group();
  doorGroup.name = `${namePrefix}Leaf`;

  const panel = new THREE.Mesh(
    axis === 'x'
      ? new THREE.BoxGeometry(width, height, leafDepth)
      : new THREE.BoxGeometry(leafDepth, height, width),
    material
  );
  panel.position.set(
    axis === 'x' ? center : fixedPos,
    height / 2,
    axis === 'x' ? fixedPos : center
  );
  doorGroup.add(panel);

  const handleMat = new THREE.MeshStandardMaterial({
    color: 0xc89d6c,
    roughness: 0.35,
    metalness: 0.7
  });

  const knobRadius = 0.11;
  const knobGeometry = new THREE.SphereGeometry(knobRadius, 12, 10);
  const knobOffset = width * 0.35;
  const sideOffset = leafDepth / 2 + knobRadius * 0.75;

  [-1, 1].forEach((sideSign) => {
    const knob = new THREE.Mesh(knobGeometry, handleMat);
    knob.name = `${namePrefix}Knob${sideSign > 0 ? 'Front' : 'Back'}`;
    knob.position.set(
      axis === 'x' ? center + knobOffset : fixedPos + sideSign * sideOffset,
      height * 0.48,
      axis === 'x' ? fixedPos + sideSign * sideOffset : center + knobOffset
    );
    doorGroup.add(knob);
  });

  wallGroup.add(doorGroup);
}


function createWoodFloorTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;

  const ctx = canvas.getContext('2d');

  const rowCount = 24;
  const rowHeight = canvas.height / rowCount;

  // Wooden background
  ctx.fillStyle = '#b88759';
  ctx.fillRect(0, 0, 1024, 1024);

  for (let row = 0; row < rowCount; row++) {
    const y = row * rowHeight;
    const offset = row % 2 === 0 ? 0 : 110;

    let x = -offset;

    while (x < 1024) {
      const width = 230 + Math.random() * 130;

      // Slight color variation
      const colors = [
        '#c99b6b',
        '#b9895c',
        '#c29465',
        '#ae7d53',
        '#d0a476'
      ];

      ctx.fillStyle = colors[
        Math.floor(Math.random() * colors.length)
      ];

      ctx.fillRect(x + 1, y + 1, width - 2, rowHeight - 2);

      // Wood grain
      for (let i = 0; i < 9; i++) {
        const grainY = y + Math.random() * rowHeight;

        ctx.beginPath();
        ctx.moveTo(x + 8, grainY);

        ctx.bezierCurveTo(
          x + width * 0.3,
          grainY - 3,
          x + width * 0.7,
          grainY + 3,
          x + width - 8,
          grainY
        );

        ctx.strokeStyle = 'rgba(85, 49, 25, 0.13)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      x += width;
    }
  }

  // Dark seams between wooden planks
  ctx.strokeStyle = 'rgba(65, 42, 25, 0.35)';
  ctx.lineWidth = 3;

  for (let row = 0; row <= rowCount; row++) {
    ctx.beginPath();
    ctx.moveTo(0, row * rowHeight);
    ctx.lineTo(1024, row * rowHeight);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);

  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;

  return texture;
}

function createPlasterTexture(baseColor) {
  const canvas = document.createElement('canvas');

  canvas.width = 512;
  canvas.height = 512;

  const ctx = canvas.getContext('2d');

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 512, 512);

  // Fine plaster surface details
  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;

    const size = Math.random() * 2 + 0.5;

    ctx.fillStyle = Math.random() > 0.5
      ? 'rgba(255,255,255,0.10)'
      : 'rgba(90,65,45,0.07)';

    ctx.fillRect(x, y, size, size);
  }

  const texture = new THREE.CanvasTexture(canvas);

  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;

  return texture;
}

export function createCafeEnvironment() {
  // Everything in this group uses local y = 0 as the cafe floor
  const cafeGroup = new THREE.Group();
  cafeGroup.name = 'CafeEnvironment';

  // Inner wooden cafe floor (top face at local y = 0.01, above the snow plane)
  const innerFloorGeometry = new THREE.BoxGeometry(GRID_SIZE, 0.01, GRID_SIZE);
  const innerFloorMaterial = new THREE.MeshStandardMaterial({
    map: createWoodFloorTexture(),
    roughness: 0.9,
    metalness: 0.0
  });
  const innerFloorMesh = new THREE.Mesh(innerFloorGeometry, innerFloorMaterial);
  innerFloorMesh.position.y = 0.005;
  innerFloorMesh.name = 'InnerWoodFloor';
  cafeGroup.add(innerFloorMesh);

  // Optional grid helper (hidden by default)
  const gridHelper = new THREE.GridHelper(60, 30);
  gridHelper.position.y = 0.012;
  gridHelper.name = 'GridHelper';
  gridHelper.visible = false;
  cafeGroup.add(gridHelper);

  // Wall group and shared dimensions
  const wallsGroup = new THREE.Group();
  wallsGroup.name = 'CafeWalls';

  const wallThickness = WALL_THICKNESS;
  const halfGrid = HALF_GRID;

  // Interior wall: warm cream plaster
  const wallInteriorMaterial = new THREE.MeshStandardMaterial({
    map: createPlasterTexture('#eadcc8'),
    roughness: 0.95,
    metalness: 0.0
  });

  // Exterior wall: warm beige plaster
  const wallExteriorMaterial = new THREE.MeshStandardMaterial({
    map: createPlasterTexture('#c9a58a'),
    roughness: 0.95,
    metalness: 0.0
  });

  // Default wall material for roof gable
  const wallMaterial = wallInteriorMaterial;

  // Shared window materials
  const frameMaterial = new THREE.MeshStandardMaterial({
    color: 0x6b4f3b,
    roughness: 0.6,
    metalness: 0.05
  });

  const glassMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xc5e6f7,
    transparent: true,
    opacity: 0.22,
    roughness: 0.08,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    depthWrite: false,
    side: THREE.DoubleSide
  });

  const wallBuildBase = { wallMaterial, wallInteriorMaterial, wallExteriorMaterial, frameMaterial, glassMaterial };

  // Back and front walls run past the corners; left and right walls fit between them
  const outerMin = -halfGrid - wallThickness;
  const outerMax = halfGrid + wallThickness;

  // Back wall (Zones 1 & 2): left side stays clear for the bar counter
  wallsGroup.add(
    buildSegmentedWallWithWindows({
      ...wallBuildBase,
      name: 'BackWall',
      axis: 'x',
      fixedPos: -halfGrid - wallThickness / 2,
      uMin: outerMin,
      uMax: outerMax,
      windows: [makeWindowOpening(8.0, 13.5)]
    })
  );

  // Left wall (Zones 1 & 3): window plus the second doorway
  const leftWallXPos = -halfGrid - wallThickness / 2;
  const leftWallGroup = buildSegmentedWallWithWindows({
    ...wallBuildBase,
    name: 'LeftWall',
    axis: 'z',
    fixedPos: leftWallXPos,
    uMin: -halfGrid,
    uMax: halfGrid,
    windows: [makeWindowOpening(5.5, 12.5)],
    door: { start: SIDE_DOOR_Z_MIN, end: SIDE_DOOR_Z_MAX, height: DOOR_HEIGHT }
  });
  addDoorFrame({
    wallGroup: leftWallGroup,
    namePrefix: 'SideDoor',
    axis: 'z',
    fixedPos: leftWallXPos,
    start: SIDE_DOOR_Z_MIN,
    end: SIDE_DOOR_Z_MAX,
    material: frameMaterial
  });
  addDoorLeaf({
    wallGroup: leftWallGroup,
    namePrefix: 'SideDoor',
    axis: 'z',
    fixedPos: leftWallXPos,
    start: SIDE_DOOR_Z_MIN,
    end: SIDE_DOOR_Z_MAX,
    material: frameMaterial
  });
  wallsGroup.add(leftWallGroup);

  // Right wall (Zones 2 & 4)
  wallsGroup.add(
    buildSegmentedWallWithWindows({
      ...wallBuildBase,
      name: 'RightWall',
      axis: 'z',
      fixedPos: halfGrid + wallThickness / 2,
      uMin: -halfGrid,
      uMax: halfGrid,
      windows: [makeWindowOpening(-12.5, -5.5), makeWindowOpening(5.5, 12.5)]
    })
  );

  // Front wall (Zones 3 & 4): doorway plus windows in the remaining spans
  const frontWallZPos = halfGrid + wallThickness / 2;
  const doorXMin = 3.0;
  const doorXMax = 8.0;

  const frontWallGroup = buildSegmentedWallWithWindows({
    ...wallBuildBase,
    name: 'FrontWall',
    axis: 'x',
    fixedPos: frontWallZPos,
    uMin: outerMin,
    uMax: outerMax,
    windows: [makeWindowOpening(-12.5, -4.5), makeWindowOpening(10.0, 13.8)],
    door: { start: doorXMin, end: doorXMax, height: DOOR_HEIGHT }
  });
  frontWallGroup.name = 'FrontWallGroup';

  // Wooden door frame + door leaf
  addDoorFrame({
    wallGroup: frontWallGroup,
    namePrefix: 'Door',
    axis: 'x',
    fixedPos: frontWallZPos,
    start: doorXMin,
    end: doorXMax,
    material: frameMaterial
  });
  addDoorLeaf({
    wallGroup: frontWallGroup,
    namePrefix: 'Door',
    axis: 'x',
    fixedPos: frontWallZPos,
    start: doorXMin,
    end: doorXMax,
    material: frameMaterial
  });

  wallsGroup.add(frontWallGroup);
  cafeGroup.add(wallsGroup);

  // Roof with snow cap
  cafeGroup.add(createCafeRoof(wallMaterial));

  // Elements (tree, props, etc.)
  cafeGroup.add(createCafeElements());
  cafeGroup.add(createCafeLights());

  // Lower the whole cafe so its floor sits on the snow level
  cafeGroup.position.y = SNOW_LEVEL_Y;

  return cafeGroup;
}

// Scene, camera, renderer
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b1226);

const camera = new THREE.PerspectiveCamera(
  60,
  window.innerWidth / window.innerHeight,
  0.05, // smaller near plane so very close zooms do not clip into walls and furniture
  300
);
camera.position.set(28, 22, 38);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);

// Camera mode panel
const cameraPanel = document.createElement('div');

cameraPanel.style.cssText = `
  position: fixed;
  top: 20px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  gap: 10px;
  z-index: 1000;
`;

document.body.appendChild(cameraPanel);

const cameraModes = [
  { id: 'overview', label: 'Toàn cảnh' },
  { id: 'free', label: 'Xoay tự do' },
  { id: 'follow', label: 'Theo robot' }
];

const cameraButtons = {};

cameraModes.forEach((mode) => {
  const button = document.createElement('button');

  button.textContent = mode.label;

  button.style.cssText = `
    padding: 10px 18px;
    border: none;
    border-radius: 8px;
    background: #34495e;
    color: white;
    font-size: 14px;
    cursor: pointer;
  `;

  button.addEventListener('click', () => {
    setCameraMode(mode.id);
  });

  cameraPanel.appendChild(button);
  cameraButtons[mode.id] = button;
});

const controls = new OrbitControls(camera, renderer.domElement);

controls.target.set(0, -6, 0);

controls.enableDamping = true;
controls.dampingFactor = 0.08;

// Mouse controls
controls.enablePan = true;

controls.mouseButtons = {
  LEFT: THREE.MOUSE.ROTATE,
  MIDDLE: THREE.MOUSE.PAN,
  RIGHT: THREE.MOUSE.PAN
};

// ==============================
// CAMERA MODES
// ==============================

let cameraMode = 'overview';

const overviewPosition = new THREE.Vector3(65, 45, 75);
const overviewTarget = new THREE.Vector3(0, -5, 0);

const followOffset = new THREE.Vector3(8, 6, 10);

function setCameraMode(mode) {
  cameraMode = mode;

  controls.enabled = mode === 'free';

  if (mode === 'overview') {
    camera.position.copy(overviewPosition);
    controls.target.copy(overviewTarget);
  }

  if (mode === 'free') {
    // Giữ nguyên góc camera hiện tại
  }

  if (mode === 'follow') {
    // Camera được cập nhật trong animate()
  }

  controls.update();

  Object.entries(cameraButtons).forEach(([id, button]) => {
    button.style.background = id === mode ? '#e67e22' : '#34495e';
  });
}

// Zoom: get much closer, and zoom toward the cursor so any corner of the cafe can be inspected
controls.minDistance = 1.5;
controls.maxDistance = 150;
controls.zoomSpeed = 1.4;
controls.zoomToCursor = true;

// Rotate: full freedom, including looking up from the floor and straight down from above
controls.enableRotate = true;
controls.rotateSpeed = 1.0;
controls.minPolarAngle = 0;
controls.maxPolarAngle = Math.PI;
controls.minAzimuthAngle = -Infinity;
controls.maxAzimuthAngle = Infinity;

// Pan: right mouse drag / two-finger drag, plus arrow keys; moves parallel to the screen
controls.enablePan = true;
controls.screenSpacePanning = true;
controls.panSpeed = 1.2;
controls.keyPanSpeed = 20;
controls.listenToKeyEvents(window);

// Keep the orbit target inside a loose box around the globe so the view cannot get lost
const CONTROLS_TARGET_LIMIT = { xz: 40, yMin: -40, yMax: 30 };
controls.addEventListener('change', () => {
  const orbitTarget = controls.target;
  const clampedX = THREE.MathUtils.clamp(orbitTarget.x, -CONTROLS_TARGET_LIMIT.xz, CONTROLS_TARGET_LIMIT.xz);
  const clampedY = THREE.MathUtils.clamp(orbitTarget.y, CONTROLS_TARGET_LIMIT.yMin, CONTROLS_TARGET_LIMIT.yMax);
  const clampedZ = THREE.MathUtils.clamp(orbitTarget.z, -CONTROLS_TARGET_LIMIT.xz, CONTROLS_TARGET_LIMIT.xz);
  if (clampedX !== orbitTarget.x || clampedY !== orbitTarget.y || clampedZ !== orbitTarget.z) {
    orbitTarget.set(clampedX, clampedY, clampedZ);
  }
});
controls.update();

// Lighting
scene.add(new THREE.AmbientLight(0xffffff, 0.8));

const directionalLight = new THREE.DirectionalLight(0xffffff, 1);
directionalLight.position.set(5, 10, 5);
scene.add(directionalLight);

// Globe parts (world space)
const snowGlobeGroup = new THREE.Group();
snowGlobeGroup.name = 'SnowGlobe';
snowGlobeGroup.add(createSnowBaseMesh());
snowGlobeGroup.add(createGlassDomeGroup());
snowGlobeGroup.add(createPedestalMesh());
scene.add(snowGlobeGroup);

const dayBackground = new THREE.Color(0x87ceeb);
const nightBackground = new THREE.Color(0x10182f);

scene.background.copy(dayBackground);

const hemisphereLight = new THREE.HemisphereLight(0xffffff, 0x8d9b72, 1.2);
scene.add(hemisphereLight);

// Day / Night configuration
let dayNightFactor = 0;
let targetTime = 0;
let autoCycleTime = 0;

let autoMode = true;

const TRANSITION_SPEED = 0.15;
const AUTO_CYCLE_SPEED = 0.025;

// Update day/night lighting
function updateDayNight(delta) {
  // Automatic day/night cycle
  if (autoMode) {
    autoCycleTime = (autoCycleTime + AUTO_CYCLE_SPEED * delta) % 2;

    targetTime = autoCycleTime <= 1 ? autoCycleTime : 2 - autoCycleTime;
  }

  // Smooth transition
  const transitionFactor = 1 - Math.exp(-TRANSITION_SPEED * delta * 60);

  dayNightFactor = THREE.MathUtils.lerp(dayNightFactor, targetTime, transitionFactor);

  const t = dayNightFactor;

  // Background
  scene.background.copy(dayBackground).lerp(nightBackground, t);

  // Hemisphere Light
  hemisphereLight.color.set(0xffffff).lerp(new THREE.Color(0x25365f), t);

  hemisphereLight.groundColor.set(0x8d9b72).lerp(new THREE.Color(0x171b2c), t);

  hemisphereLight.intensity = THREE.MathUtils.lerp(1.2, 0.25, t);

  // Directional Light
  directionalLight.color.set(0xffffff).lerp(new THREE.Color(0x879acb), t);

  directionalLight.intensity = THREE.MathUtils.lerp(1.5, 0.15, t);

  // Warm cafe light
  cafeNightLight.intensity = THREE.MathUtils.lerp(0, 2, t);

  // Christmas tree light
  setCafeElementsNightMode(t);
}

// Create Day/Night control panel
const controlPanel = document.createElement('div');

controlPanel.style.position = 'fixed';
controlPanel.style.top = '20px';
controlPanel.style.left = '20px';
controlPanel.style.zIndex = '1000';
controlPanel.style.display = 'flex';
controlPanel.style.gap = '10px';

document.body.appendChild(controlPanel);

// Manual Day/Night button
const toggleButton = document.createElement('button');

toggleButton.textContent = 'Switch to Night';

toggleButton.onclick = () => {
  // Pause automatic mode
  autoMode = false;

  // Toggle target state
  targetTime = dayNightFactor < 0.5 ? 1 : 0;

  updateButtonText();
};

controlPanel.appendChild(toggleButton);

// Automatic mode button
const autoButton = document.createElement('button');

autoButton.textContent = 'Enable Auto Mode';

autoButton.onclick = () => {
  autoMode = !autoMode;

  // Start automatic cycle from current state
  if (autoMode) {
    autoCycleTime = dayNightFactor <= 1 ? dayNightFactor : 2 - dayNightFactor;
  }

  autoButton.textContent = autoMode ? 'Disable Auto Mode' : 'Enable Auto Mode';
};

controlPanel.appendChild(autoButton);

// Update button text
function updateButtonText() {
  toggleButton.textContent = dayNightFactor < 0.5 ? 'Switch to Night' : 'Switch to Day';
}

const cafeNightLight = new THREE.PointLight(0xffb45c, 0, 12);

cafeNightLight.position.set(0, 2, 0);
scene.add(cafeNightLight);

// Cafe
const cafeGroup = createCafeEnvironment();
scene.add(cafeGroup);

// Create robot
const robot = createCafeRobot();

cafeGroup.add(robot.group);

// Demo robot movement
runDemoLoop(robot);

// Snow particles: local y = 0 is the snow level, so shift the group down to match
const snowSystem = createSnowSystem();
snowSystem.snowGroup.position.y = SNOW_LEVEL_Y;
scene.add(snowSystem.snowGroup);

// Resize handling
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
});

// Single animation loop
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);

  const delta = Math.min(clock.getDelta(), 0.05);

  // Update robot
  robot.update(delta);

  // Follow robot camera
  if (cameraMode === 'follow') {
    const robotPosition = new THREE.Vector3();

    robot.group.getWorldPosition(robotPosition);

    const desiredPosition = robotPosition.clone().add(followOffset);

    camera.position.lerp(desiredPosition, 0.08);

    controls.target.lerp(robotPosition, 0.08);
  }
  // Update Day/Night system
  updateDayNight(delta);

  // Update snowfall
  snowSystem.update(delta);

  // Update camera controls
  controls.update();

  // Update UI
  updateButtonText();

  // Render scene
  renderer.render(scene, camera);
}

setCameraMode('overview');
animate();
