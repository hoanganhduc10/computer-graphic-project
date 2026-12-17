<<<<<<< HEAD
=======
import { createSnowSystem } from './cafeSnow.js';
import { createCafeElements, setCafeElementsNightMode } from './cafeElements.js';
>>>>>>> origin/vu
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createSnowSystem } from './cafeSnow.js';
import { createCafeElements } from './cafeElements.js';

export const GRID_SIZE = 30;

// Placeholder 30x30 layout: 1 = occupied cell, 0 = free cell
function buildCafeMap() {
  const mapRows = Array.from({ length: GRID_SIZE }, () => new Array(GRID_SIZE).fill(0));

  // Bar counter block along the back wall
  for (let rowIndex = 0; rowIndex < 3; rowIndex++) {
    for (let columnIndex = 0; columnIndex < 12; columnIndex++) {
      mapRows[rowIndex][columnIndex] = 1;
    }
  }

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

// Chimney constants
const CHIMNEY_X = -7.0;
const CHIMNEY_Z = -8.0;
const CHIMNEY_SIZE = 2.0;
const CHIMNEY_BOTTOM_Y = 15.5;
const CHIMNEY_TOP_Y = 21.0;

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

// Pitched roof with snow cap, gable ends and brick chimney (local space)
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

  // Brick chimney, base starts below the slope so there is no gap
  const chimneyHeight = CHIMNEY_TOP_Y - CHIMNEY_BOTTOM_Y;
  const chimneyMaterial = new THREE.MeshStandardMaterial({
    color: 0x9c4a35,
    roughness: 0.9,
    metalness: 0.0,
    flatShading: true
  });
  const chimneyMesh = new THREE.Mesh(
    new THREE.BoxGeometry(CHIMNEY_SIZE, chimneyHeight, CHIMNEY_SIZE),
    chimneyMaterial
  );
  chimneyMesh.name = 'ChimneyBody';
  chimneyMesh.position.set(CHIMNEY_X, CHIMNEY_BOTTOM_Y + chimneyHeight / 2, CHIMNEY_Z);
  roofGroup.add(chimneyMesh);

  // Darker brick bands for a low-poly brick look
  const bandMaterial = new THREE.MeshStandardMaterial({
    color: 0x7d3a29,
    roughness: 0.9,
    metalness: 0.0,
    flatShading: true
  });
  for (let bandIndex = 0; bandIndex < 4; bandIndex++) {
    const bandMesh = new THREE.Mesh(
      new THREE.BoxGeometry(CHIMNEY_SIZE + 0.06, 0.12, CHIMNEY_SIZE + 0.06),
      bandMaterial
    );
    bandMesh.name = `ChimneyBand${bandIndex + 1}`;
    bandMesh.position.set(CHIMNEY_X, CHIMNEY_TOP_Y - 0.8 - bandIndex * 0.9, CHIMNEY_Z);
    roofGroup.add(bandMesh);
  }
  return roofGroup;
}

export function createCafeEnvironment() {
  // Everything in this group uses local y = 0 as the cafe floor
  const cafeGroup = new THREE.Group();
  cafeGroup.name = 'CafeEnvironment';

  // Inner wooden cafe floor (top face at local y = 0.01, above the snow plane)
  const innerFloorGeometry = new THREE.BoxGeometry(GRID_SIZE, 0.01, GRID_SIZE);
  const innerFloorMaterial = new THREE.MeshStandardMaterial({
    color: 0xc89d6c,
    roughness: 0.65,
    metalness: 0.05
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

  const wallHeight = WALL_HEIGHT;
  const wallThickness = WALL_THICKNESS;
  const halfGrid = HALF_GRID;

  const wallMaterial = new THREE.MeshStandardMaterial({
    color: 0xd49a6a,
    roughness: 0.85,
    metalness: 0.0
  });

  // Back wall
  const backWallGeometry = new THREE.BoxGeometry(GRID_SIZE + wallThickness * 2, wallHeight, wallThickness);
  const backWallMesh = new THREE.Mesh(backWallGeometry, wallMaterial);
  backWallMesh.position.set(0, wallHeight / 2, -halfGrid - wallThickness / 2);
  backWallMesh.name = 'BackWall';
  wallsGroup.add(backWallMesh);

  // Left wall (with window opening)
  const leftWallGroup = new THREE.Group();
  leftWallGroup.name = 'LeftWallGroup';

  const windowZMin = -4.5;
  const windowZMax = 4.5;
  const windowYMin = 2.6;
  const windowYMax = 6.2;
  const wallXPos = -halfGrid - wallThickness / 2;

  // Lower wall below window
  const lowerWallGeo = new THREE.BoxGeometry(wallThickness, windowYMin, GRID_SIZE);
  const lowerWallMesh = new THREE.Mesh(lowerWallGeo, wallMaterial);
  lowerWallMesh.position.set(wallXPos, windowYMin / 2, 0);
  lowerWallMesh.name = 'LeftWallLower';
  leftWallGroup.add(lowerWallMesh);

  // Upper wall above window
  const upperWallHeight = wallHeight - windowYMax;
  const upperWallGeo = new THREE.BoxGeometry(wallThickness, upperWallHeight, GRID_SIZE);
  const upperWallMesh = new THREE.Mesh(upperWallGeo, wallMaterial);
  upperWallMesh.position.set(wallXPos, windowYMax + upperWallHeight / 2, 0);
  upperWallMesh.name = 'LeftWallUpper';
  leftWallGroup.add(upperWallMesh);

  // Rear and front side segments at window height
  const windowHeight = windowYMax - windowYMin;
  const rearDepth = windowZMin - (-halfGrid);
  const rearCenterZ = -halfGrid + rearDepth / 2;
  const rearWallGeo = new THREE.BoxGeometry(wallThickness, windowHeight, rearDepth);
  const rearWallMesh = new THREE.Mesh(rearWallGeo, wallMaterial);
  rearWallMesh.position.set(wallXPos, windowYMin + windowHeight / 2, rearCenterZ);
  rearWallMesh.name = 'LeftWallRear';
  leftWallGroup.add(rearWallMesh);

  const frontDepth = halfGrid - windowZMax;
  const frontCenterZ = windowZMax + frontDepth / 2;
  const frontWallGeo = new THREE.BoxGeometry(wallThickness, windowHeight, frontDepth);
  const frontWallMesh = new THREE.Mesh(frontWallGeo, wallMaterial);
  frontWallMesh.position.set(wallXPos, windowYMin + windowHeight / 2, frontCenterZ);
  frontWallMesh.name = 'LeftWallFront';
  leftWallGroup.add(frontWallMesh);

  // Window frame and glass
  const windowWidth = windowZMax - windowZMin;
  const windowCenterZ = (windowZMin + windowZMax) / 2;
  const windowCenterY = (windowYMin + windowYMax) / 2;
  const frameThickness = 0.16;

  const frameMaterial = new THREE.MeshStandardMaterial({
    color: 0x6b4f3b,
    roughness: 0.6,
    metalness: 0.05
  });

  const horizFrameGeo = new THREE.BoxGeometry(wallThickness + 0.08, frameThickness, windowWidth);
  const topFrameMesh = new THREE.Mesh(horizFrameGeo, frameMaterial);
  topFrameMesh.position.set(wallXPos, windowYMax - frameThickness / 2, windowCenterZ);
  topFrameMesh.name = 'WindowTopFrame';
  leftWallGroup.add(topFrameMesh);

  const bottomFrameMesh = new THREE.Mesh(horizFrameGeo, frameMaterial);
  bottomFrameMesh.position.set(wallXPos, windowYMin + frameThickness / 2, windowCenterZ);
  bottomFrameMesh.name = 'WindowBottomFrame';
  leftWallGroup.add(bottomFrameMesh);

  const vertFrameGeo = new THREE.BoxGeometry(wallThickness + 0.08, windowHeight, frameThickness);
  const rearFrameMesh = new THREE.Mesh(vertFrameGeo, frameMaterial);
  rearFrameMesh.position.set(wallXPos, windowCenterY, windowZMin + frameThickness / 2);
  rearFrameMesh.name = 'WindowRearFrame';
  leftWallGroup.add(rearFrameMesh);

  const frontFrameMesh = new THREE.Mesh(vertFrameGeo, frameMaterial);
  frontFrameMesh.position.set(wallXPos, windowCenterY, windowZMax - frameThickness / 2);
  frontFrameMesh.name = 'WindowFrontFrame';
  leftWallGroup.add(frontFrameMesh);

  const centerMullionMesh = new THREE.Mesh(vertFrameGeo, frameMaterial);
  centerMullionMesh.position.set(wallXPos, windowCenterY, windowCenterZ);
  centerMullionMesh.name = 'WindowCenterMullion';
  leftWallGroup.add(centerMullionMesh);
  const centerTransomMesh = new THREE.Mesh(horizFrameGeo, frameMaterial);
  centerTransomMesh.position.set(wallXPos, windowCenterY, windowCenterZ);
  centerTransomMesh.name = 'WindowCenterTransom';
  leftWallGroup.add(centerTransomMesh);

  const glassGeo = new THREE.BoxGeometry(0.04, windowHeight - frameThickness * 2, windowWidth - frameThickness * 2);
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x87ceeb,
    transparent: true,
    opacity: 0.35,
    roughness: 0.1,
    metalness: 0.1
  });
  const glassMesh = new THREE.Mesh(glassGeo, glassMat);
  glassMesh.position.set(wallXPos, windowCenterY, windowCenterZ);
  glassMesh.name = 'WindowGlass';
  leftWallGroup.add(glassMesh);

  wallsGroup.add(leftWallGroup);

  // Right wall
  const rightWallGeometry = new THREE.BoxGeometry(wallThickness, wallHeight, GRID_SIZE);
  const rightWallMesh = new THREE.Mesh(rightWallGeometry, wallMaterial);
  rightWallMesh.position.set(halfGrid + wallThickness / 2, wallHeight / 2, 0);
  rightWallMesh.name = 'RightWall';
  wallsGroup.add(rightWallMesh);

  cafeGroup.add(wallsGroup);

  // Front wall (with doorway opening)
  const frontWallGroup = new THREE.Group();
  frontWallGroup.name = 'FrontWallGroup';

  const frontWallZPos = halfGrid + wallThickness / 2;
  const doorXMin = 3.0;
  const doorXMax = 8.0;
  const doorWidth = doorXMax - doorXMin;
  const doorHeight = 5.8;

  // Left segment of front wall
  const frontLeftMinX = -halfGrid - wallThickness;
  const frontLeftWidth = doorXMin - frontLeftMinX;
  const frontLeftGeo = new THREE.BoxGeometry(frontLeftWidth, wallHeight, wallThickness);
  const frontLeftMesh = new THREE.Mesh(frontLeftGeo, wallMaterial);
  frontLeftMesh.position.set(frontLeftMinX + frontLeftWidth / 2, wallHeight / 2, frontWallZPos);
  frontLeftMesh.name = 'FrontWallLeft';
  frontWallGroup.add(frontLeftMesh);

  // Right segment of front wall
  const frontRightMaxX = halfGrid + wallThickness;
  const frontRightWidth = frontRightMaxX - doorXMax;
  const frontRightGeo = new THREE.BoxGeometry(frontRightWidth, wallHeight, wallThickness);
  const frontRightMesh = new THREE.Mesh(frontRightGeo, wallMaterial);
  frontRightMesh.position.set(doorXMax + frontRightWidth / 2, wallHeight / 2, frontWallZPos);
  frontRightMesh.name = 'FrontWallRight';
  frontWallGroup.add(frontRightMesh);

  // Header wall above the doorway
  const doorHeaderHeight = wallHeight - doorHeight;
  const doorHeaderGeo = new THREE.BoxGeometry(doorWidth, doorHeaderHeight, wallThickness);
  const doorHeaderMesh = new THREE.Mesh(doorHeaderGeo, wallMaterial);
  doorHeaderMesh.position.set((doorXMin + doorXMax) / 2, doorHeight + doorHeaderHeight / 2, frontWallZPos);
  doorHeaderMesh.name = 'FrontWallDoorHeader';
  frontWallGroup.add(doorHeaderMesh);

  // Wooden door frame
  const doorFrameThickness = 0.16;
  const doorFrameMat = new THREE.MeshStandardMaterial({
    color: 0x6b4f3b,
    roughness: 0.6,
    metalness: 0.05
  });

  const doorSideFrameGeo = new THREE.BoxGeometry(doorFrameThickness, doorHeight, wallThickness + 0.08);
  const doorLeftFrame = new THREE.Mesh(doorSideFrameGeo, doorFrameMat);
  doorLeftFrame.position.set(doorXMin + doorFrameThickness / 2, doorHeight / 2, frontWallZPos);
  doorLeftFrame.name = 'DoorLeftFrame';
  frontWallGroup.add(doorLeftFrame);

  const doorRightFrame = new THREE.Mesh(doorSideFrameGeo, doorFrameMat);
  doorRightFrame.position.set(doorXMax - doorFrameThickness / 2, doorHeight / 2, frontWallZPos);
  doorRightFrame.name = 'DoorRightFrame';
  frontWallGroup.add(doorRightFrame);

  const doorTopFrameGeo = new THREE.BoxGeometry(doorWidth, doorFrameThickness, wallThickness + 0.08);
  const doorTopFrame = new THREE.Mesh(doorTopFrameGeo, doorFrameMat);
  doorTopFrame.position.set((doorXMin + doorXMax) / 2, doorHeight - doorFrameThickness / 2, frontWallZPos);
  doorTopFrame.name = 'DoorTopFrame';
  frontWallGroup.add(doorTopFrame);

  wallsGroup.add(frontWallGroup);

  // Bar counter along the back wall
  const counterGroup = new THREE.Group();
  counterGroup.name = 'BarCounter';

  const counterWidth = 18.0;
  const counterHeight = 2.2;
  const counterDepth = 2.4;
  const counterTopThickness = 0.16;

  // Counter spans x from -12 to 6, about 1.2 units off the back wall
  const counterX = -3.0;
  const counterZ = -halfGrid + 1.2 + counterDepth / 2;

  const counterBodyMaterial = new THREE.MeshStandardMaterial({
    color: 0x7c5338,
    roughness: 0.7,
    metalness: 0.05
  });

  const counterTopMaterial = new THREE.MeshStandardMaterial({
    color: 0xc89d6c,
    roughness: 0.65,
    metalness: 0.05
  });

  const counterBodyGeo = new THREE.BoxGeometry(counterWidth, counterHeight, counterDepth);
  const counterBodyMesh = new THREE.Mesh(counterBodyGeo, counterBodyMaterial);
  counterBodyMesh.position.set(counterX, counterHeight / 2, counterZ);
  counterBodyMesh.name = 'CounterBase';
  counterGroup.add(counterBodyMesh);

  const counterTopGeo = new THREE.BoxGeometry(
    counterWidth + 0.24,
    counterTopThickness,
    counterDepth + 0.24
  );
  const counterTopMesh = new THREE.Mesh(counterTopGeo, counterTopMaterial);
  counterTopMesh.position.set(
    counterX,
    counterHeight + counterTopThickness / 2,
    counterZ
  );
  counterTopMesh.name = 'CounterTop';
  counterGroup.add(counterTopMesh);

  cafeGroup.add(counterGroup);

  // Roof with snow cap and chimney
  cafeGroup.add(createCafeRoof(wallMaterial));

  // Elements (tree, props, etc.)
  cafeGroup.add(createCafeElements());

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
  0.1,
  300
);
camera.position.set(28, 22, 38);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
<<<<<<< HEAD
controls.target.set(0, -6, 0);
controls.enableDamping = true;
controls.minDistance = 12;
controls.maxDistance = 150;
controls.update();

// Lighting
scene.add(new THREE.AmbientLight(0xffffff, 0.8));

const directionalLight = new THREE.DirectionalLight(0xffffff, 1);
directionalLight.position.set(15, 30, 15);
scene.add(directionalLight);

// Globe parts (world space)
const snowGlobeGroup = new THREE.Group();
snowGlobeGroup.name = 'SnowGlobe';
snowGlobeGroup.add(createSnowBaseMesh());
snowGlobeGroup.add(createGlassDomeGroup());
snowGlobeGroup.add(createPedestalMesh());
scene.add(snowGlobeGroup);

// Cafe (lowered inside the globe)
=======


const dayBackground = new THREE.Color(0x87ceeb);
const nightBackground = new THREE.Color(0x10182f);

scene.background.copy(dayBackground);


const hemisphereLight = new THREE.HemisphereLight(
  0xffffff,
  0x8d9b72,
  1.2
);
scene.add(hemisphereLight);

const directionalLight = new THREE.DirectionalLight(
  0xffffff,
  1.5
);

directionalLight.position.set(5, 10, 5);
scene.add(directionalLight);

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

    targetTime = autoCycleTime <= 1
      ? autoCycleTime
      : 2 - autoCycleTime;
  }

  // Smooth transition
  const transitionFactor = 1 - Math.exp(
    -TRANSITION_SPEED * delta * 60
  );

  dayNightFactor = THREE.MathUtils.lerp(
    dayNightFactor,
    targetTime,
    transitionFactor
  );

  const t = dayNightFactor;

  // Background
  scene.background.copy(dayBackground).lerp(
    nightBackground,
    t
  );

  // Hemisphere Light
  hemisphereLight.color
    .set(0xffffff)
    .lerp(new THREE.Color(0x25365f), t);

  hemisphereLight.groundColor
    .set(0x8d9b72)
    .lerp(new THREE.Color(0x171b2c), t);

  hemisphereLight.intensity = THREE.MathUtils.lerp(
    1.2, 0.25, t
  );

  // Directional Light
  directionalLight.color
    .set(0xffffff)
    .lerp(new THREE.Color(0x879acb), t);

  directionalLight.intensity = THREE.MathUtils.lerp(
    1.5, 0.15, t
  );

  // Warm cafe light
  cafeNightLight.intensity = THREE.MathUtils.lerp(
    0, 2, t
  );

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
    autoCycleTime = dayNightFactor <= 1
      ? dayNightFactor
      : 2 - dayNightFactor;
  }

  autoButton.textContent = autoMode
    ? 'Disable Auto Mode'
    : 'Enable Auto Mode';
};

controlPanel.appendChild(autoButton);

// Update button text
function updateButtonText() {
  toggleButton.textContent =
    dayNightFactor < 0.5
      ? 'Switch to Night'
      : 'Switch to Day';
}

const cafeNightLight = new THREE.PointLight(
  0xffb45c,
  0,
  12
);

cafeNightLight.position.set(0, 2, 0);
scene.add(cafeNightLight);

>>>>>>> origin/vu
scene.add(createCafeEnvironment());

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

<<<<<<< HEAD
  const delta = Math.min(clock.getDelta(), 0.05);

=======
  const delta = clock.getDelta();

  // Update Day/Night system
  updateDayNight(delta);

  // Update snowfall
>>>>>>> origin/vu
  snowSystem.update(delta);

  // Update camera controls
  controls.update();

  // Update UI
  updateButtonText();

  // Render scene
  renderer.render(scene, camera);
}

animate();
