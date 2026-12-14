import * as THREE from 'three';
let cafeElementsGroup = null;


//christmas tree
const TREE_POSITION_X = 0.1;
const TREE_POSITION_Z = 6.6;
const TREE_GROUND_Y = 0;

// Trunk dimensions
const TREE_TRUNK_RADIUS_TOP = 0.12;
const TREE_TRUNK_RADIUS_BOTTOM = 0.16;
const TREE_TRUNK_HEIGHT = 0.5;
const TREE_TRUNK_SEGMENTS = 8;

// Foliage tier dimensions (ordered bottom to top)
const TREE_FOLIAGE_SEGMENTS = 8;
const TREE_TIER_OVERLAP = 0.2;
const TREE_TIER_CONFIGS = [
  { radius: 1.1, height: 1.1, color: 0x1f5e3b },
  { radius: 0.85, height: 1.0, color: 0x2a7349 },
  { radius: 0.6, height: 0.9, color: 0x1f5e3b },
  { radius: 0.35, height: 0.8, color: 0x2a7349 },
];

// Top ornament
const TREE_BAUBLE_RADIUS = 0.14;
const TREE_BAUBLE_COLOR = 0xd92b2b;

// Materials
const TREE_TRUNK_COLOR = 0x6e472b;

/**
 * Builds a low-poly Christmas tree: trunk, stacked cone tiers and a red bauble.
 * The group origin sits on the ground (y = 0 in group space).
 * @returns {THREE.Group}
 */
function createChristmasTree() {
  const treeGroup = new THREE.Group();
  treeGroup.name = 'ChristmasTree';

  // --- Trunk ---------------------------------------------------------------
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
  trunkMesh.position.y = TREE_TRUNK_HEIGHT / 2; // base rests exactly on y = 0
  trunkMesh.castShadow = true;
  trunkMesh.receiveShadow = true;
  treeGroup.add(trunkMesh);

  // --- Foliage tiers -------------------------------------------------------
  // The first tier's base starts partway up the trunk so the trunk stays
  // visible below it. Each following tier's base sits inside the tier below
  // (by TREE_TIER_OVERLAP) so there are no vertical gaps.
  let currentTierBaseY = TREE_TRUNK_HEIGHT * 0.6;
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

    // Cone origin is at its center, so lift by half its height from the base.
    tierMesh.position.y = currentTierBaseY + tierConfig.height / 2;
    // Small per-tier rotation avoids aligned facets and hides repeated edges.
    tierMesh.rotation.y = (tierIndex % 2) * (Math.PI / TREE_FOLIAGE_SEGMENTS);
    tierMesh.castShadow = true;
    tierMesh.receiveShadow = true;
    treeGroup.add(tierMesh);

    topTierTipY = currentTierBaseY + tierConfig.height;
    // Next tier starts below this tier's tip, overlapping it vertically.
    currentTierBaseY = topTierTipY - tierConfig.height * TREE_TIER_OVERLAP - 0.2;
  });

  // --- Top bauble ----------------------------------------------------------
  const baubleGeometry = new THREE.SphereGeometry(TREE_BAUBLE_RADIUS, 12, 8);
  const baubleMaterial = new THREE.MeshStandardMaterial({
    color: TREE_BAUBLE_COLOR,
    roughness: 0.25,
    metalness: 0.4,
  });
  const baubleMesh = new THREE.Mesh(baubleGeometry, baubleMaterial);
  baubleMesh.name = 'TreeTopBauble';
  
  baubleMesh.position.y = topTierTipY + TREE_BAUBLE_RADIUS * 0.6;
  baubleMesh.castShadow = true;
  treeGroup.add(baubleMesh);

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
  treeGroup.position.set(TREE_POSITION_X, TREE_GROUND_Y, TREE_POSITION_Z);

  return treeGroup;
}


export function createCafeElements() {
  const elementsGroup = new THREE.Group();
  elementsGroup.name = 'CafeElements';

  const christmasTree = createChristmasTree();
  elementsGroup.add(christmasTree);

  cafeElementsGroup = elementsGroup;

  return elementsGroup;
}

// Control Christmas tree night light
export function setCafeElementsNightMode(nightFactor) {

  const treeLight = cafeElementsGroup?.getObjectByName(
    'TreeNightLight'
  );

  if (treeLight) {
    treeLight.intensity = 2.5 * nightFactor;
  }
}