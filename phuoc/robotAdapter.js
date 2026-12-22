/**
 * phuoc/robotAdapter.js
 * Lớp Adapter tách biệt hoàn toàn logic tìm đường (Phước) với mô hình Robot 3D (Vũ).
 * - Khi chưa merge Robot thật: tự dựng Placeholder Robot tối giản (low-poly, nhẹ GPU) để test ngay.
 * - Khi merge Robot của Vũ: chỉ cần truyền object Robot của Vũ vào `createRobotAdapter(vuRobot, options)`
 *   và khai báo `forwardAxis` ('+z' / '-z' / '+x' / '-x') + tên bánh xe / hàm animation.
 */

import * as DefaultTHREE from 'three';

const FORWARD_YAW_OFFSET = {
  '+z': 0,
  '-z': Math.PI,
  '+x': -Math.PI / 2,
  '-x': Math.PI / 2,
};

/**
 * Chuẩn hóa góc về khoảng [-PI, PI] để nội suy xoay mượt không bị quay vòng 360 độ.
 */
function normalizeAngle(angle) {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Tạo Placeholder Service Robot low-poly nhẹ (mặt trước hướng +Z, gốc tọa độ ở đáy bánh xe y = 0).
 * Chỉ dùng khi chưa có Robot thật từ nhánh khác.
 */
export function createPlaceholderRobot(THREE = DefaultTHREE) {
  const root = new THREE.Group();
  root.name = 'PlaceholderServiceRobot';
  root.userData.isPlaceholderRobot = true;

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xf4f7fb,
    roughness: 0.45,
    metalness: 0.15,
    flatShading: true,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0x26354d,
    roughness: 0.5,
    metalness: 0.25,
    flatShading: true,
  });
  const wheelMat = new THREE.MeshStandardMaterial({
    color: 0x1d232b,
    roughness: 0.85,
    metalness: 0.1,
    flatShading: true,
  });
  const statusMat = new THREE.MeshStandardMaterial({
    color: 0x00f5d4,
    emissive: 0x00f5d4,
    emissiveIntensity: 0.85,
    roughness: 0.2,
  });
  const trayMat = new THREE.MeshStandardMaterial({
    color: 0x7b4c2d,
    roughness: 0.6,
    metalness: 0.05,
    flatShading: true,
  });
  const cupMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.35,
    flatShading: true,
  });

  // Bánh xe trái/phải (bán kính 0.22 -> tâm y = 0.22, xoay quanh trục X)
  const wheelRadius = 0.22;
  const wheelGeo = new THREE.CylinderGeometry(wheelRadius, wheelRadius, 0.14, 10);
  wheelGeo.rotateZ(Math.PI / 2);

  const leftWheel = new THREE.Mesh(wheelGeo, wheelMat);
  leftWheel.name = 'RobotWheelLeft';
  leftWheel.position.set(-0.46, wheelRadius, 0);
  leftWheel.castShadow = true;
  root.add(leftWheel);

  const rightWheel = new THREE.Mesh(wheelGeo, wheelMat);
  rightWheel.name = 'RobotWheelRight';
  rightWheel.position.set(0.46, wheelRadius, 0);
  rightWheel.castShadow = true;
  root.add(rightWheel);

  // Phần thân trên (để có thể nhún nhẹ khi giao đồ)
  const upperBody = new THREE.Group();
  upperBody.name = 'RobotUpperBody';
  root.add(upperBody);

  // Đế + thân trụ
  const chassis = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.5, 0.85, 10), bodyMat);
  chassis.position.y = 0.62;
  chassis.castShadow = true;
  upperBody.add(chassis);

  // Vành eo tối màu
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.47, 0.14, 10), accentMat);
  belt.position.y = 0.55;
  upperBody.add(belt);

  // Đầu robot
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.44, 0.56), bodyMat);
  head.position.set(0, 1.32, 0.02);
  head.castShadow = true;
  upperBody.add(head);

  // Kính mặt trước (+Z) giúp nhận biết rõ hướng di chuyển
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.22, 0.06), accentMat);
  visor.position.set(0, 1.33, 0.3);
  upperBody.add(visor);

  // Dải mắt LED phát sáng ở mặt trước (+Z)
  const eyeBar = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.03), statusMat);
  eyeBar.name = 'RobotStatusLED';
  eyeBar.position.set(0, 1.33, 0.33);
  upperBody.add(eyeBar);

  // Ăng-ten đèn báo trên đỉnh đầu
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.22, 6), accentMat);
  antenna.position.set(0, 1.65, 0);
  upperBody.add(antenna);

  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), statusMat);
  beacon.position.set(0, 1.78, 0);
  upperBody.add(beacon);

  // Khay phục vụ cafe phía trước (+Z)
  const trayGroup = new THREE.Group();
  trayGroup.name = 'RobotServingTray';
  trayGroup.position.set(0, 0.92, 0.52);
  upperBody.add(trayGroup);

  const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.05, 10), trayMat);
  trayGroup.add(tray);

  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.18, 8), cupMat);
  cup.position.set(0, 0.11, 0);
  trayGroup.add(cup);

  // Ghi metadata chuẩn để Adapter tự nhận diện
  root.userData.robotMeta = {
    forwardAxis: '+z',
    wheelRadius,
    wheelSpinAxis: 'x',
    wheels: [leftWheel, rightWheel],
    upperBody,
    statusMaterial: statusMat,
  };

  root.userData.disposePlaceholder = () => {
    const geometries = new Set();
    const materials = new Set();
    root.traverse((obj) => {
      if (obj.isMesh) {
        if (obj.geometry) geometries.add(obj.geometry);
        if (obj.material) materials.add(obj.material);
      }
    });
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
  };

  return root;
}

/**
 * Bọc bất kỳ mô hình Robot 3D nào (Robot thật của Vũ hoặc Placeholder) thành giao diện thống nhất.
 * @param {import('three').Object3D} robotObject
 * @param {object} [options]
 * @param {'+z'|'-z'|'+x'|'-x'} [options.forwardAxis='+z'] - Hướng mặt trước của mô hình Robot
 * @param {number} [options.yawOffset] - Góc bù trục Y thủ công (radian), ưu tiên hơn forwardAxis
 * @param {number} [options.wheelRadius=0.22] - Bán kính bánh xe để tính tốc độ quay thực tế
 * @param {'x'|'z'} [options.wheelSpinAxis='x'] - Trục quay của bánh xe
 * @param {Array<import('three').Object3D>} [options.wheels] - Danh sách mesh bánh xe (tự dò theo tên nếu bỏ qua)
 * @param {number} [options.turnSpeed=10] - Tốc độ xoay đầu robot (rad/s)
 * @param {number} [options.baseY=0.01] - Độ cao mặt sàn trong hệ tọa độ cha của robot
 * @param {(info: {speed: number, delta: number, isMoving: boolean, isServing: boolean, elapsedTime: number}) => void} [options.onAnimate]
 */
export function createRobotAdapter(robotObject, options = {}) {
  const meta = robotObject.userData?.robotMeta || {};
  const forwardAxis = options.forwardAxis ?? meta.forwardAxis ?? '+z';
  const yawOffset =
    options.yawOffset !== undefined
      ? options.yawOffset
      : FORWARD_YAW_OFFSET[forwardAxis] ?? 0;

  const wheelRadius = options.wheelRadius ?? meta.wheelRadius ?? 0.22;
  const wheelSpinAxis = options.wheelSpinAxis ?? meta.wheelSpinAxis ?? 'x';
  const turnSpeed = options.turnSpeed ?? 10.0;
  let baseY = options.baseY ?? 0.01;

  // Tự dò các mesh bánh xe nếu không truyền rõ
  let wheels = options.wheels ?? meta.wheels ?? [];
  if (wheels.length === 0) {
    const detected = [];
    robotObject.traverse((child) => {
      if (child.name && /wheel|banh/i.test(child.name)) {
        detected.push(child);
      }
    });
    wheels = detected;
  }

  const upperBody = options.upperBody ?? meta.upperBody ?? null;
  const statusMaterial = options.statusMaterial ?? meta.statusMaterial ?? null;
  const onAnimate = options.onAnimate ?? null;

  let currentHeading = robotObject.rotation.y - yawOffset;

  return {
    object: robotObject,
    isPlaceholder: Boolean(robotObject.userData?.isPlaceholderRobot),

    get x() {
      return robotObject.position.x;
    },
    get y() {
      return robotObject.position.y;
    },
    get z() {
      return robotObject.position.z;
    },

    setBaseY(y) {
      baseY = y;
      robotObject.position.y = baseY;
    },

    setPosition(x, z, y = baseY) {
      robotObject.position.set(x, y, z);
    },

    /** Xoay đầu robot mượt về hướng vector (dx, dz) */
    faceDirection(dx, dz, delta, instant = false) {
      if (Math.hypot(dx, dz) < 1e-5) return;
      const desiredHeading = Math.atan2(dx, dz);
      if (instant) {
        currentHeading = desiredHeading;
      } else {
        const diff = normalizeAngle(desiredHeading - currentHeading);
        const maxStep = turnSpeed * delta;
        currentHeading += Math.max(-maxStep, Math.min(maxStep, diff));
      }
      robotObject.rotation.y = currentHeading + yawOffset;
    },

    /** Cập nhật animation mỗi khung hình (bánh xe, nhún thân khi phục vụ, đèn trạng thái, hook của Vũ) */
    updateAnimation({ speed = 0, delta = 0.016, isMoving = false, isServing = false, elapsedTime = 0 }) {
      // 1. Xoay bánh xe đúng vận tốc góc omega = v / r
      if (isMoving && speed > 0.01 && wheels.length > 0) {
        const spinDelta = (speed * delta) / Math.max(0.05, wheelRadius);
        for (const wheel of wheels) {
          wheel.rotation[wheelSpinAxis] += spinDelta;
        }
      }

      // 2. Animation nhẹ cho placeholder (nhún nhẹ khi giao đồ)
      if (upperBody) {
        const targetY = isServing
          ? Math.sin(elapsedTime * 7.0) * 0.045
          : isMoving
          ? Math.sin(elapsedTime * 11.0) * 0.015
          : 0;
        upperBody.position.y += (targetY - upperBody.position.y) * Math.min(1, delta * 12);
      }

      // 3. Đổi màu LED báo trạng thái (xanh lam: đang chạy | vàng: đang phục vụ | xanh lá: rảnh)
      if (statusMaterial) {
        const targetHex = isServing ? 0xffcf56 : isMoving ? 0x00f5d4 : 0x62f58f;
        statusMaterial.color.setHex(targetHex);
        statusMaterial.emissive.setHex(targetHex);
      }

      // 4. Nếu mô hình Robot của Vũ có hàm cập nhật riêng -> gọi thẳng
      if (typeof onAnimate === 'function') {
        onAnimate({ speed, delta, isMoving, isServing, elapsedTime });
      } else if (typeof robotObject.userData?.updateAnimation === 'function') {
        robotObject.userData.updateAnimation(delta, { speed, isMoving, isServing, elapsedTime });
      }
    },

    dispose() {
      if (typeof robotObject.userData?.disposePlaceholder === 'function') {
        robotObject.userData.disposePlaceholder();
      }
    },
  };
}
