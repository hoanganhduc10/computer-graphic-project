import * as THREE from 'three';

// Khớp với cafeScene.js: lưới 30x30, mỗi ô 1 đơn vị, tâm quán ở (0, 0), sàn ở y = 0.
// row chạy theo z, col chạy theo x. Robot nằm trong nhóm quán nên dùng chung hệ tọa độ này.
export const GRID_SIZE = 30;
const HALF = GRID_SIZE / 2;
const FLOOR_Y = 0.01;

export function cellToLocal({ row, col }) {
  return new THREE.Vector3(col + 0.5 - HALF, FLOOR_Y, row + 0.5 - HALF);
}

const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (k) => k * k * (3 - 2 * k);
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// Tiến độ 0..1 của đoạn thời gian [a, b], có làm mượt đầu và cuối
const phase = (t, a, b) => smooth(clamp((t - a) / (b - a), 0, 1));

function box(w, h, d, color, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color, roughness: 0.6, flatShading: true })
  );
  mesh.position.set(x, y, z);
  return mesh;
}

// Khớp nối: Group rỗng đặt ở vị trí bản lề, các phần con xoay theo nó
function joint(x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  return g;
}

/**
 * Robot phục vụ, mặt quay về +z.
 *
 * Phân cấp:
 *   group (vị trí, hướng)
 *   └ chassis
 *      ├ đế, bánh trái, bánh phải
 *      ├ torso ─ headPivot ─ đầu, mắt, anten
 *      └ carriage (nâng lên xuống)
 *         └ shoulder ─ cánh tay trên
 *            └ elbow ─ cẳng tay
 *               └ hand (luôn giữ ngang) ─ tray ─ cốc
 *
 * API: follow(path, done, { facing }), deliver(done), collect(done), update(dt), place(cell)
 */
export function createCafeRobot({
  scale = 1.3,
  maxSpeed = 4,       // đơn vị/giây
  accel = 6,
  turnSpeed = 6,      // rad/giây
  tableHeight = 1.8,  // mặt bàn trong cafeElements.js
} = {}) {
  const group = new THREE.Group();
  group.name = 'ServiceRobot';
  const chassis = joint();
  group.add(chassis);

  // Đế và bánh xe
  chassis.add(box(0.62, 0.16, 0.6, 0x2c3e50, 0, 0.26, 0));
  const wheelGeometry = new THREE.CylinderGeometry(0.2, 0.2, 0.1, 12);
  wheelGeometry.rotateZ(Math.PI / 2);
  const wheelMaterial = new THREE.MeshStandardMaterial({ color: 0x222222, flatShading: true });
  const makeWheel = (x) => {
    const w = new THREE.Mesh(wheelGeometry, wheelMaterial);
    w.position.set(x, 0.2, 0);
    return w;
  };
  const wheelLeft = makeWheel(0.36);   // +x là bên trái khi robot quay mặt về +z
  const wheelRight = makeWheel(-0.36);
  chassis.add(wheelLeft, wheelRight);

  // Thân, đầu
  const torso = joint(0, 0.83, 0);
  torso.add(box(0.5, 1.0, 0.4, 0x4a90d9));
  const headPivot = joint(0, 0.66, 0);
  headPivot.add(box(0.4, 0.28, 0.34, 0xe8edf2, 0, 0.0, 0));
  headPivot.add(box(0.26, 0.07, 0.02, 0x222222, 0, 0.02, 0.18)); // mắt
  headPivot.add(box(0.03, 0.18, 0.03, 0x888888, 0, 0.23, 0));    // anten
  headPivot.add(box(0.07, 0.07, 0.07, 0xd92b2b, 0, 0.35, 0));
  torso.add(headPivot);
  chassis.add(torso);

  // Cơ cấu nâng và cánh tay hai khớp
  const L1 = 0.3;
  const L2 = 0.3;
  const LIFT_HOME = 0.8;
  const ARM_HOME = { shoulder: 1.2, elbow: -2.0 };
  const ARM_REACH = { shoulder: 0.15, elbow: -0.15 };

  const carriage = joint(0, LIFT_HOME, 0.22);
  carriage.add(box(0.5, 0.1, 0.05, 0x2c3e50, 0, 0, -0.02));
  const shoulder = joint();
  shoulder.add(box(0.1, 0.08, L1, 0x95a5a6, 0, 0, L1 / 2));
  const elbow = joint(0, 0, L1);
  elbow.add(box(0.08, 0.07, L2, 0xb0bec5, 0, 0, L2 / 2));
  const hand = joint(0, 0, L2);
  const tray = joint(0, 0, 0.2);


  const trayMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xc5cbd1,
    roughness: 0.22,
    metalness: 0.65,
    clearcoat: 0.5
  });

  const trayMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 0.04, 0.4),
    trayMaterial
  );

  tray.add(trayMesh);
  
  const cup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.06, 0.16, 12),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, flatShading: true })
  );
  cup.name = 'ServedCup';
  cup.position.set(0, 0.1, 0);
  tray.add(cup);
  hand.add(tray);
  elbow.add(hand);
  shoulder.add(elbow);
  carriage.add(shoulder);
  chassis.add(carriage);

  // Độ cao nâng để mặt khay ngang mặt bàn khi duỗi tay
  const reachTotal = ARM_REACH.shoulder + ARM_REACH.elbow;
  const handDrop =
    -L1 * Math.sin(ARM_REACH.shoulder) - L2 * Math.sin(reachTotal); // độ cao tay so với vai
  const LIFT_MAX = tableHeight / scale - handDrop - 0.02;

  function setPose(kLift, kArm) {
    carriage.position.y = lerp(LIFT_HOME, LIFT_MAX, kLift);
    const a1 = lerp(ARM_HOME.shoulder, ARM_REACH.shoulder, kArm);
    const a2 = lerp(ARM_HOME.elbow, ARM_REACH.elbow, kArm);
    shoulder.rotation.x = a1;
    elbow.rotation.x = a2;
    hand.rotation.x = -(a1 + a2); // bù góc để khay luôn nằm ngang
  }
  setPose(0, 0);

  group.scale.setScalar(scale);
  group.position.copy(cellToLocal({ row: GRID_SIZE - 1, col: 20 }));

  const wheelRadius = 0.2 * scale;
  const halfTrack = 0.36 * scale;

  // Trạng thái di chuyển
  let queue = [];
  let onArrive = null;
  let facingCell = null;
  let mode = 'idle'; // idle | drive | turn
  let speed = 0;

  // Trạng thái cánh tay
  let armJob = null;
  const cupsOnTables = [];

  function startArmJob(action, done) {
    armJob = { t: 0, action, done, acted: false };
  }

  function placeCup() {
    const parent = group.parent;
    if (!parent) return;
    group.updateWorldMatrix(true, true);
    parent.attach(cup); // giữ nguyên vị trí thế giới, đổi cha sang quán
    cupsOnTables.push(cup);
  }

  function takeCup() {
    const i = cupsOnTables.indexOf(cup);
    if (i < 0) return;
    cupsOnTables.splice(i, 1);
    tray.attach(cup);
    cup.position.set(0, 0.1, 0);
    cup.quaternion.identity();
    cup.scale.set(1, 1, 1);
  }

  function updateArm(dt) {
    armJob.t += dt;
    const t = armJob.t;
    setPose(phase(t, 0, 0.6) - phase(t, 2.4, 3.0), phase(t, 0.6, 1.3) - phase(t, 1.7, 2.4));
    if (!armJob.acted && t >= 1.4) {
      armJob.acted = true;
      if (armJob.action === 'place') placeCup();
      else takeCup();
    }
    if (t >= 3.0) {
      setPose(0, 0);
      const f = armJob.done;
      armJob = null;
      if (f) f();
    }
  }

  function updateDrive(dt) {
    const target = queue[0];
    const isLast = queue.length === 1;
    const to = target.clone().sub(group.position);
    to.y = 0;
    const dist = to.length();

    if (!isLast && dist < 0.45) { queue.shift(); return; }

    // Bẻ lái dần về hướng điểm đích, chậm lại khi lệch hướng nhiều
    const err = wrapAngle(Math.atan2(to.x, to.z) - group.rotation.y);
    const dHeading = clamp(err, -turnSpeed * dt, turnSpeed * dt);
    group.rotation.y += dHeading;

    const align = Math.max(0, Math.cos(err));
    let vTarget = maxSpeed * (0.2 + 0.8 * align * align);
    if (isLast) vTarget = Math.min(vTarget, Math.max(0.4, Math.sqrt(2 * accel * dist)));
    speed += clamp(vTarget - speed, -accel * dt, accel * dt);

    let step = speed * dt;
    if (isLast && dist <= Math.max(step, 0.03)) {
      group.position.x = target.x;
      group.position.z = target.z;
      step = dist;
      speed = 0;
      queue.shift();
      mode = facingCell ? 'turn' : 'idle';
      if (mode === 'idle') finishMove();
    } else {
      group.position.x += Math.sin(group.rotation.y) * step;
      group.position.z += Math.cos(group.rotation.y) * step;
    }

    // Bánh xe quay theo quãng đường; bánh ngoài quay nhiều hơn khi rẽ
    const turnArc = dHeading * halfTrack;
    wheelLeft.rotation.x += (step - turnArc) / wheelRadius;
    wheelRight.rotation.x += (step + turnArc) / wheelRadius;
    headPivot.rotation.y = lerp(headPivot.rotation.y, clamp(err, -0.6, 0.6), 0.15);
  }

  function updateTurn(dt) {
    const to = cellToLocal(facingCell).sub(group.position);
    const err = wrapAngle(Math.atan2(to.x, to.z) - group.rotation.y);
    const dHeading = clamp(err, -turnSpeed * dt, turnSpeed * dt);
    group.rotation.y += dHeading;
    wheelLeft.rotation.x -= (dHeading * halfTrack) / wheelRadius;
    wheelRight.rotation.x += (dHeading * halfTrack) / wheelRadius;
    headPivot.rotation.y = lerp(headPivot.rotation.y, 0, 0.15);
    if (Math.abs(err) < 0.02) {
      facingCell = null;
      mode = 'idle';
      finishMove();
    }
  }

  function finishMove() {
    const f = onArrive;
    onArrive = null;
    if (f) f();
  }

  return {
    group,

    place(cell) {
      group.position.copy(cellToLocal(cell));
    },

    // path: [{row, col}, ...]; facing: ô cần quay mặt tới khi đến nơi (ví dụ ô có bàn)
    follow(path, done = null, { facing = null } = {}) {
      queue = path.map(cellToLocal);
      onArrive = done;
      facingCell = facing;
      mode = queue.length ? 'drive' : facing ? 'turn' : 'idle';
    },

    // Đưa cốc ra đặt lên bàn rồi thu tay về
    deliver(done = null) { startArmJob('place', done); },

    // Duỗi tay lấy cốc ở bàn về khay
    collect(done = null) { startArmJob('take', done); },

    get busy() { return mode !== 'idle' || armJob !== null; },

    update(dt) {
      dt = Math.min(dt, 0.05);
      if (armJob) updateArm(dt);
      else if (mode === 'drive') updateDrive(dt);
      else if (mode === 'turn') updateTurn(dt);
    },
  };
}

// Chạy thử khi chưa có A*: đi từ cửa trước vào lối giữa quán, đặt cốc, lấy cốc, quay về.
// Khi ghép thì thay bằng đường đi do Người 1 tính.
export function runDemoLoop(robot) {
  const out = [];
  for (let row = 29; row >= 22; row--) out.push({ row, col: 20 });
  for (let col = 19; col >= 14; col--) out.push({ row: 22, col });
  for (let row = 21; row >= 9; row--) out.push({ row, col: 14 });
  out.push({ row: 9, col: 13 });
  const back = [...out].reverse().slice(1);

  function cycle() {
    robot.place(out[0]);
    robot.follow(out.slice(1), () =>
      robot.deliver(() =>
        setTimeout(() =>
          robot.collect(() =>
            robot.follow(back, () => setTimeout(cycle, 1000))
          ), 1500)
      ),
      { facing: { row: 7, col: 13 } }
    );
  }
  cycle();
}
