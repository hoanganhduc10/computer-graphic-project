import * as THREE from 'three';
let cafeElementsGroup = null;

// Cafe floor top (inner wood floor top face sits at y = 0.01)
const FLOOR_TOP_Y = 0.01;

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

// Solid tables on the outer edges, 0.5 inside the zone boundary to keep the aisles open
const ZONE1_TABLE_HEIGHT = 1.8;
const ZONE1_TABLE_COLOR = 0xa87b4f;       // solid base block
const ZONE1_TABLE_TOP_COLOR = 0xc29161;   // slightly lighter table top
const ZONE1_TABLE_RIGHT_BOUNDS = { xMin: -3.0, xMax: -0.5, zMin: -14.4, zMax: -6.4 };
const ZONE1_TABLE_FRONT_BOUNDS = { xMin: -14.4, xMax: -6.0, zMin: -2.5, zMax: -0.5 };

// The top keeps the original footprint bounds, so the aisle clearance is unchanged.
const ZONE1_TABLE_TOP_THICKNESS = 0.25;   // top slab thickness (base height = ZONE1_TABLE_HEIGHT - this)
const ZONE1_TABLE_TOP_OVERHANG = 0.2;     // top overhang beyond the base on every side (0.15-0.25)

// Height stays below the right-wall window sill (y = 2.8) so the glass is never blocked.
const ZONE2_TABLE_HEIGHT = 1.8;
const ZONE2_TABLE_COLOR = 0xa07349;       // solid base
const ZONE2_TABLE_TOP_COLOR = 0xb98857;   // table top
const ZONE2_TABLE_TOP_THICKNESS = 0.25;   // top slab thickness
const ZONE2_TABLE_TOP_OVERHANG = 0.2;     // top overhang beyond the base on every side (0.16-0.22)
const ZONE2_BACK_WALL_Z = -14.9;          // outer top edge facing the back wall (wall inner face at -15)
const ZONE2_RIGHT_WALL_X = 14.9;          // outer top edge facing the right wall (wall inner face at +15)

// L-shaped table (Zone2CornerLTable): elbow in the back-right corner
const ZONE2_L_TABLE_ARM_DEPTH = 2.4;      // depth (top footprint) of both arms
const ZONE2_L_TABLE_BACK_X_MIN = 0.5;     // left end of the arm running along the back wall
// Front end of the right-wall arm. The former separate bench table (z -4.4..-0.2) is merged into this arm,
// so the L table now runs seamlessly from the back-right corner down to z = -0.2.
const ZONE2_L_TABLE_RIGHT_Z_MAX = -0.2;

// New straight table (Zone2RightWallTable) on the right wall, under the wide window next to the front-right corner
// (the area marked in red). Same depth as the L arms so it lines up with them; edit zMin/zMax to resize it.
const ZONE2_RIGHT_WALL_TABLE_Z_MIN = 3.0;
const ZONE2_RIGHT_WALL_TABLE_Z_MAX = 14.4;
const ZONE2_RIGHT_WALL_TABLE_BOUNDS = {
  xMin: ZONE2_RIGHT_WALL_X - ZONE2_L_TABLE_ARM_DEPTH,
  xMax: ZONE2_RIGHT_WALL_X,
  zMin: ZONE2_RIGHT_WALL_TABLE_Z_MIN,
  zMax: ZONE2_RIGHT_WALL_TABLE_Z_MAX,
};

// Round block tables (RoundTableCenter, RoundTableFrontLeft) in the open middle of the cafe.
// Solid cylinder base + thin cylinder top that overhangs the base evenly; colors match the Zone 1 tables.
const ROUND_TABLE_HEIGHT = 1.8;
const ROUND_TABLE_BASE_RADIUS = 2.8;      
const ROUND_TABLE_TOP_THICKNESS = 0.18;   
const ROUND_TABLE_TOP_OVERHANG = 0.2;     // top radius = base radius + overhang 
const ROUND_TABLE_SEGMENTS = 16;         
const ROUND_TABLE_BASE_COLOR = ZONE1_TABLE_COLOR;
const ROUND_TABLE_TOP_COLOR = ZONE1_TABLE_TOP_COLOR;
// Table centers on the floor plane (x, z). The door is on the front wall at x 
const ROUND_TABLE_CENTER_POSITION = { x: 5.5, z: 2.0 };
const ROUND_TABLE_FRONT_LEFT_POSITION = { x: -7.5, z: 7.5 };

// Wall shelf strip above the brew bar (local y above the floor top, roof base is at 14.1)
const ZONE1_WALL_SHELF_BOTTOM_Y = 5.4;
const ZONE1_WALL_SHELF_BEAM_HEIGHT = 0.22;      // shelf board thickness
const ZONE1_WALL_SHELF_CAP_HEIGHT = 0.06;
const ZONE1_WALL_SHELF_DEPTH = 1.3;             // how far the shelf reaches into the room
const ZONE1_WALL_SHELF_ORIGIN = -14.95;
const ZONE1_WALL_SHELF_BACK_LENGTH = 13.55;
const ZONE1_WALL_SHELF_LEFT_LENGTH = 11.05;
const ZONE1_WALL_SHELF_FASCIA_HEIGHT = 0.3;     // front skirt hanging under the board edge
const ZONE1_WALL_SHELF_FASCIA_THICKNESS = 0.08;
const ZONE1_WALL_SHELF_BRACKET_HEIGHT = 1.0;    // vertical drop of the wall plate and strut
const ZONE1_WALL_SHELF_BRACKET_WIDTH = 0.16;
const ZONE1_WALL_SHELF_BRACKET_DEPTH = 1.1;     // horizontal reach under the shelf
const ZONE1_WALL_SHELF_BRACKET_PLATE_DEPTH = 0.08;
const ZONE1_WALL_SHELF_BRACKET_ARM_HEIGHT = 0.1;
const ZONE1_WALL_SHELF_CAP_OVERHANG = 0.04;
const ZONE1_WALL_SHELF_COLOR = 0x6b4f3b;
const ZONE1_WALL_SHELF_CAP_COLOR = 0xc89d6c;
const ZONE1_WALL_SHELF_BACK_BRACKETS_X = [-11.0, -7.5, -4.0];
const ZONE1_WALL_SHELF_LEFT_BRACKETS_Z = [-11.0, -7.5, -4.5];

// ---- Tutu chairs ("ghế tutu"): local +Z is the front, the backrest sits on the -Z arc ----
const CHAIR_RADIUS = 0.85;
const CHAIR_SEAT_HEIGHT = 0.95;           // floor to seat top
const CHAIR_CUSHION_THICKNESS = 0.16;
const CHAIR_BASE_INSET = 0.05;            // base is slightly narrower than the cushion
const CHAIR_SEGMENTS = 24;
const CHAIR_BACK_HEIGHT = 1.0;            // rise above the seat top
const CHAIR_BACK_THICKNESS = 0.14;
const CHAIR_BACK_ARC = Math.PI * 0.7;
const CHAIR_BASE_COLOR = 0x9ecfe0;        // light blue
const CHAIR_CUSHION_COLOR = 0x8b5a3c;     // warm brown
const CHAIR_BACK_COLOR = 0xa87b4f;        // wood

// Gap between a table top edge and the nearest point of a chair
const CHAIR_TABLE_GAP = 0.25;
const CHAIR_EDGE_OFFSET = CHAIR_TABLE_GAP + CHAIR_RADIUS;

// Zone2RightWallTable: one chair per z value, all facing +X
const CHAIR_RIGHT_TABLE_X = ZONE2_RIGHT_WALL_TABLE_BOUNDS.xMin - CHAIR_EDGE_OFFSET;
const CHAIR_RIGHT_TABLE_Z = [5.5, 8.7, 11.9];

// Zone2CornerLTable: back arm chairs face -Z, right arm chairs face +X
const CHAIR_L_SPACING = 3.2;              // center to center, same as the right-wall table
const CHAIR_L_BACK_ARM_X = [7.0, 7.0 - CHAIR_L_SPACING];       // second one to the left (-X)
const CHAIR_L_RIGHT_ARM_Z = [-7.0, -7.0 + CHAIR_L_SPACING];    // second one toward the front (+Z)

// Round tables: angles in degrees around the table (0 = +Z / door side, 90 = +X)
const CHAIR_ROUND_DISTANCE =
  ROUND_TABLE_BASE_RADIUS + ROUND_TABLE_TOP_OVERHANG + CHAIR_EDGE_OFFSET;
const CHAIR_CENTER_TABLE_ANGLES = [90, 180, 270];       // door side left open
const CHAIR_FRONT_LEFT_TABLE_ANGLES = [0, 90, 180, 270];

// ---- Props: bottles ("chai") and open cups ("cốc") ----
// Bottle: stacked boxes (size = [width, height, depth])
const BOTTLE_BODY_SIZE = [0.36, 0.8, 0.36];
const BOTTLE_NECK_SIZE = [0.16, 0.3, 0.16];
const BOTTLE_CAP_SIZE = [0.21, 0.1, 0.21];
const BOTTLE_COLORS = [0x8b1e2d, 0xc47a1e, 0x2f6b45, 0xe8dcc0]; // dark red, amber, green, cream
const BOTTLE_CAP_COLOR = 0xd4af37;
const BOTTLE_TABLE_SCALE = 0.85;

// Cup: open cylinder plus a thin bottom disc
const CUP_RADIUS_TOP = 0.24;
const CUP_RADIUS_BOTTOM = 0.19;
const CUP_HEIGHT = 0.4;
const CUP_SEGMENTS = 14;
const CUP_BOTTOM_THICKNESS = 0.04;
const CUP_LIFT = 0.005;                   // keeps the disc off the table face (no z-fighting)
const CUP_COLORS = [0xf5f0e6, 0x9ecfe0, 0xd96c5f];

// Shelf rows: each cluster starts at the given coordinate and grows toward + along the arm
const SHELF_BOTTLE_INSET = 0.65;          // row distance from the wall-side edge of the shelf
const SHELF_BOTTLE_SPACING = 0.5;
const SHELF_BOTTLES_PER_CLUSTER = 3;
const SHELF_BACK_CLUSTERS_X = [-13.6, -10.2, -6.8, -3.4];
const SHELF_LEFT_CLUSTERS_Z = [-12.4, -9.0, -5.8];

// Table props, world [x, z] on the floor plane
const ZONE1_BOTTLE_SPOTS = [
  [-1.75, -13.6], [-1.75, -13.05], [-1.75, -7.8], [-1.75, -7.25],   // Zone1TableRight
  [-13.5, -1.5], [-12.95, -1.5], [-7.45, -1.5], [-6.9, -1.5],       // Zone1TableFront
];
const ZONE1_CUP_SPOTS = [
  [-1.75, -11.6], [-1.75, -10.9], [-1.75, -10.2],                   // Zone1TableRight
  [-11.0, -1.5], [-10.3, -1.5], [-9.6, -1.5],                       // Zone1TableFront
];
const ZONE2_CUP_SPOTS = [
  [3.5, -13.0], [4.1, -13.3], [6.7, -13.0], [7.3, -13.3],           // L back arm
  [13.0, -7.3], [13.3, -6.7], [13.0, -4.1], [13.3, -3.5],           // L right arm
  [13.0, 5.2], [13.3, 5.8], [13.0, 8.4], [13.3, 9.0], [13.0, 11.6], [13.3, 12.2], // right wall
];
// Round tables: angles in degrees (same convention as the chairs)
const ROUND_CUP_DISTANCE = 2.2;           // table top radius is 3.0
const ROUND_CENTER_CUP_ANGLES = [90, 180, 270];
const ROUND_FRONT_LEFT_CUP_ANGLES = [0, 90, 180, 270];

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

  treeGroup.scale.setScalar(TREE_SCALE);

  // Night decorative light
  const treeNightLight = new THREE.PointLight(
    0xffc66d,
    2.5,
    4
  );

  treeNightLight.position.y = baubleMesh.position.y;
  treeNightLight.name = 'TreeNightLight';

  treeGroup.add(treeNightLight);

  // Placement
  treeGroup.position.set(TREE_POSITION_X, TREE_GROUND_Y, TREE_POSITION_Z);

  return treeGroup;
}

// Flat-shaded wood material
function createWoodMaterial(color, roughness = 0.78) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness: 0.0,
    flatShading: true,
  });
}

// Box from explicit bounds (x/y/z min and max), added to the parent
function addBoundsBox(parent, meshName, material, bounds) {
  const { xMin, xMax, yMin, yMax, zMin, zMax } = bounds;
  const boxMesh = new THREE.Mesh(
    new THREE.BoxGeometry(xMax - xMin, yMax - yMin, zMax - zMin),
    material
  );
  boxMesh.name = meshName;
  boxMesh.position.set((xMin + xMax) / 2, (yMin + yMax) / 2, (zMin + zMax) / 2);
  boxMesh.castShadow = true;
  boxMesh.receiveShadow = true;
  parent.add(boxMesh);
  return boxMesh;
}

/**
 * Builds a low-poly solid rectangular table that fits the given footprint bounds:
 * a solid base block plus a thick top slab overhanging the base evenly on all four sides.
 * The top uses the full footprint bounds; the base is inset by the overhang.
 * Height, top thickness and overhang default to the Zone 1 values.
 * @returns {THREE.Group}
 */
function createSolidTable({
  name,
  bounds,
  baseMaterial,
  topMaterial,
  height = ZONE1_TABLE_HEIGHT,
  topThickness = ZONE1_TABLE_TOP_THICKNESS,
  overhang = ZONE1_TABLE_TOP_OVERHANG,
}) {
  const { xMin, xMax, zMin, zMax } = bounds;
  const tableGroup = new THREE.Group();
  tableGroup.name = name;

  const baseTopY = height - topThickness;

  // Solid base block, inset so the top overhangs evenly
  addBoundsBox(tableGroup, `${name}Base`, baseMaterial, {
    xMin: xMin + overhang,
    xMax: xMax - overhang,
    zMin: zMin + overhang,
    zMax: zMax - overhang,
    yMin: 0,
    yMax: baseTopY,
  });

  // Table top slab at the full footprint
  addBoundsBox(tableGroup, `${name}Top`, topMaterial, {
    xMin, xMax, zMin, zMax,
    yMin: baseTopY,
    yMax: height,
  });

  return tableGroup;
}

/**
 * Builds an L-shaped solid table in the back-right corner: one seamless extruded L top slab
 * (overhanging evenly on all sides) over two solid base blocks inset by the overhang.
 * Arm "back" runs along the back wall (-z side), arm "right" runs along the right wall (+x side).
 * The back arm owns the elbow square; the right arm starts right after it (no overlapping faces).
 * @returns {THREE.Group}
 */
function createCornerLTable({
  name,
  backXMin,
  backZ,
  rightX,
  rightZMax,
  armDepth,
  height,
  topThickness,
  overhang,
  baseMaterial,
  topMaterial,
}) {
  const tableGroup = new THREE.Group();
  tableGroup.name = name;

  const baseTopY = height - topThickness;
  const innerX = rightX - armDepth;   // inner edge of the right arm
  const innerZ = backZ + armDepth;    // inner edge of the back arm

  // Seamless L top: outline in world (x, z); the shape's y axis maps to -z after rotating flat
  const topOutline = [
    [backXMin, backZ],
    [rightX, backZ],
    [rightX, rightZMax],
    [innerX, rightZMax],
    [innerX, innerZ],
    [backXMin, innerZ],
  ];
  const topShape = new THREE.Shape(topOutline.map(([x, z]) => new THREE.Vector2(x, -z)));
  const topMesh = new THREE.Mesh(
    new THREE.ExtrudeGeometry(topShape, { depth: topThickness, bevelEnabled: false }),
    topMaterial
  );
  topMesh.name = `${name}Top`;
  topMesh.rotation.x = -Math.PI / 2;
  topMesh.position.y = baseTopY;
  topMesh.castShadow = true;
  topMesh.receiveShadow = true;
  tableGroup.add(topMesh);

  // Two solid base blocks, inset by the overhang from the top outline
  addBoundsBox(tableGroup, `${name}BaseBack`, baseMaterial, {
    xMin: backXMin + overhang, xMax: rightX - overhang,
    yMin: 0, yMax: baseTopY,
    zMin: backZ + overhang, zMax: innerZ - overhang,
  });
  addBoundsBox(tableGroup, `${name}BaseRight`, baseMaterial, {
    xMin: innerX + overhang, xMax: rightX - overhang,
    yMin: 0, yMax: baseTopY,
    zMin: innerZ - overhang, zMax: rightZMax - overhang,
  });

  return tableGroup;
}

/**
 * Builds a low-poly round block table: a solid cylinder base plus a thin cylinder top slab
 * whose radius overhangs the base evenly. Group origin is the table center on the floor (y = 0).
 * Overall height equals `height`.
 * @returns {THREE.Group}
 */
function createRoundBlockTable({
  name,
  baseRadius = ROUND_TABLE_BASE_RADIUS,
  height = ROUND_TABLE_HEIGHT,
  topThickness = ROUND_TABLE_TOP_THICKNESS,
  overhang = ROUND_TABLE_TOP_OVERHANG,
  segments = ROUND_TABLE_SEGMENTS,
  baseMaterial,
  topMaterial,
}) {
  const tableGroup = new THREE.Group();
  tableGroup.name = name;

  const baseHeight = height - topThickness;

    // Wide decorative foot
  const footHeight = 0.18;
  const footRadius = 0.85;

  const footMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(
      footRadius * 0.92,
      footRadius,
      footHeight,
      24
    ),
    baseMaterial
  );

  footMesh.name = `${name}Foot`;
  footMesh.position.y = footHeight / 2;
  footMesh.castShadow = true;
  footMesh.receiveShadow = true;
  tableGroup.add(footMesh);

  // Central table pedestal
  const columnHeight = baseHeight - footHeight;

  const columnMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.38, 0.48, columnHeight, 16),
    baseMaterial
  );

  columnMesh.name = `${name}Pedestal`;
  columnMesh.position.y = footHeight + columnHeight / 2;
  columnMesh.castShadow = true;
  columnMesh.receiveShadow = true;
  tableGroup.add(columnMesh);

  // Thin cylinder top, overhanging the base evenly
  const topMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(baseRadius + overhang, baseRadius + overhang, topThickness, 32),
    topMaterial
  );
  topMesh.name = `${name}Top`;
  topMesh.position.y = baseHeight + topThickness / 2;
  topMesh.castShadow = true;
  topMesh.receiveShadow = true;
  tableGroup.add(topMesh);

  return tableGroup;
}

/**
 * Builds an L-shaped thin rack: two slabs joined at 90 degrees with top trim caps.
 * Local layout: the elbow is at the origin, arm A runs along +x, arm B runs along +z.
 * Rotate or mirror the returned group to fit a corner (used by the wall shelf).
 * @returns {THREE.Group}
 */
function createLBracketRack({
  name,
  armALength,
  armBLength,
  thickness,
  height,
  capHeight,
  capOverhang,
  slabMaterial,
  capMaterial,
}) {
  const rackGroup = new THREE.Group();
  rackGroup.name = name;

  // Arm A owns the elbow square, arm B starts right after it (no overlap)
  addBoundsBox(rackGroup, `${name}ArmA`, slabMaterial, {
    xMin: 0, xMax: armALength,
    yMin: 0, yMax: height,
    zMin: 0, zMax: thickness,
  });
  addBoundsBox(rackGroup, `${name}ArmB`, slabMaterial, {
    xMin: 0, xMax: thickness,
    yMin: 0, yMax: height,
    zMin: thickness, zMax: armBLength,
  });

  // Top trim caps: arm B cap starts where the arm A cap ends
  addBoundsBox(rackGroup, `${name}CapA`, capMaterial, {
    xMin: -capOverhang, xMax: armALength + capOverhang,
    yMin: height, yMax: height + capHeight,
    zMin: -capOverhang, zMax: thickness + capOverhang,
  });
  addBoundsBox(rackGroup, `${name}CapB`, capMaterial, {
    xMin: -capOverhang, xMax: thickness + capOverhang,
    yMin: height, yMax: height + capHeight,
    zMin: thickness + capOverhang, zMax: armBLength + capOverhang,
  });

  return rackGroup;
}

// Diagonal strut box between two points in a vertical plane (used by the shelf brackets)
function addDiagonalStrut(parent, meshName, material, { center, length, width, thickness, rotationAxis, angle }) {
  const strutMesh = new THREE.Mesh(
    rotationAxis === 'x'
      ? new THREE.BoxGeometry(width, length, thickness)
      : new THREE.BoxGeometry(thickness, length, width),
    material
  );
  strutMesh.name = meshName;
  strutMesh.position.set(center.x, center.y, center.z);
  if (rotationAxis === 'x') {
    strutMesh.rotation.x = angle;
  } else {
    strutMesh.rotation.z = angle;
  }
  strutMesh.castShadow = true;
  strutMesh.receiveShadow = true;
  parent.add(strutMesh);
  return strutMesh;
}

// Wall-mounted L-shaped shelf board along the back and left walls, with a front fascia and braced brackets
function createWallShelf(beamMaterial, capMaterial) {
  const shelfGroup = new THREE.Group();
  shelfGroup.name = 'Zone1WallShelf';

  const wallEdge = ZONE1_WALL_SHELF_ORIGIN;
  const shelfBottomY = ZONE1_WALL_SHELF_BOTTOM_Y;
  const shelfDepth = ZONE1_WALL_SHELF_DEPTH;

  // Deep shelf board (L-shaped) with top trim caps
  const beam = createLBracketRack({
    name: 'Zone1WallShelfBeam',
    armALength: ZONE1_WALL_SHELF_BACK_LENGTH,
    armBLength: ZONE1_WALL_SHELF_LEFT_LENGTH,
    thickness: shelfDepth,
    height: ZONE1_WALL_SHELF_BEAM_HEIGHT,
    capHeight: ZONE1_WALL_SHELF_CAP_HEIGHT,
    capOverhang: ZONE1_WALL_SHELF_CAP_OVERHANG,
    slabMaterial: beamMaterial,
    capMaterial,
  });
  beam.position.set(wallEdge, shelfBottomY, wallEdge);
  shelfGroup.add(beam);

  // Front fascia: thin skirt hanging under the front edge of the board
  const fasciaThickness = ZONE1_WALL_SHELF_FASCIA_THICKNESS;
  const fasciaYMin = shelfBottomY - ZONE1_WALL_SHELF_FASCIA_HEIGHT;
  const frontEdge = wallEdge + shelfDepth;
  addBoundsBox(shelfGroup, 'Zone1WallShelfFasciaBack', beamMaterial, {
    xMin: frontEdge, xMax: wallEdge + ZONE1_WALL_SHELF_BACK_LENGTH,
    yMin: fasciaYMin, yMax: shelfBottomY,
    zMin: frontEdge - fasciaThickness, zMax: frontEdge,
  });
  addBoundsBox(shelfGroup, 'Zone1WallShelfFasciaLeft', beamMaterial, {
    xMin: frontEdge - fasciaThickness, xMax: frontEdge,
    yMin: fasciaYMin, yMax: shelfBottomY,
    zMin: frontEdge - fasciaThickness, zMax: wallEdge + ZONE1_WALL_SHELF_LEFT_LENGTH,
  });

  // Braced brackets: wall plate + horizontal arm under the board + diagonal strut
  const bracketYMax = shelfBottomY;
  const bracketYMin = bracketYMax - ZONE1_WALL_SHELF_BRACKET_HEIGHT;
  const armYMin = bracketYMax - ZONE1_WALL_SHELF_BRACKET_ARM_HEIGHT;
  const halfWidth = ZONE1_WALL_SHELF_BRACKET_WIDTH / 2;
  const plateDepth = ZONE1_WALL_SHELF_BRACKET_PLATE_DEPTH;
  const reach = ZONE1_WALL_SHELF_BRACKET_DEPTH;
  const strutRise = ZONE1_WALL_SHELF_BRACKET_HEIGHT - ZONE1_WALL_SHELF_BRACKET_ARM_HEIGHT;
  const strutLength = Math.hypot(reach, strutRise);
  const strutAngle = Math.atan2(reach, strutRise);
  const strutCenterY = (bracketYMin + armYMin) / 2;
  const strutWidth = ZONE1_WALL_SHELF_BRACKET_WIDTH * 0.6;
  const strutThickness = 0.08;

  ZONE1_WALL_SHELF_BACK_BRACKETS_X.forEach((bracketX, bracketIndex) => {
    const bracketName = `Zone1WallShelfBackBracket${bracketIndex + 1}`;
    const xRange = { xMin: bracketX - halfWidth, xMax: bracketX + halfWidth };
    addBoundsBox(shelfGroup, `${bracketName}Plate`, beamMaterial, {
      ...xRange,
      yMin: bracketYMin, yMax: bracketYMax,
      zMin: wallEdge, zMax: wallEdge + plateDepth,
    });
    addBoundsBox(shelfGroup, `${bracketName}Arm`, beamMaterial, {
      ...xRange,
      yMin: armYMin, yMax: bracketYMax,
      zMin: wallEdge, zMax: wallEdge + reach,
    });
    addDiagonalStrut(shelfGroup, `${bracketName}Strut`, beamMaterial, {
      center: { x: bracketX, y: strutCenterY, z: wallEdge + reach / 2 },
      length: strutLength,
      width: strutWidth,
      thickness: strutThickness,
      rotationAxis: 'x',
      angle: strutAngle,
    });
  });

  ZONE1_WALL_SHELF_LEFT_BRACKETS_Z.forEach((bracketZ, bracketIndex) => {
    const bracketName = `Zone1WallShelfLeftBracket${bracketIndex + 1}`;
    const zRange = { zMin: bracketZ - halfWidth, zMax: bracketZ + halfWidth };
    addBoundsBox(shelfGroup, `${bracketName}Plate`, beamMaterial, {
      xMin: wallEdge, xMax: wallEdge + plateDepth,
      yMin: bracketYMin, yMax: bracketYMax,
      ...zRange,
    });
    addBoundsBox(shelfGroup, `${bracketName}Arm`, beamMaterial, {
      xMin: wallEdge, xMax: wallEdge + reach,
      yMin: armYMin, yMax: bracketYMax,
      ...zRange,
    });
    addDiagonalStrut(shelfGroup, `${bracketName}Strut`, beamMaterial, {
      center: { x: wallEdge + reach / 2, y: strutCenterY, z: bracketZ },
      length: strutLength,
      width: strutWidth,
      thickness: strutThickness,
      rotationAxis: 'z',
      angle: -strutAngle,
    });
  });

  return shelfGroup;
}

// Zone 1: brewing area (two solid tables, wall shelf; L-shaped brew bar removed per red markings)
function createZone1BrewingArea() {
  const zoneGroup = new THREE.Group();
  zoneGroup.name = 'Zone1BrewingArea';
  zoneGroup.position.y = FLOOR_TOP_Y;

  // Two solid rectangular tables on the outer edges (aisles stay open)
  const tableBaseMaterial = createWoodMaterial(ZONE1_TABLE_COLOR, 0.7);
  const tableTopMaterial = createWoodMaterial(ZONE1_TABLE_TOP_COLOR, 0.6);
  [
    ['Zone1TableRight', ZONE1_TABLE_RIGHT_BOUNDS],
    ['Zone1TableFront', ZONE1_TABLE_FRONT_BOUNDS],
  ].forEach(([tableName, tableBounds]) => {
    zoneGroup.add(
      createSolidTable({
        name: tableName,
        bounds: tableBounds,
        baseMaterial: tableBaseMaterial,
        topMaterial: tableTopMaterial,
      })
    );
  });

  // Wall-mounted L-shaped shelf above the brew bar
  zoneGroup.add(
    createWallShelf(
      createWoodMaterial(ZONE1_WALL_SHELF_COLOR, 0.6),
      createWoodMaterial(ZONE1_WALL_SHELF_CAP_COLOR, 0.65)
    )
  );

  return zoneGroup;
}

// Zone 2: seating area on the back / right walls (one merged corner L table + one straight table on the right wall)
function createZone2SeatingArea() {
  const zoneGroup = new THREE.Group();
  zoneGroup.name = 'Zone2SeatingArea';
  zoneGroup.position.y = FLOOR_TOP_Y;

  const tableBaseMaterial = createWoodMaterial(ZONE2_TABLE_COLOR, 0.7);
  const tableTopMaterial = createWoodMaterial(ZONE2_TABLE_TOP_COLOR, 0.6);

  zoneGroup.add(
    createCornerLTable({
      name: 'Zone2CornerLTable',
      backXMin: ZONE2_L_TABLE_BACK_X_MIN,
      backZ: ZONE2_BACK_WALL_Z,
      rightX: ZONE2_RIGHT_WALL_X,
      rightZMax: ZONE2_L_TABLE_RIGHT_Z_MAX,
      armDepth: ZONE2_L_TABLE_ARM_DEPTH,
      height: ZONE2_TABLE_HEIGHT,
      topThickness: ZONE2_TABLE_TOP_THICKNESS,
      overhang: ZONE2_TABLE_TOP_OVERHANG,
      baseMaterial: tableBaseMaterial,
      topMaterial: tableTopMaterial,
    })
  );

  zoneGroup.add(
    createSolidTable({
      name: 'Zone2RightWallTable',
      bounds: ZONE2_RIGHT_WALL_TABLE_BOUNDS,
      baseMaterial: tableBaseMaterial,
      topMaterial: tableTopMaterial,
      height: ZONE2_TABLE_HEIGHT,
      topThickness: ZONE2_TABLE_TOP_THICKNESS,
      overhang: ZONE2_TABLE_TOP_OVERHANG,
    })
  );

  return zoneGroup;
}

// Open middle of the cafe: two round block tables (aisle to the door at x 3..8 stays open)
function createRoundTables() {
  const roundTablesGroup = new THREE.Group();
  roundTablesGroup.name = 'RoundTables';
  roundTablesGroup.position.y = FLOOR_TOP_Y;

  const tableBaseMaterial = createWoodMaterial(ROUND_TABLE_BASE_COLOR, 0.7);
  const tableTopMaterial = createWoodMaterial(ROUND_TABLE_TOP_COLOR, 0.6);

  [
    ['RoundTableCenter', ROUND_TABLE_CENTER_POSITION],
    ['RoundTableFrontLeft', ROUND_TABLE_FRONT_LEFT_POSITION],
  ].forEach(([tableName, tablePosition]) => {
    const roundTable = createRoundBlockTable({
      name: tableName,
      baseMaterial: tableBaseMaterial,
      topMaterial: tableTopMaterial,
    });
    roundTable.position.set(tablePosition.x, 0, tablePosition.z);
    roundTablesGroup.add(roundTable);
  });

  return roundTablesGroup;
}

// Curved backrest: an extruded arc band, so it has real thickness from every side
function createChairBackGeometry() {
  const startAngle = Math.PI / 2 - CHAIR_BACK_ARC / 2; // shape +y becomes world -Z
  const endAngle = Math.PI / 2 + CHAIR_BACK_ARC / 2;
  const shape = new THREE.Shape();
  shape.absarc(0, 0, CHAIR_RADIUS, startAngle, endAngle, false);
  shape.absarc(0, 0, CHAIR_RADIUS - CHAIR_BACK_THICKNESS, endAngle, startAngle, true);

  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: CHAIR_BACK_HEIGHT,
    bevelEnabled: false,
    curveSegments: 6,
  });
  geometry.rotateX(-Math.PI / 2); // extrusion now points up
  return geometry;
}

// Geometries and materials shared by every chair
function createChairAssets() {
  const baseHeight = CHAIR_SEAT_HEIGHT - CHAIR_CUSHION_THICKNESS;
  const baseRadius = CHAIR_RADIUS - CHAIR_BASE_INSET;
  return {
    baseHeight,
    baseGeometry: new THREE.CylinderGeometry(baseRadius, baseRadius, baseHeight, CHAIR_SEGMENTS),
    cushionGeometry: new THREE.CylinderGeometry(
      CHAIR_RADIUS, CHAIR_RADIUS, CHAIR_CUSHION_THICKNESS, CHAIR_SEGMENTS
    ),
    backGeometry: createChairBackGeometry(),
    baseMaterial: createWoodMaterial(CHAIR_BASE_COLOR, 0.7),
    cushionMaterial: new THREE.MeshStandardMaterial({
      color: CHAIR_CUSHION_COLOR,
      roughness: 0.95,
      metalness: 0.0,
      flatShading: false,
    }),
    backMaterial: createWoodMaterial(CHAIR_BACK_COLOR, 0.6),
  };
}

/**
 * Builds one tutu chair. Origin is the seat center on the floor, front is local +Z.
 * @returns {THREE.Group}
 */
function createTutuChair(name, assets) {
  const chairGroup = new THREE.Group();
  chairGroup.name = name;

  [
    ['Base', assets.baseGeometry, assets.baseMaterial, assets.baseHeight / 2],
    ['Cushion', assets.cushionGeometry, assets.cushionMaterial,
      assets.baseHeight + CHAIR_CUSHION_THICKNESS / 2],
    ['Back', assets.backGeometry, assets.backMaterial, CHAIR_SEAT_HEIGHT],
  ].forEach(([partName, geometry, material, y]) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `${name}${partName}`;
    mesh.position.y = y;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    chairGroup.add(mesh);
  });

  return chairGroup;
}

function createCafeChairs() {
  const chairsGroup = new THREE.Group();
  chairsGroup.name = 'CafeChairs';
  chairsGroup.position.y = FLOOR_TOP_Y;

  const assets = createChairAssets();
  const addChair = (name, x, z, rotationY) => {
    const chair = createTutuChair(name, assets);
    chair.position.set(x, 0, z);
    chair.rotation.y = rotationY;
    chairsGroup.add(chair);
  };

  CHAIR_RIGHT_TABLE_Z.forEach((z, index) => {
    addChair(`RightTableChair${index + 1}`, CHAIR_RIGHT_TABLE_X, z, Math.PI / 2);
  });

  const backArmInnerZ = ZONE2_BACK_WALL_Z + ZONE2_L_TABLE_ARM_DEPTH;
  const rightArmInnerX = ZONE2_RIGHT_WALL_X - ZONE2_L_TABLE_ARM_DEPTH;
  CHAIR_L_BACK_ARM_X.forEach((x, index) => {
    addChair(`LTableBackChair${index + 1}`, x, backArmInnerZ + CHAIR_EDGE_OFFSET, Math.PI);
  });
  CHAIR_L_RIGHT_ARM_Z.forEach((z, index) => {
    addChair(`LTableRightChair${index + 1}`, rightArmInnerX - CHAIR_EDGE_OFFSET, z, Math.PI / 2);
  });

  [
    ['CenterTableChair', ROUND_TABLE_CENTER_POSITION, CHAIR_CENTER_TABLE_ANGLES],
    ['FrontLeftTableChair', ROUND_TABLE_FRONT_LEFT_POSITION, CHAIR_FRONT_LEFT_TABLE_ANGLES],
  ].forEach(([prefix, table, angles]) => {
    angles.forEach((degrees, index) => {
      const angle = THREE.MathUtils.degToRad(degrees);
      const x = table.x + Math.sin(angle) * CHAIR_ROUND_DISTANCE;
      const z = table.z + Math.cos(angle) * CHAIR_ROUND_DISTANCE;
      addChair(`${prefix}${index + 1}`, x, z, Math.atan2(table.x - x, table.z - z));
    });
  });

  return chairsGroup;
}

// Geometries and materials shared by every bottle and cup
function createPropAssets() {

  const createCupMaterial = (color) => {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.2,
    metalness: 0.0,
    clearcoat: 0.8,
    clearcoatRoughness: 0.12,
    side: THREE.DoubleSide
  });
  };

  const discRadius = CUP_RADIUS_BOTTOM - 0.005;

  return {
    bodyGeometry: new THREE.BoxGeometry(...BOTTLE_BODY_SIZE),
    neckGeometry: new THREE.BoxGeometry(...BOTTLE_NECK_SIZE),
    capGeometry: new THREE.BoxGeometry(...BOTTLE_CAP_SIZE),
    bottleMaterials: BOTTLE_COLORS.map((color) => createWoodMaterial(color, 0.35)),
    capMaterial: createWoodMaterial(BOTTLE_CAP_COLOR, 0.4),
    cupWallGeometry: new THREE.CylinderGeometry(
      CUP_RADIUS_TOP, CUP_RADIUS_BOTTOM, CUP_HEIGHT, CUP_SEGMENTS, 1, true
    ),
    cupBottomGeometry: new THREE.CylinderGeometry(
      discRadius, discRadius, CUP_BOTTOM_THICKNESS, CUP_SEGMENTS
    ),
    cupMaterials: CUP_COLORS.map(createCupMaterial),
  };
}

function addPropMesh(parent, geometry, material, y) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.y = y;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
}

// Body, neck and cap stacked with no gaps. Origin is the bottom center.
function createStackedBoxBottle(assets, colorIndex) {
  const bottle = new THREE.Group();
  bottle.name = 'Bottle';
  const bodyHeight = BOTTLE_BODY_SIZE[1];
  const neckHeight = BOTTLE_NECK_SIZE[1];
  const material = assets.bottleMaterials[colorIndex % assets.bottleMaterials.length];

  addPropMesh(bottle, assets.bodyGeometry, material, bodyHeight / 2);
  addPropMesh(bottle, assets.neckGeometry, material, bodyHeight + neckHeight / 2);
  addPropMesh(bottle, assets.capGeometry, assets.capMaterial,
    bodyHeight + neckHeight + BOTTLE_CAP_SIZE[1] / 2);
  return bottle;
}

// Hollow cup. Origin is the bottom center, on the table surface.
function createOpenCylinderCup(assets, colorIndex) {
  const cup = new THREE.Group();
  cup.name = 'Cup';
  const material = assets.cupMaterials[colorIndex % assets.cupMaterials.length];

  addPropMesh(cup, assets.cupWallGeometry, material, CUP_LIFT + CUP_HEIGHT / 2);
  addPropMesh(cup, assets.cupBottomGeometry, material, CUP_LIFT + CUP_BOTTOM_THICKNESS / 2);
  return cup;
}

function createCafeProps() {
  const propsGroup = new THREE.Group();
  propsGroup.name = 'CafeProps';
  const bottlesGroup = new THREE.Group();
  bottlesGroup.name = 'CafeShelfBottles'; // holds shelf bottles and brewing-table bottles
  const cupsGroup = new THREE.Group();
  cupsGroup.name = 'CafeTableCups';
  propsGroup.add(bottlesGroup, cupsGroup);

  const assets = createPropAssets();
  const shelfTopY = FLOOR_TOP_Y + ZONE1_WALL_SHELF_BOTTOM_Y +
    ZONE1_WALL_SHELF_BEAM_HEIGHT + ZONE1_WALL_SHELF_CAP_HEIGHT;
  // All solid tables share the same height; round tables have their own constant
  const solidTableY = FLOOR_TOP_Y + ZONE1_TABLE_HEIGHT;
  const zone2TableY = FLOOR_TOP_Y + ZONE2_TABLE_HEIGHT;
  const roundTableY = FLOOR_TOP_Y + ROUND_TABLE_HEIGHT;

  const addBottle = (x, y, z, scale = 1) => {
    const bottle = createStackedBoxBottle(assets, bottlesGroup.children.length);
    bottle.position.set(x, y, z);
    bottle.scale.setScalar(scale);
    bottlesGroup.add(bottle);
  };
  const addCup = (x, y, z) => {
    const cup = createOpenCylinderCup(assets, cupsGroup.children.length);
    cup.position.set(x, y, z);
    cupsGroup.add(cup);
  };

  // Shelf: back arm runs along x, left arm runs along z
  const shelfRow = ZONE1_WALL_SHELF_ORIGIN + SHELF_BOTTLE_INSET;
  for (let i = 0; i < SHELF_BOTTLES_PER_CLUSTER; i++) {
    const offset = i * SHELF_BOTTLE_SPACING;
    SHELF_BACK_CLUSTERS_X.forEach((x) => addBottle(x + offset, shelfTopY, shelfRow));
    SHELF_LEFT_CLUSTERS_Z.forEach((z) => addBottle(shelfRow, shelfTopY, z + offset));
  }

  ZONE1_BOTTLE_SPOTS.forEach(([x, z]) => addBottle(x, solidTableY, z, BOTTLE_TABLE_SCALE));
  ZONE1_CUP_SPOTS.forEach(([x, z]) => addCup(x, solidTableY, z));
  ZONE2_CUP_SPOTS.forEach(([x, z]) => addCup(x, zone2TableY, z));

  [
    [ROUND_TABLE_CENTER_POSITION, ROUND_CENTER_CUP_ANGLES],
    [ROUND_TABLE_FRONT_LEFT_POSITION, ROUND_FRONT_LEFT_CUP_ANGLES],
  ].forEach(([table, angles]) => {
    angles.forEach((degrees) => {
      const angle = THREE.MathUtils.degToRad(degrees);
      addCup(
        table.x + Math.sin(angle) * ROUND_CUP_DISTANCE,
        roundTableY,
        table.z + Math.cos(angle) * ROUND_CUP_DISTANCE
      );
    });
  });

  return propsGroup;
}

export function createCafeElements() {
  const elementsGroup = new THREE.Group();
  elementsGroup.name = 'CafeElements';

  elementsGroup.add(createChristmasTree());
  elementsGroup.add(createZone1BrewingArea());
  elementsGroup.add(createZone2SeatingArea());
  elementsGroup.add(createRoundTables());
  elementsGroup.add(createCafeChairs());
  elementsGroup.add(createCafeProps());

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
