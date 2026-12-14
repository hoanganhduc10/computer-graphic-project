import { createSnowSystem } from './cafeSnow.js';
import { createCafeElements, setCafeElementsNightMode } from './cafeElements.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export const GRID_SIZE = 10;

export const cafeMap = [
  [1, 1, 1, 1, 0, 0, 0, 0, 0, 0],
  [1, 1, 1, 1, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 1, 0, 0, 1, 0, 0, 1, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 1, 0, 0, 1, 0, 0, 1, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 1]
];

export function createCafeEnvironment() {
  const cafeGroup = new THREE.Group();
  cafeGroup.name = 'CafeEnvironment';

  // Floor
  const floorSize = 20;

  // Outer ground floor (20x20, white)
  const outerFloorGeometry = new THREE.BoxGeometry(floorSize, 0.2, floorSize);
  const outerFloorMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.8,
    metalness: 0.0
  });
  const outerFloorMesh = new THREE.Mesh(outerFloorGeometry, outerFloorMaterial);
  outerFloorMesh.position.y = -0.1;
  outerFloorMesh.name = 'OuterFloor';
  cafeGroup.add(outerFloorMesh);

  // Inner wooden cafe floor (10x10 inside walls, slightly raised to prevent z-fighting)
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

  // Grid helper aligned over the20x20 floor
  const gridHelper = new THREE.GridHelper(floorSize, floorSize);
  gridHelper.position.y = 0.012;
  gridHelper.name = 'GridHelper';
  cafeGroup.add(gridHelper);

  //Wall group and shared dimensions for the 10x10 room
  const wallsGroup = new THREE.Group();
  wallsGroup.name = 'CafeWalls';

  const wallHeight = 2.6;
  const wallThickness = 0.2;
  const halfGrid = GRID_SIZE / 2;

  const wallMaterial = new THREE.MeshStandardMaterial({
    color: 0xf4efe6,
    roughness: 0.85,
    metalness: 0.0
  });

  // Back wall
  const backWallGeometry = new THREE.BoxGeometry(GRID_SIZE + wallThickness * 2, wallHeight, wallThickness);
  const backWallMesh = new THREE.Mesh(backWallGeometry, wallMaterial);
  backWallMesh.position.set(0, wallHeight / 2, -halfGrid - wallThickness / 2);
  backWallMesh.name = 'BackWall';
  wallsGroup.add(backWallMesh);

  // Left wall
  const leftWallGroup = new THREE.Group();
  leftWallGroup.name = 'LeftWallGroup';

  const windowZMin = -1.5;
  const windowZMax = 1.5;
  const windowYMin = 0.9;
  const windowYMax = 2.1;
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
  const frameThickness = 0.08;

  const frameMaterial = new THREE.MeshStandardMaterial({
    color: 0x6b4f3b,
    roughness: 0.6,
    metalness: 0.05
  });

  const horizFrameGeo = new THREE.BoxGeometry(wallThickness + 0.04, frameThickness, windowWidth);
  const topFrameMesh = new THREE.Mesh(horizFrameGeo, frameMaterial);
  topFrameMesh.position.set(wallXPos, windowYMax - frameThickness / 2, windowCenterZ);
  topFrameMesh.name = 'WindowTopFrame';
  leftWallGroup.add(topFrameMesh);

  const bottomFrameMesh = new THREE.Mesh(horizFrameGeo, frameMaterial);
  bottomFrameMesh.position.set(wallXPos, windowYMin + frameThickness / 2, windowCenterZ);
  bottomFrameMesh.name = 'WindowBottomFrame';
  leftWallGroup.add(bottomFrameMesh);

  const vertFrameGeo = new THREE.BoxGeometry(wallThickness + 0.04, windowHeight, frameThickness);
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

  const glassGeo = new THREE.BoxGeometry(0.02, windowHeight - frameThickness * 2, windowWidth - frameThickness * 2);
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

  // Front wall
  const frontWallGroup = new THREE.Group();
  frontWallGroup.name = 'FrontWallGroup';

  const frontWallZPos = halfGrid + wallThickness / 2;
  const doorXMin = 1.0;
  const doorXMax = 3.0;
  const doorWidth = doorXMax - doorXMin;
  const doorHeight = 2.1;

  // 1. Left segment of front wall
  const frontLeftMinX = -halfGrid - wallThickness;
  const frontLeftWidth = doorXMin - frontLeftMinX;
  const frontLeftGeo = new THREE.BoxGeometry(frontLeftWidth, wallHeight, wallThickness);
  const frontLeftMesh = new THREE.Mesh(frontLeftGeo, wallMaterial);
  frontLeftMesh.position.set(frontLeftMinX + frontLeftWidth / 2, wallHeight / 2, frontWallZPos);
  frontLeftMesh.name = 'FrontWallLeft';
  frontWallGroup.add(frontLeftMesh);

  // 2. Right segment of front wall
  const frontRightMaxX = halfGrid + wallThickness;
  const frontRightWidth = frontRightMaxX - doorXMax;
  const frontRightGeo = new THREE.BoxGeometry(frontRightWidth, wallHeight, wallThickness);
  const frontRightMesh = new THREE.Mesh(frontRightGeo, wallMaterial);
  frontRightMesh.position.set(doorXMax + frontRightWidth / 2, wallHeight / 2, frontWallZPos);
  frontRightMesh.name = 'FrontWallRight';
  frontWallGroup.add(frontRightMesh);

  // 3. Header wall above the doorway
  const doorHeaderHeight = wallHeight - doorHeight;
  const doorHeaderGeo = new THREE.BoxGeometry(doorWidth, doorHeaderHeight, wallThickness);
  const doorHeaderMesh = new THREE.Mesh(doorHeaderGeo, wallMaterial);
  doorHeaderMesh.position.set((doorXMin + doorXMax) / 2, doorHeight + doorHeaderHeight / 2, frontWallZPos);
  doorHeaderMesh.name = 'FrontWallDoorHeader';
  frontWallGroup.add(doorHeaderMesh);

  // Wooden door frame around the entrance
  const doorFrameThickness = 0.08;
  const doorFrameMat = new THREE.MeshStandardMaterial({
    color: 0x6b4f3b,
    roughness: 0.6,
    metalness: 0.05
  });

  const doorSideFrameGeo = new THREE.BoxGeometry(doorFrameThickness, doorHeight, wallThickness + 0.04);
  const doorLeftFrame = new THREE.Mesh(doorSideFrameGeo, doorFrameMat);
  doorLeftFrame.position.set(doorXMin + doorFrameThickness / 2, doorHeight / 2, frontWallZPos);
  doorLeftFrame.name = 'DoorLeftFrame';
  frontWallGroup.add(doorLeftFrame);

  const doorRightFrame = new THREE.Mesh(doorSideFrameGeo, doorFrameMat);
  doorRightFrame.position.set(doorXMax - doorFrameThickness / 2, doorHeight / 2, frontWallZPos);
  doorRightFrame.name = 'DoorRightFrame';
  frontWallGroup.add(doorRightFrame);

  const doorTopFrameGeo = new THREE.BoxGeometry(doorWidth, doorFrameThickness, wallThickness + 0.04);
  const doorTopFrame = new THREE.Mesh(doorTopFrameGeo, doorFrameMat);
  doorTopFrame.position.set((doorXMin + doorXMax) / 2, doorHeight - doorFrameThickness / 2, frontWallZPos);
  doorTopFrame.name = 'DoorTopFrame';
  frontWallGroup.add(doorTopFrame);

  wallsGroup.add(frontWallGroup);

  // Front bar counter block (low-poly style)
  const counterGroup = new THREE.Group();
  counterGroup.name = 'BarCounter';

  const counterWidth = 7.0;
  const counterHeight = 1.0;
  const counterDepth = 1.0;
  const counterTopThickness = 0.08;

  const counterX = -1.5;
  const counterZ = -3.3;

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
    counterWidth + 0.12,
    counterTopThickness,
    counterDepth + 0.12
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

  // Elements
  cafeGroup.add(createCafeElements());

  return cafeGroup;
}

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x222222);

const camera = new THREE.PerspectiveCamera(
  60,
  window.innerWidth / window.innerHeight,
  0.1,
  100
);
camera.position.set(8, 10, 10);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);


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

scene.add(createCafeEnvironment());

const snowSystem = createSnowSystem();
scene.add(snowSystem.snowGroup);

const clock = new THREE.Clock();


function animate() {
  requestAnimationFrame(animate);

  const delta = clock.getDelta();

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

animate();