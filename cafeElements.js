import * as THREE from 'three';
let cafeElementsGroup = null;

// Christmas tree placement inside the 30x30 cafe (floor at y = 0)
const TREE_POSITION_X = 0.5;
const TREE_POSITION_Z = 18.5;
const TREE_GROUND_Y = 0;
const TREE_SCALE = 1.65;

// Trunk dimensions
const TREE_TRUNK_RADIUS_TOP = 0.22;
const TREE_TRUNK_RADIUS_BOTTOM = 0.3;
const TREE_TRUNK_HEIGHT = 1.0;
const TREE_TRUNK_SEGMENTS = 8;

// Foliage tier dimensions (ordered bottom to top)
const TREE_FOLIAGE_SEGMENTS = 8;
const TREE_TIER_OVERLAP = 0.28;
const TREE_TIER_CONFIGS = [
  { radius: 1.65, height: 1.75, color: 0x1f5e3b },
  { radius: 1.32, height: 1.55, color: 0x2a7349 },
  { radius: 0.98, height: 1.35, color: 0x1f5e3b },
  { radius: 0.62, height: 1.15, color: 0x2a7349 },
  { radius: 0.34, height: 0.85, color: 0x1f5e3b },
];

// Top ornament
const TREE_BAUBLE_RADIUS = 0.22;
const TREE_BAUBLE_COLOR = 0xd92b2b;

// Materials
const TREE_TRUNK_COLOR = 0x6e472b;

/**
 * Builds a low-poly Christmas tree with trunk, layered cone tiers, and a top bauble.
 * Group origin sits on the floor (y = 0).
 * @returns {THREE.Group}
 */
function createChristmasTree() {
  const treeGroup = new THREE.Group();
  treeGroup.name = 'ChristmasTree';

  // Trunk
  const trunkGeometry = new THREE.CylinderGeometry(
    TREE_TRUNK_RADIUS_TOP,
    TREE_TRUNK_RADIUS_BOTTOM,
    TREE_TRUNK_HEIGHT,
    TREE_TRUNK_SEGMENTS
  );
  const trunkMaterial = new THREE.MeshStandardMaterial({
    color: TREE_TRUNK_COLOR,
    roughness: 0.9,
    metalness: 0.0,
    flatShading: true,
  });
  const trunkMesh = new THREE.Mesh(trunkGeometry, trunkMaterial);
  trunkMesh.name = 'TreeTrunk';
  trunkMesh.position.y = TREE_TRUNK_HEIGHT / 2;
  trunkMesh.castShadow = true;
  trunkMesh.receiveShadow = true;
  treeGroup.add(trunkMesh);

  // Stacked foliage tiers with controlled overlap
  let currentTierBaseY = TREE_TRUNK_HEIGHT * 0.65;
  let topTierTipY = currentTierBaseY;

  TREE_TIER_CONFIGS.forEach((tierConfig, tierIndex) => {
    const tierGeometry = new THREE.ConeGeometry(
      tierConfig.radius,
      tierConfig.height,
      TREE_FOLIAGE_SEGMENTS
    );
    const tierMaterial = new THREE.MeshStandardMaterial({
      color: tierConfig.color,
      roughness: 0.85,
      metalness: 0.0,
      flatShading: true,
    });
    const tierMesh = new THREE.Mesh(tierGeometry, tierMaterial);
    tierMesh.name = `TreeFoliageTier${tierIndex + 1}`;
    tierMesh.position.y = currentTierBaseY + tierConfig.height / 2;
    tierMesh.rotation.y = (tierIndex % 2) * (Math.PI / TREE_FOLIAGE_SEGMENTS);
    tierMesh.castShadow = true;
    tierMesh.receiveShadow = true;
    treeGroup.add(tierMesh);

    topTierTipY = currentTierBaseY + tierConfig.height;
    currentTierBaseY = topTierTipY - tierConfig.height * TREE_TIER_OVERLAP;
  });

  // Top bauble
  const baubleGeometry = new THREE.SphereGeometry(TREE_BAUBLE_RADIUS, 12, 8);
  const baubleMaterial = new THREE.MeshStandardMaterial({
    color: TREE_BAUBLE_COLOR,
    roughness: 0.25,
    metalness: 0.4,
  });
  const baubleMesh = new THREE.Mesh(baubleGeometry, baubleMaterial);
  baubleMesh.name = 'TreeTopBauble';
  baubleMesh.position.y = topTierTipY + TREE_BAUBLE_RADIUS * 0.55;
  baubleMesh.castShadow = true;
  treeGroup.add(baubleMesh);

<<<<<<< HEAD
  treeGroup.scale.setScalar(TREE_SCALE);
=======
    // Night decorative light
  const treeNightLight = new THREE.PointLight(
    0xffc66d,
    2.5,
    4
  );

  treeNightLight.position.y = baubleMesh.position.y;
  treeNightLight.name = 'TreeNightLight';

  treeGroup.add(treeNightLight);

  // --- Placement -----------------------------------------------------------
>>>>>>> origin/vu
  treeGroup.position.set(TREE_POSITION_X, TREE_GROUND_Y, TREE_POSITION_Z);

  return treeGroup;
}


export function createCafeElements() {
  const elementsGroup = new THREE.Group();
  elementsGroup.name = 'CafeElements';

  elementsGroup.add(createChristmasTree());

  cafeElementsGroup = elementsGroup;

  return elementsGroup;
}
<<<<<<< HEAD
=======

// Control Christmas tree night light
export function setCafeElementsNightMode(nightFactor) {

  const treeLight = cafeElementsGroup?.getObjectByName(
    'TreeNightLight'
  );

  if (treeLight) {
    treeLight.intensity = 2.5 * nightFactor;
  }
}
>>>>>>> origin/vu
