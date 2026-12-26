import * as THREE from 'three';

export const GRID_SIZE = 30;
const GRID_HALF_SIZE = GRID_SIZE / 2;
const FLOOR_HEIGHT = 0.01;

const MODE = { IDLE: 'idle', DRIVE: 'drive', TURN: 'turn' };

const MAX_FRAME_TIME = 0.05;
const WAYPOINT_RADIUS = 0.3;
const FINAL_SNAP_DISTANCE = 0.03;
const MIN_FINAL_APPROACH_SPEED = 0.4;
const MIN_SPEED_RATIO_WHEN_MISALIGNED = 0.2;
const FACING_TOLERANCE = 0.02;
const HEAD_TURN_LIMIT = 0.6;
const HEAD_TURN_SMOOTHING = 0.15;
const CUP_PICKUP_DISTANCE = 0.8;

const WHEEL_RADIUS = 0.2;
const WHEEL_OFFSET_X = 0.36;
const WHEEL_WIDTH = 0.1;
const WHEEL_SEGMENTS = 12;

const TORSO_CENTER_HEIGHT = 0.83;
const TORSO_HEIGHT = 1.0;
const HEAD_HEIGHT = 0.28;

const UPPER_ARM_LENGTH = 0.3;
const FOREARM_LENGTH = 0.3;
const CARRIAGE_HOME_HEIGHT = 0.8;
const CARRIAGE_FRONT_OFFSET = 0.22;
const TRAY_FRONT_OFFSET = 0.2;
const TRAY_THICKNESS = 0.04;
const CUP_HEIGHT = 0.16;
const CUP_HEIGHT_ON_TRAY = TRAY_THICKNESS / 2 + CUP_HEIGHT / 2;

const ARM_FOLDED = { shoulder: 1.2, elbow: -2.0 };
const ARM_EXTENDED = { shoulder: 0.15, elbow: -0.15 };

const ARM_TIMELINE = {
  liftUp: { start: 0, end: 0.6 },
  extend: { start: 0.6, end: 1.3 },
  action: 1.4,
  retract: { start: 1.7, end: 2.4 },
  lowerDown: { start: 2.4, end: 3.0 },
  total: 3.0,
};

const COLORS = {
  base: 0x2c3e50,
  wheel: 0x222222,
  torso: 0x4a90d9,
  head: 0xe8edf2,
  eye: 0x222222,
  antennaPole: 0x888888,
  antennaTip: 0xd92b2b,
  carriage: 0x2c3e50,
  upperArm: 0x95a5a6,
  forearm: 0xb0bec5,
  tray: 0xcccccc,
  cup: 0xffffff,
};

export function cellToLocal({ row, col }) {
  return new THREE.Vector3(
    col + 0.5 - GRID_HALF_SIZE,
    FLOOR_HEIGHT,
    row + 0.5 - GRID_HALF_SIZE
  );
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function lerp(from, to, ratio) {
  return from + (to - from) * ratio;
}

function smoothstep(ratio) {
  return ratio * ratio * (3 - 2 * ratio);
}

function wrapAngle(angle) {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

function progress(time, range) {
  return smoothstep(clamp((time - range.start) / (range.end - range.start), 0, 1));
}

function createBox(width, height, depth, color, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, depth),
    new THREE.MeshStandardMaterial({ color, roughness: 0.6, flatShading: true })
  );
  mesh.position.set(x, y, z);
  return mesh;
}

function createJoint(x = 0, y = 0, z = 0) {
  const joint = new THREE.Group();
  joint.position.set(x, y, z);
  return joint;
}

function buildChassis() {
  const chassis = createJoint();
  chassis.add(createBox(0.62, 0.16, 0.6, COLORS.base, 0, 0.26, 0));

  const wheelGeometry = new THREE.CylinderGeometry(
    WHEEL_RADIUS,
    WHEEL_RADIUS,
    WHEEL_WIDTH,
    WHEEL_SEGMENTS
  );
  wheelGeometry.rotateZ(Math.PI / 2);
  const wheelMaterial = new THREE.MeshStandardMaterial({
    color: COLORS.wheel,
    flatShading: true,
  });

  const wheelLeft = new THREE.Mesh(wheelGeometry, wheelMaterial);
  wheelLeft.position.set(WHEEL_OFFSET_X, WHEEL_RADIUS, 0);
  const wheelRight = new THREE.Mesh(wheelGeometry, wheelMaterial);
  wheelRight.position.set(-WHEEL_OFFSET_X, WHEEL_RADIUS, 0);

  chassis.add(wheelLeft, wheelRight);
  return { chassis, wheelLeft, wheelRight };
}

function buildTorsoAndHead() {
  const torso = createJoint(0, TORSO_CENTER_HEIGHT, 0);
  torso.add(createBox(0.5, TORSO_HEIGHT, 0.4, COLORS.torso));

  const headHeightOnTorso = TORSO_HEIGHT / 2 + HEAD_HEIGHT / 2 + 0.02;
  const headPivot = createJoint(0, headHeightOnTorso, 0);
  headPivot.add(createBox(0.4, HEAD_HEIGHT, 0.34, COLORS.head));
  headPivot.add(createBox(0.26, 0.07, 0.02, COLORS.eye, 0, 0.02, 0.18));
  headPivot.add(createBox(0.03, 0.18, 0.03, COLORS.antennaPole, 0, 0.23, 0));
  headPivot.add(createBox(0.07, 0.07, 0.07, COLORS.antennaTip, 0, 0.35, 0));
  torso.add(headPivot);

  return { torso, headPivot };
}

function buildArm() {
  const carriage = createJoint(0, CARRIAGE_HOME_HEIGHT, CARRIAGE_FRONT_OFFSET);
  carriage.add(createBox(0.5, 0.1, 0.05, COLORS.carriage, 0, 0, -0.02));

  const shoulder = createJoint();
  shoulder.add(createBox(0.1, 0.08, UPPER_ARM_LENGTH, COLORS.upperArm, 0, 0, UPPER_ARM_LENGTH / 2));

  const elbow = createJoint(0, 0, UPPER_ARM_LENGTH);
  elbow.add(createBox(0.08, 0.07, FOREARM_LENGTH, COLORS.forearm, 0, 0, FOREARM_LENGTH / 2));

  const hand = createJoint(0, 0, FOREARM_LENGTH);

  const tray = createJoint(0, 0, TRAY_FRONT_OFFSET);
  tray.add(createBox(0.5, TRAY_THICKNESS, 0.4, COLORS.tray));

  const cup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.06, CUP_HEIGHT, 12),
    new THREE.MeshStandardMaterial({ color: COLORS.cup, roughness: 0.5, flatShading: true })
  );
  cup.name = 'ServedCup';
  cup.position.set(0, CUP_HEIGHT_ON_TRAY, 0);
  tray.add(cup);

  hand.add(tray);
  elbow.add(hand);
  shoulder.add(elbow);
  carriage.add(shoulder);

  return { carriage, shoulder, elbow, hand, tray, cup };
}

function computeCarriageMaxHeight(tableHeight, scale) {
  const extendedForearmAngle = ARM_EXTENDED.shoulder + ARM_EXTENDED.elbow;
  const handHeightFromShoulder =
    -UPPER_ARM_LENGTH * Math.sin(ARM_EXTENDED.shoulder) -
    FOREARM_LENGTH * Math.sin(extendedForearmAngle);
  return tableHeight / scale - handHeightFromShoulder - TRAY_THICKNESS / 2;
}

export function createCafeRobot({
  scale = 1.3,
  maxSpeed = 4,
  acceleration = 6,
  turnSpeed = 6,
  tableHeight = 1.8,
} = {}) {
  const group = new THREE.Group();
  group.name = 'ServiceRobot';

  const { chassis, wheelLeft, wheelRight } = buildChassis();
  const { torso, headPivot } = buildTorsoAndHead();
  const { carriage, shoulder, elbow, hand, tray, cup } = buildArm();
  chassis.add(torso, carriage);
  group.add(chassis);

  group.scale.setScalar(scale);
  group.position.copy(cellToLocal({ row: GRID_SIZE - 1, col: 20 }));

  const wheelRadiusInWorld = WHEEL_RADIUS * scale;
  const wheelOffsetInWorld = WHEEL_OFFSET_X * scale;
  const carriageMaxHeight = computeCarriageMaxHeight(tableHeight, scale);

  let mode = MODE.IDLE;
  let waypoints = [];
  let facingCell = null;
  let onArrive = null;
  let speed = 0;
  let armJob = null;
  let cupIsOnTable = false;

  function setArmPose(liftRatio, extendRatio) {
    carriage.position.y = lerp(CARRIAGE_HOME_HEIGHT, carriageMaxHeight, liftRatio);
    const shoulderAngle = lerp(ARM_FOLDED.shoulder, ARM_EXTENDED.shoulder, extendRatio);
    const elbowAngle = lerp(ARM_FOLDED.elbow, ARM_EXTENDED.elbow, extendRatio);
    shoulder.rotation.x = shoulderAngle;
    elbow.rotation.x = elbowAngle;
    hand.rotation.x = -(shoulderAngle + elbowAngle);
  }

  function placeCupOnTable() {
    const cafe = group.parent;
    if (!cafe || cupIsOnTable) return;
    cafe.attach(cup);
    cupIsOnTable = true;
  }

  function takeCupFromTable() {
    if (!cupIsOnTable) return;
    const cupPosition = cup.getWorldPosition(new THREE.Vector3());
    const trayPosition = tray.getWorldPosition(new THREE.Vector3());
    if (cupPosition.distanceTo(trayPosition) > CUP_PICKUP_DISTANCE) return;
    tray.attach(cup);
    cup.position.set(0, CUP_HEIGHT_ON_TRAY, 0);
    cup.quaternion.identity();
    cup.scale.set(1, 1, 1);
    cupIsOnTable = false;
  }

  function startArmJob(action, onDone) {
    armJob = { elapsed: 0, action, onDone, actionDone: false };
  }

  function advanceArmJob(dt) {
    armJob.elapsed += dt;
    const time = armJob.elapsed;

    const liftRatio =
      progress(time, ARM_TIMELINE.liftUp) - progress(time, ARM_TIMELINE.lowerDown);
    const extendRatio =
      progress(time, ARM_TIMELINE.extend) - progress(time, ARM_TIMELINE.retract);
    setArmPose(liftRatio, extendRatio);

    if (!armJob.actionDone && time >= ARM_TIMELINE.action) {
      armJob.actionDone = true;
      armJob.action();
    }

    if (time >= ARM_TIMELINE.total) {
      setArmPose(0, 0);
      const onDone = armJob.onDone;
      armJob = null;
      if (onDone) onDone();
    }
  }

  function spinWheels(distance, headingChange) {
    const turnArc = headingChange * wheelOffsetInWorld;
    wheelLeft.rotation.x += (distance - turnArc) / wheelRadiusInWorld;
    wheelRight.rotation.x += (distance + turnArc) / wheelRadiusInWorld;
  }

  function turnHeadToward(angle) {
    const target = clamp(angle, -HEAD_TURN_LIMIT, HEAD_TURN_LIMIT);
    headPivot.rotation.y = lerp(headPivot.rotation.y, target, HEAD_TURN_SMOOTHING);
  }

  function finishMovement() {
    const callback = onArrive;
    onArrive = null;
    if (callback) callback();
  }

  function advanceDrive(dt) {
    const target = waypoints[0];
    const isFinalWaypoint = waypoints.length === 1;
    const toTarget = target.clone().sub(group.position);
    toTarget.y = 0;
    const distance = toTarget.length();

    if (!isFinalWaypoint && distance < WAYPOINT_RADIUS) {
      waypoints.shift();
      return;
    }

    const headingError = wrapAngle(Math.atan2(toTarget.x, toTarget.z) - group.rotation.y);
    const headingChange = clamp(headingError, -turnSpeed * dt, turnSpeed * dt);
    group.rotation.y += headingChange;

    const alignment = Math.max(0, Math.cos(headingError));
    let targetSpeed =
      maxSpeed *
      (MIN_SPEED_RATIO_WHEN_MISALIGNED +
        (1 - MIN_SPEED_RATIO_WHEN_MISALIGNED) * alignment * alignment);
    if (isFinalWaypoint) {
      const brakingSpeed = Math.sqrt(2 * acceleration * distance);
      targetSpeed = Math.min(targetSpeed, Math.max(MIN_FINAL_APPROACH_SPEED, brakingSpeed));
    }
    speed += clamp(targetSpeed - speed, -acceleration * dt, acceleration * dt);

    let travelled = speed * dt;
    const reachedFinal =
      isFinalWaypoint && distance <= Math.max(travelled, FINAL_SNAP_DISTANCE);

    if (reachedFinal) {
      group.position.x = target.x;
      group.position.z = target.z;
      travelled = distance;
      speed = 0;
    } else {
      group.position.x += Math.sin(group.rotation.y) * travelled;
      group.position.z += Math.cos(group.rotation.y) * travelled;
    }

    spinWheels(travelled, headingChange);
    turnHeadToward(headingError);

    if (reachedFinal) {
      waypoints.shift();
      if (facingCell) {
        mode = MODE.TURN;
      } else {
        mode = MODE.IDLE;
        finishMovement();
      }
    }
  }

  function advanceTurn(dt) {
    const toFacingCell = cellToLocal(facingCell).sub(group.position);
    const headingError = wrapAngle(Math.atan2(toFacingCell.x, toFacingCell.z) - group.rotation.y);
    const headingChange = clamp(headingError, -turnSpeed * dt, turnSpeed * dt);
    group.rotation.y += headingChange;

    spinWheels(0, headingChange);
    turnHeadToward(0);

    if (Math.abs(headingError) < FACING_TOLERANCE) {
      facingCell = null;
      mode = MODE.IDLE;
      finishMovement();
    }
  }

  setArmPose(0, 0);

  return {
    group,

    get busy() {
      return mode !== MODE.IDLE || armJob !== null;
    },

    place(cell) {
      group.position.copy(cellToLocal(cell));
      waypoints = [];
      facingCell = null;
      onArrive = null;
      speed = 0;
      mode = MODE.IDLE;
    },

    follow(path, onDone = null, { facing = null } = {}) {
      waypoints = path.map(cellToLocal);
      facingCell = facing;
      onArrive = onDone;
      speed = waypoints.length > 0 ? speed : 0;

      if (waypoints.length > 0) {
        mode = MODE.DRIVE;
      } else if (facingCell) {
        mode = MODE.TURN;
      } else {
        mode = MODE.IDLE;
        finishMovement();
      }
    },

    deliver(onDone = null) {
      startArmJob(placeCupOnTable, onDone);
    },

    collect(onDone = null) {
      startArmJob(takeCupFromTable, onDone);
    },

    update(deltaTime) {
      const dt = Math.min(deltaTime, MAX_FRAME_TIME);
      if (armJob) advanceArmJob(dt);
      else if (mode === MODE.DRIVE) advanceDrive(dt);
      else if (mode === MODE.TURN) advanceTurn(dt);
    },

    dispose() {
      [group, cup].forEach((root) => {
        root.traverse((object) => {
          object.geometry?.dispose();
          object.material?.dispose();
        });
      });
      cup.removeFromParent();
      group.removeFromParent();
    },
  };
}

function buildDemoRoute() {
  const route = [];
  for (let row = 29; row >= 22; row--) route.push({ row, col: 20 });
  for (let col = 19; col >= 14; col--) route.push({ row: 22, col });
  for (let row = 21; row >= 9; row--) route.push({ row, col: 14 });
  route.push({ row: 9, col: 13 });
  return route;
}

export function runDemoLoop(robot) {
  const routeToTable = buildDemoRoute();
  const routeBack = [...routeToTable].reverse().slice(1);
  const tableCell = { row: 7, col: 13 };

  function startCycle() {
    robot.place(routeToTable[0]);
    robot.follow(routeToTable.slice(1), deliverCup, { facing: tableCell });
  }

  function deliverCup() {
    robot.deliver(waitThenCollectCup);
  }

  function waitThenCollectCup() {
    setTimeout(() => robot.collect(driveBack), 1500);
  }

  function driveBack() {
    robot.follow(routeBack, () => setTimeout(startCycle, 1000));
  }

  startCycle();
}
