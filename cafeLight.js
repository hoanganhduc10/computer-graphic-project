import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Decorative lights, in cafe local space (floor at y = 0). Always on: no day/night hooks.

// Shell dimensions (mirror the constants in cafeScene.js; update both together)
const HALF_GRID = 15;
const WALL_THICKNESS = 0.4;
const WALL_HEIGHT = 14.0;
const ROOF_BASE_Y = WALL_HEIGHT + 0.1;
const ROOF_RISE = 5.0;
const ROOF_OVERHANG = 1.0;
const ROOF_HALF_DEPTH = HALF_GRID + WALL_THICKNESS + ROOF_OVERHANG; // 16.4

// Exterior string lights
const STRING_OUTWARD_OFFSET = 0.35;   // past the roof overhang on all four sides
const STRING_DROP = 0.15;             // anchors sit slightly below the roofline
const STRING_SAG = 0.55;
const STRING_SPANS_PER_EAVE = 7;      // front and back
const STRING_SPANS_PER_RAKE = 4;      // each half of a gable side
const STRING_BULBS_PER_SPAN = 4;
const STRING_WIRE_RADIUS = 0.045;
const STRING_BULB_RADIUS = 0.2;
const WIRE_COLOR = 0x181818;
const STRING_BULB_COLOR = 0xffdf7a;
const STRING_BULB_EMISSIVE = 0xffb833;
const BULB_EMISSIVE_INTENSITY = 1.8;
const BULB_WIDTH_SEGMENTS = 12;
const BULB_HEIGHT_SEGMENTS = 10;

// Interior string lights: same wire, sag and bulbs as the exterior
const INTERIOR_WALL_INSET = 0.35;     // inward from the wall inner faces
const INTERIOR_ANCHOR_Y = 13.2;       // lowest bulb is about y = 12.25
const INTERIOR_SPANS_PER_WALL = 6;

// Chandelier
const CHANDELIER_HUB_Y = 12.0;        // arms reach down to about y = 9
const CHANDELIER_CEILING_Y = 18.85;   // just under the ridge (roof underside is about 18.9)
const CHANDELIER_ARM_COUNT = 6;
const CHANDELIER_ARM_WIDTH = 0.34;
const CHANDELIER_ARM_THICKNESS = 0.16;
const CHANDELIER_ARM_SEGMENTS = 14;
// Arm side profile as [distance from center, height relative to hub]
const CHANDELIER_ARM_PROFILE = [
  [0.15, 0], [1.0, -0.55], [2.0, -1.9], [2.8, -2.85], [3.25, -2.6], [3.2, -2.0],
];
const CHANDELIER_METAL_COLOR = 0x22201f;
const CHANDELIER_BULB_EMISSIVE = 0xffc44d;
const CHANDELIER_BULB_RADIUS = 0.22;
const CHANDELIER_LIGHT_COLOR = 0xffbe55;
const CHANDELIER_LIGHT_INTENSITY = 40;
const CHANDELIER_LIGHT_DISTANCE = 22;

function createBulbMaterial(color, emissive) {
  return new THREE.MeshStandardMaterial({
    color,
    emissive,
    emissiveIntensity: BULB_EMISSIVE_INTENSITY,
    roughness: 0.4,
    flatShading: true,
  });
}

function createBulbInstances(name, positions, radius, material) {
  const mesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(radius, BULB_WIDTH_SEGMENTS, BULB_HEIGHT_SEGMENTS),
    material,
    positions.length
  );
  mesh.name = name;
  const matrix = new THREE.Matrix4();
  positions.forEach((position, index) => {
    mesh.setMatrixAt(index, matrix.makeTranslation(position.x, position.y, position.z));
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  return mesh;
}

// Merges the parts into one mesh (one draw call) and frees the parts
function createMergedMesh(name, parts, material) {
  const geometry = mergeGeometries(parts);
  parts.forEach((part) => part.dispose());
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  return mesh;
}

// Roofline height on a gable side; front and back eaves are the |z| >= ROOF_HALF_DEPTH case
function getRoofLineY(z) {
  const depthRatio = Math.min(Math.abs(z) / ROOF_HALF_DEPTH, 1);
  return ROOF_BASE_Y + ROOF_RISE * (1 - depthRatio) - STRING_DROP;
}

// Anchor points once around the house
function getStringAnchors() {
  const edge = ROOF_HALF_DEPTH + STRING_OUTWARD_OFFSET; // half width equals half depth
  const anchors = [];
  const addRun = (x0, z0, x1, z1, spans) => {
    for (let i = 0; i < spans; i++) {
      const x = THREE.MathUtils.lerp(x0, x1, i / spans);
      const z = THREE.MathUtils.lerp(z0, z1, i / spans);
      anchors.push(new THREE.Vector3(x, getRoofLineY(z), z));
    }
  };

  addRun(-edge, edge, edge, edge, STRING_SPANS_PER_EAVE);   // front
  addRun(edge, edge, edge, 0, STRING_SPANS_PER_RAKE);       // right, up to the ridge
  addRun(edge, 0, edge, -edge, STRING_SPANS_PER_RAKE);      // right, down
  addRun(edge, -edge, -edge, -edge, STRING_SPANS_PER_EAVE); // back
  addRun(-edge, -edge, -edge, 0, STRING_SPANS_PER_RAKE);    // left, up
  addRun(-edge, 0, -edge, edge, STRING_SPANS_PER_RAKE);     // left, down
  return anchors;
}

// Square loop just inside the four walls
function getInteriorStringAnchors() {
  const edge = HALF_GRID - INTERIOR_WALL_INSET;
  const corners = [[-edge, edge], [edge, edge], [edge, -edge], [-edge, -edge]];
  return corners.flatMap(([x0, z0], index) => {
    const [x1, z1] = corners[(index + 1) % corners.length];
    return Array.from({ length: INTERIOR_SPANS_PER_WALL }, (_, i) => {
      const t = i / INTERIOR_SPANS_PER_WALL;
      return new THREE.Vector3(
        THREE.MathUtils.lerp(x0, x1, t), INTERIOR_ANCHOR_Y, THREE.MathUtils.lerp(z0, z1, t)
      );
    });
  });
}

// Drooping wire and bulbs along a closed loop of anchor points
function createStringLights({ name, wireName, bulbName, anchors }) {
  const group = new THREE.Group();
  group.name = name;

  const wireParts = [];
  const bulbPositions = [];
  const sagPoint = (start, end, t) => {
    const point = new THREE.Vector3().lerpVectors(start, end, t);
    point.y -= STRING_SAG * 4 * t * (1 - t);
    return point;
  };

  anchors.forEach((start, index) => {
    const end = anchors[(index + 1) % anchors.length];
    const curve = new THREE.CatmullRomCurve3(
      [0, 0.25, 0.5, 0.75, 1].map((t) => sagPoint(start, end, t))
    );
    wireParts.push(new THREE.TubeGeometry(curve, 12, STRING_WIRE_RADIUS, 5, false));

    for (let i = 0; i < STRING_BULBS_PER_SPAN; i++) {
      const point = sagPoint(start, end, (i + 0.5) / STRING_BULBS_PER_SPAN);
      point.y -= STRING_BULB_RADIUS;
      bulbPositions.push(point);
    }
  });

  const wireMaterial = new THREE.MeshStandardMaterial({ color: WIRE_COLOR, roughness: 0.8 });
  group.add(createMergedMesh(wireName, wireParts, wireMaterial));
  group.add(createBulbInstances(
    bulbName, bulbPositions, STRING_BULB_RADIUS,
    createBulbMaterial(STRING_BULB_COLOR, STRING_BULB_EMISSIVE)
  ));
  return group;
}

// Rectangular cross-section swept along a curve lying in the XY plane, with end caps
function createSweptBarGeometry(curve, width, thickness, segments) {
  const rings = [];
  for (let i = 0; i <= segments; i++) {
    const center = curve.getPoint(i / segments);
    const tangent = curve.getTangent(i / segments);
    const side = new THREE.Vector3(-tangent.y, tangent.x, 0)
      .normalize()
      .multiplyScalar(thickness / 2);
    const depth = new THREE.Vector3(0, 0, width / 2);
    rings.push([
      center.clone().add(side).add(depth),
      center.clone().sub(side).add(depth),
      center.clone().sub(side).sub(depth),
      center.clone().add(side).sub(depth),
    ]);
  }

  const vertices = [];
  const addQuad = (a, b, c, d) => {
    [a, c, b, a, d, c].forEach((point) => vertices.push(point.x, point.y, point.z));
  };
  for (let i = 0; i < segments; i++) {
    for (let corner = 0; corner < 4; corner++) {
      const next = (corner + 1) % 4;
      addQuad(rings[i][corner], rings[i + 1][corner], rings[i + 1][next], rings[i][next]);
    }
  }
  addQuad(...rings[0]);
  addQuad(...[...rings[segments]].reverse());

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  // UVs are unused but needed so this can merge with box and cylinder parts
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute((vertices.length / 3) * 2, 2));
  geometry.computeVertexNormals();
  return geometry;
}

function createCenterChandelier() {
  const group = new THREE.Group();
  group.name = 'CenterChandelier';

  const curve = new THREE.CatmullRomCurve3(
    CHANDELIER_ARM_PROFILE.map(([r, y]) => new THREE.Vector3(r, CHANDELIER_HUB_Y + y, 0))
  );
  const armGeometry = createSweptBarGeometry(
    curve, CHANDELIER_ARM_WIDTH, CHANDELIER_ARM_THICKNESS, CHANDELIER_ARM_SEGMENTS
  );
  const tip = curve.getPoint(1);

  // Non-indexed cylinder or box placed at height y, ready to merge with the arms
  const place = (geometry, x, y) => {
    const part = geometry.toNonIndexed();
    geometry.dispose();
    part.translate(x, y, 0);
    return part;
  };

  const stemLength = CHANDELIER_CEILING_Y - CHANDELIER_HUB_Y;
  const metalParts = [
    place(new THREE.CylinderGeometry(0.6, 0.6, 0.18, 8), 0, CHANDELIER_CEILING_Y - 0.09),
    place(new THREE.BoxGeometry(0.12, stemLength, 0.12), 0, CHANDELIER_HUB_Y + stemLength / 2),
    place(new THREE.CylinderGeometry(0.22, 0.42, 0.5, 8), 0, CHANDELIER_HUB_Y), // top hub
    place(new THREE.BoxGeometry(0.1, 1.2, 0.1), 0, CHANDELIER_HUB_Y - 0.8),     // center drop
    place(new THREE.CylinderGeometry(0.15, 0.32, 0.25, 8), 0, CHANDELIER_HUB_Y - 1.45),
  ];

  const bulbPositions = [new THREE.Vector3(0, CHANDELIER_HUB_Y - 1.75, 0)];
  const up = new THREE.Vector3(0, 1, 0);

  for (let arm = 0; arm < CHANDELIER_ARM_COUNT; arm++) {
    const angle = (arm / CHANDELIER_ARM_COUNT) * Math.PI * 2;
    const socket = place(new THREE.CylinderGeometry(0.3, 0.18, 0.22, 8), tip.x, tip.y);
    [armGeometry.clone(), socket].forEach((part) => {
      part.rotateY(angle);
      metalParts.push(part);
    });

    // Cluster of three bulbs sitting on each tip
    [[-0.17, 0.25, 0.12], [0.17, 0.27, 0.1], [0, 0.34, -0.18]].forEach(([dx, dy, dz]) => {
      bulbPositions.push(
        new THREE.Vector3(tip.x + dx, tip.y + dy, dz).applyAxisAngle(up, angle)
      );
    });
  }
  armGeometry.dispose();

  const metalMaterial = new THREE.MeshStandardMaterial({
    color: CHANDELIER_METAL_COLOR,
    roughness: 0.5,
    metalness: 0.4,
    flatShading: true,
  });
  group.add(createMergedMesh('ChandelierFrame', metalParts, metalMaterial));
  group.add(createBulbInstances(
    'ChandelierBulbs', bulbPositions, CHANDELIER_BULB_RADIUS,
    createBulbMaterial(STRING_BULB_COLOR, CHANDELIER_BULB_EMISSIVE)
  ));

  const light = new THREE.PointLight(
    CHANDELIER_LIGHT_COLOR, CHANDELIER_LIGHT_INTENSITY, CHANDELIER_LIGHT_DISTANCE
  );
  light.name = 'ChandelierLight';
  light.position.set(0, CHANDELIER_HUB_Y - 2.3, 0);
  group.add(light);

  return group;
}

/**
 * @param {{ stringLights?: boolean, interiorStringLights?: boolean, chandelier?: boolean }} [options] set false to skip a part
 * @returns {THREE.Group}
 */
export function createCafeLights({
  stringLights = true,
  interiorStringLights = true,
  chandelier = true,
} = {}) {
  const lights = new THREE.Group();
  lights.name = 'CafeLights';
  if (stringLights) {
    lights.add(createStringLights({
      name: 'ExteriorStringLights',
      wireName: 'StringWires',
      bulbName: 'StringBulbs',
      anchors: getStringAnchors(),
    }));
  }
  if (interiorStringLights) {
    lights.add(createStringLights({
      name: 'InteriorStringLights',
      wireName: 'InteriorStringWires',
      bulbName: 'InteriorStringBulbs',
      anchors: getInteriorStringAnchors(),
    }));
  }
  if (chandelier) lights.add(createCenterChandelier());
  return lights;
}

export function disposeCafeLights(group) {
  group.traverse((object) => {
    if (object.isInstancedMesh) object.dispose();
    object.geometry?.dispose();
    object.material?.dispose();
  });
}