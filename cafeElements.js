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
const ROUND_TABLE_BASE_RADIUS = 4.0;      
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
function createWoodMaterial(color, roughness = 0.7) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness: 0.05,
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

  // Solid cylinder base
  const baseMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(baseRadius, baseRadius, baseHeight, segments),
    baseMaterial
  );
  baseMesh.name = `${name}Base`;
  baseMesh.position.y = baseHeight / 2;
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  tableGroup.add(baseMesh);

  // Thin cylinder top, overhanging the base evenly
  const topMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(baseRadius + overhang, baseRadius + overhang, topThickness, segments),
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

export function createCafeElements() {
  const elementsGroup = new THREE.Group();
  elementsGroup.name = 'CafeElements';

  elementsGroup.add(createChristmasTree());
  elementsGroup.add(createZone1BrewingArea());
  elementsGroup.add(createZone2SeatingArea());
  elementsGroup.add(createRoundTables());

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
