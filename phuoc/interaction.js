/**
 * phuoc/interaction.js
 * Điều khiển tương tác chuột (Raycasting), hàng đợi gọi món (Order Queue),
 * lộ trình A*, Custom GLSL Shader mục tiêu và Robot Adapter cho quán cafe 3D.
 *
 * Cách móc nối vào cafeScene.js khi merge (chỉ cần 4 dòng):
 *   // [PHUOC - START]
 *   import { attachPhuocFeatures } from './phuoc/interaction.js';
 *   // Sau khi tạo cafeGroup = createCafeEnvironment():
 *   const phuocController = attachPhuocFeatures({ scene, cafeGroup, camera, renderer });
 *   // Trong animate():
 *   phuocController.update(delta);
 *   // [PHUOC - END]
 */

import * as DefaultTHREE from 'three';
import {
  CAFE_LAYOUT_CONFIG,
  CafePathfinder,
  buildCafeObstacleGrid,
} from './pathfinding.js';
import { createTargetRing } from './targetShader.js';
import { createPlaceholderRobot, createRobotAdapter } from './robotAdapter.js';

const TABLE_LABELS = {
  RoundTableCenter: 'Bàn tròn trung tâm',
  RoundTableFrontLeft: 'Bàn tròn góc trái',
  Zone2CornerLTable: 'Bàn chữ L góc phải',
  Zone2RightWallTable: 'Bàn sát tường phải',
  Zone1TableRight: 'Quầy bar phải',
  Zone1TableFront: 'Quầy bar trước',
};

const ROUND_TABLE_META = {
  RoundTableCenter: { x: 5.5, z: 2.0, radius: 4.2 },
  RoundTableFrontLeft: { x: -7.5, z: 7.5, radius: 4.2 },
};

const CLICK_DRAG_THRESHOLD_PX = 6;

export class RobotCafeController {
  /**
   * @param {typeof import('three')} THREE
   * @param {object} config
   */
  constructor(THREE = DefaultTHREE, config = {}) {
    // Hỗ trợ gọi cả kiểu mới `new RobotCafeController({ scene, ... })` lẫn kiểu cũ `(THREE, { ... })`
    if (THREE && !THREE.Vector3 && typeof THREE === 'object') {
      config = THREE;
      THREE = DefaultTHREE;
    }

    this.THREE = THREE;
    this.scene = config.scene;
    this.cafeGroup = config.cafeGroup || config.scene;
    this.camera = config.camera;
    this.domElement = config.domElement;

    this.layoutConfig = {
      ...CAFE_LAYOUT_CONFIG,
      ...(config.layoutConfig || {}),
    };
    this.floorY = config.floorY ?? this.layoutConfig.floorTopY ?? 0.01;
    this.homePos = config.homePos ? { ...config.homePos } : { ...this.layoutConfig.homePos };

    // 1. Xây dựng lưới 2D khớp thực tế từ cafeGroup (hoặc dùng grid truyền vào)
    if (config.grid) {
      this.gridData = {
        grid: config.grid,
        rows: config.grid.length,
        cols: config.grid[0].length,
        cellSize: config.cellSize ?? this.layoutConfig.cellSize,
        origin: config.origin ?? this.layoutConfig.origin,
      };
    } else {
      this.gridData = buildCafeObstacleGrid({
        THREE: this.THREE,
        cafeGroup: config.cafeGroup || null,
        config: this.layoutConfig,
        extraObstacles: config.extraObstacles || [],
      });
    }

    this.pathfinder = new CafePathfinder(
      this.gridData.grid,
      this.gridData.cellSize,
      this.gridData.origin
    );

    // 2. Nhóm riêng chứa toàn bộ visual của Phước (đặt trong cafeGroup để tự khớp y = -15!)
    this.phuocGroup = new this.THREE.Group();
    this.phuocGroup.name = 'PhuocSystemsGroup';
    this.cafeGroup.add(this.phuocGroup);

    // 3. Khởi tạo Robot thông qua Adapter (dùng robot thật nếu có, hoặc placeholder để test ngay)
    this._ownsRobot = !config.robot;
    const robotObject = config.robot || createPlaceholderRobot(this.THREE);
    if (!robotObject.parent) {
      this.phuocGroup.add(robotObject);
    }
    this.robotAdapter = createRobotAdapter(robotObject, {
      baseY: this.floorY,
      ...(config.robotOptions || {}),
    });

    // Đặt robot ở vị trí xuất phát an toàn (điểm gần homePos nhất không bị vướng vật cản)
    const safeHomeCell = this.pathfinder.resolveWalkableCell(
      this.pathfinder.worldToGrid(this.homePos.x, this.homePos.z)
    );
    if (safeHomeCell) {
      const safeWorld = this.pathfinder.gridToWorld(
        safeHomeCell.row,
        safeHomeCell.col,
        this.floorY
      );
      this.homePos = { x: safeWorld.x, z: safeWorld.z };
    }
    if (this._ownsRobot || config.snapRobotToHome) {
      this.robotAdapter.setPosition(this.homePos.x, this.homePos.z, this.floorY);
    }
    this.robot = this.robotAdapter.object;

    // 4. Raycaster + vector dùng lại (không cấp phát mỗi frame)
    this.raycaster = new this.THREE.Raycaster();
    this.pointer = new this.THREE.Vector2();
    this._tmpVec3 = new this.THREE.Vector3();
    this._pointerDownPos = null;

    // 5. Trạng thái di chuyển & hàng đợi gọi món
    this.selectableTables = [];
    this.orderQueue = [];
    this.activeOrder = null;
    this.currentPath = [];
    this.state = 'IDLE'; // 'IDLE' | 'MOVING' | 'SERVING' | 'RETURNING'
    this.speed = config.speed ?? 4.8; // Đơn vị / giây (phù hợp sàn 30x30)
    this.serveDuration = config.serveDuration ?? 2.4;
    this.autoReturnHome = config.autoReturnHome ?? true;
    this.waitTimer = 0;
    this.elapsedTime = 0;
    this.lastOrderStamp = { key: '', time: 0 };

    // 6. Custom GLSL Shader:
    //  - targetRing: vòng sóng lan tỏa ngay điểm dừng phục vụ của robot
    //  - tableHaloRing: vòng hào quang viền ngoài chân bàn tròn (chỉ bật khi chọn bàn tròn)
    this.targetRing = createTargetRing(this.THREE, {
      colorHex: 0x00f5d4,
      servingColorHex: 0xffcf56,
      radius: 1.35,
      innerRadius: 0.0,
      floorY: this.floorY,
      yOffset: 0.03,
    });
    this.phuocGroup.add(this.targetRing.mesh);

    this.tableHaloRing = createTargetRing(this.THREE, {
      colorHex: 0x00f5d4,
      servingColorHex: 0xffcf56,
      radius: 5.15,
      innerRadius: 0.77, // Cắt rỗng phần lõi bị khối trụ bàn tròn che
      opacity: 0.8,
      waveSpeed: 3.8,
      floorY: this.floorY,
      yOffset: 0.025,
    });
    this.phuocGroup.add(this.tableHaloRing.mesh);

    // 7. Vật liệu dùng chung cho đường lộ trình A* (giảm cấp phát & draw call)
    this._pathLineMaterial = new this.THREE.LineBasicMaterial({
      color: 0x00f5d4,
      transparent: true,
      opacity: 0.92,
    });
    this._pathPointsMaterial = new this.THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.34,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.9,
    });
    this.pathLine = null;
    this.pathPoints = null;

    // 8. Lưới debug A* (ẩn mặc định, bấm G hoặc nút HUD để bật)
    this.debugGridMesh = null;
    this.debugGridVisible = false;
    if (config.enableDebugGrid) {
      this.setDebugGridVisible(true);
    }

    // 9. Tự động quét bàn trong cafeGroup nếu chưa đăng ký tay
    if (config.autoDiscoverTables !== false) {
      this.discoverTables(this.cafeGroup);
    }

    // 10. HUD điều khiển gọn ở góc dưới-phải (không đè lên nút Day/Night góc trên-trái)
    this.hud = null;
    if (config.enableHUD !== false && typeof document !== 'undefined') {
      this._createHUD();
      this._refreshHUD();
    }

    // 11. Lắng nghe sự kiện chuột & phím tắt (phân biệt click vs kéo xoay OrbitControls)
    this._onPointerDown = this._onPointerDown.bind(this);
    this._onPointerUp = this._onPointerUp.bind(this);
    this._onPointerMove = this._onPointerMove.bind(this);
    this._onKeyDown = this._onKeyDown.bind(this);

    this.domElement.addEventListener('pointerdown', this._onPointerDown);
    this.domElement.addEventListener('pointerup', this._onPointerUp);
    this.domElement.addEventListener('pointermove', this._onPointerMove);
    window.addEventListener('keydown', this._onKeyDown);
  }

  /** Đăng ký thủ công danh sách Object3D bàn có thể click */
  registerTables(tableObjects) {
    this.selectableTables = Array.isArray(tableObjects) ? tableObjects : [];
  }

  /** Tự động tìm các bàn trong cafeGroup dựa theo tên trong cafeElements.js */
  discoverTables(root = this.cafeGroup) {
    if (!root) return [];
    const found = [];
    const targetNames = Object.keys(TABLE_LABELS);

    for (const name of targetNames) {
      const obj = root.getObjectByName(name);
      if (obj) found.push(obj);
    }

    // Fallback nếu đội đổi tên bàn: gom mọi Group/Mesh có chứa 'Table'
    if (found.length === 0) {
      root.traverse((obj) => {
        if (obj.isMesh && obj.name && /Table/i.test(obj.name)) {
          found.push(obj);
        }
      });
    }

    this.selectableTables = found;
    return found;
  }

  /** Thay thế placeholder bằng Robot thật của Vũ bất kỳ lúc nào sau khi khởi tạo */
  attachExternalRobot(robotObject, robotOptions = {}) {
    if (!robotObject) return;
    const prevX = this.robotAdapter.x;
    const prevZ = this.robotAdapter.z;

    if (this._ownsRobot && this.robotAdapter.object.parent) {
      this.robotAdapter.object.parent.remove(this.robotAdapter.object);
      this.robotAdapter.dispose();
    }

    this._ownsRobot = false;
    if (!robotObject.parent) {
      this.phuocGroup.add(robotObject);
    }
    this.robotAdapter = createRobotAdapter(robotObject, {
      baseY: this.floorY,
      ...robotOptions,
    });
    this.robotAdapter.setPosition(prevX, prevZ, this.floorY);
    this.robot = robotObject;
  }

  _getTableRootName(object) {
    let curr = object;
    while (curr && curr !== this.cafeGroup && curr !== this.scene) {
      if (curr.name && TABLE_LABELS[curr.name]) {
        return curr.name;
      }
      curr = curr.parent;
    }
    return object.parent?.name || object.name || 'Bàn';
  }

  _updatePointerNDC(event) {
    const rect = this.domElement.getBoundingClientRect();
    this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  }

  _onPointerDown(event) {
    if (event.button !== 0 || event.target !== this.domElement) return;
    this._pointerDownPos = { x: event.clientX, y: event.clientY };
  }

  _onPointerMove(event) {
    if (this.selectableTables.length === 0 || event.target !== this.domElement) return;
    if (event.buttons !== 0) return; // Đang kéo xoay camera -> bỏ qua raycast hover để nhẹ CPU
    this._updatePointerNDC(event);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.selectableTables, true);
    this.domElement.style.cursor = hits.length > 0 ? 'pointer' : '';
  }

  _onPointerUp(event) {
    if (event.button !== 0 || !this._pointerDownPos) return;
    const dragDist = Math.hypot(
      event.clientX - this._pointerDownPos.x,
      event.clientY - this._pointerDownPos.y
    );
    this._pointerDownPos = null;

    // Bỏ qua nếu người dùng vừa kéo chuột xoay OrbitControls
    if (dragDist > CLICK_DRAG_THRESHOLD_PX) return;
    if (event.target !== this.domElement || this.selectableTables.length === 0) return;

    this._updatePointerNDC(event);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.selectableTables, true);
    if (hits.length === 0) return;

    const hit = hits[0];
    // Dùng đúng điểm chạm hits[0].point rồi đổi về hệ tọa độ local của cafeGroup
    // (khắc phục lỗi ExtrudeGeometry của L-table có origin ở (0,0,0) và cafeGroup bị dịch y = -15)
    this._tmpVec3.copy(hit.point);
    this.cafeGroup.worldToLocal(this._tmpVec3);

    const tableName = this._getTableRootName(hit.object);
    const label = TABLE_LABELS[tableName] || tableName;

    this.enqueueDestination(this._tmpVec3.x, this._tmpVec3.z, {
      tableName,
      label,
      isReturnHome: false,
    });
  }

  _onKeyDown(event) {
    if (event.target && ['INPUT', 'TEXTAREA'].includes(event.target.tagName)) return;
    if (event.key === 'g' || event.key === 'G') {
      this.setDebugGridVisible(!this.debugGridVisible);
    } else if (event.key === 'h' || event.key === 'H') {
      this.returnHome();
    }
  }

  /** Thêm một đơn gọi món vào hàng đợi */
  enqueueDestination(x, z, meta = {}) {
    const stampKey = `${meta.tableName || ''}:${Math.round(x)}:${Math.round(z)}`;
    if (
      stampKey === this.lastOrderStamp.key &&
      this.elapsedTime - this.lastOrderStamp.time < 0.25
    ) {
      return;
    }
    this.lastOrderStamp = { key: stampKey, time: this.elapsedTime };

    // Nếu robot đang trên đường tự về quầy mà có đơn mới -> ưu tiên phục vụ đơn mới ngay
    if (this.state === 'RETURNING') {
      this.currentPath = [];
      this.activeOrder = null;
      this.state = 'IDLE';
    }

    this.orderQueue.push({
      x,
      z,
      tableName: meta.tableName || null,
      label: meta.label || `Điểm (${x.toFixed(1)}, ${z.toFixed(1)})`,
      isReturnHome: Boolean(meta.isReturnHome),
    });

    if (this.state === 'IDLE') {
      this._processNextOrder();
    } else {
      this._refreshHUD();
    }
  }

  /** Điều robot quay về vị trí quầy bar */
  returnHome() {
    this.orderQueue = [];
    this.activeOrder = {
      x: this.homePos.x,
      z: this.homePos.z,
      tableName: null,
      label: 'Quầy bar (Trạm chờ)',
      isReturnHome: true,
    };
    this._startPathToOrder(this.activeOrder, 'RETURNING');
  }

  /** Hủy toàn bộ hàng đợi và dừng robot */
  clearOrders() {
    this.orderQueue = [];
    this.activeOrder = null;
    this.currentPath = [];
    this.waitTimer = 0;
    this.state = 'IDLE';
    this.targetRing.hide();
    this.tableHaloRing.hide();
    this._clearPathVisuals();
    this._refreshHUD();
  }

  _processNextOrder() {
    if (this.orderQueue.length === 0) {
      // Hết hàng đợi -> tự động quay về quầy nếu đang đứng xa homePos
      const distHome = Math.hypot(
        this.robotAdapter.x - this.homePos.x,
        this.robotAdapter.z - this.homePos.z
      );
      if (this.autoReturnHome && distHome > 0.6 && this.state !== 'RETURNING') {
        this.activeOrder = {
          x: this.homePos.x,
          z: this.homePos.z,
          tableName: null,
          label: 'Quầy bar (Trạm chờ)',
          isReturnHome: true,
        };
        this._startPathToOrder(this.activeOrder, 'RETURNING');
        return;
      }

      this.activeOrder = null;
      this.state = 'IDLE';
      this.targetRing.hide();
      this.tableHaloRing.hide();
      this._clearPathVisuals();
      this._refreshHUD();
      return;
    }

    const nextOrder = this.orderQueue.shift();
    this.activeOrder = nextOrder;
    this._startPathToOrder(nextOrder, 'MOVING');
  }

  _startPathToOrder(order, nextState) {
    const startCell = this.pathfinder.worldToGrid(this.robotAdapter.x, this.robotAdapter.z);
    const goalCell = this.pathfinder.worldToGrid(order.x, order.z);
    const cellPath = this.pathfinder.findPath(startCell, goalCell, { smooth: true });

    if (cellPath.length === 0) {
      console.warn('[Phuoc A*] Không tìm thấy đường đi tới:', order);
      this.activeOrder = null;
      this.state = 'IDLE';
      this._processNextOrder();
      return;
    }

    this.currentPath = cellPath.map((c) =>
      this.pathfinder.gridToWorld(c.row, c.col, this.floorY)
    );
    // Loại bỏ điểm đầu nếu trùng sát vị trí robot hiện tại
    if (this.currentPath.length > 1) {
      const first = this.currentPath[0];
      if (Math.hypot(first.x - this.robotAdapter.x, first.z - this.robotAdapter.z) < 0.25) {
        this.currentPath.shift();
      }
    }

    const stopPoint = this.currentPath[this.currentPath.length - 1];
    this.state = nextState;

    // Hiển thị vòng sáng GLSL ngay điểm phục vụ cạnh bàn (không bao giờ bị chân bàn đặc che)
    if (order.isReturnHome) {
      this.targetRing.hide();
      this.tableHaloRing.hide();
    } else {
      this.targetRing.showAt(stopPoint.x, stopPoint.z, {
        radius: 1.35,
        innerRadius: 0.0,
        serving: false,
      });

      // Nếu là bàn tròn -> bật thêm vòng hào quang GLSL ôm sát viền ngoài chân bàn
      const roundMeta = order.tableName ? ROUND_TABLE_META[order.tableName] : null;
      if (roundMeta) {
        this.tableHaloRing.showAt(roundMeta.x, roundMeta.z, {
          radius: roundMeta.radius + 1.05,
          innerRadius: roundMeta.radius / (roundMeta.radius + 1.05),
          serving: false,
        });
      } else {
        this.tableHaloRing.hide();
      }
    }

    this._drawPathVisuals([
      { x: this.robotAdapter.x, z: this.robotAdapter.z },
      ...this.currentPath,
    ]);
    this._refreshHUD();
  }

  _drawPathVisuals(points) {
    this._clearPathVisuals();
    if (!points || points.length < 2) return;

    const lineY = this.floorY + 0.07;
    const vecs = points.map((p) => new this.THREE.Vector3(p.x, lineY, p.z));

    const lineGeo = new this.THREE.BufferGeometry().setFromPoints(vecs);
    this.pathLine = new this.THREE.Line(lineGeo, this._pathLineMaterial);
    this.pathLine.name = 'PhuocAStarPathLine';
    this.pathLine.renderOrder = 3;
    this.phuocGroup.add(this.pathLine);

    const pointsGeo = new this.THREE.BufferGeometry().setFromPoints(vecs.slice(1));
    this.pathPoints = new this.THREE.Points(pointsGeo, this._pathPointsMaterial);
    this.pathPoints.name = 'PhuocAStarWaypoints';
    this.pathPoints.renderOrder = 4;
    this.phuocGroup.add(this.pathPoints);
  }

  _clearPathVisuals() {
    if (this.pathLine) {
      this.phuocGroup.remove(this.pathLine);
      this.pathLine.geometry.dispose();
      this.pathLine = null;
    }
    if (this.pathPoints) {
      this.phuocGroup.remove(this.pathPoints);
      this.pathPoints.geometry.dispose();
      this.pathPoints = null;
    }
  }

  /** Bật/tắt lưới debug A* bằng 1 InstancedMesh duy nhất (1 draw call) */
  setDebugGridVisible(visible) {
    this.debugGridVisible = Boolean(visible);
    if (!this.debugGridMesh && this.debugGridVisible) {
      const { grid, rows, cols, cellSize, origin } = this.gridData;
      let blockedCount = 0;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (grid[r][c] === 1) blockedCount++;
        }
      }

      const cellGeo = new this.THREE.PlaneGeometry(cellSize * 0.9, cellSize * 0.9);
      cellGeo.rotateX(-Math.PI / 2);
      const cellMat = new this.THREE.MeshBasicMaterial({
        color: 0xff4d6d,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      });

      const instanced = new this.THREE.InstancedMesh(cellGeo, cellMat, Math.max(1, blockedCount));
      instanced.name = 'PhuocDebugObstacleGrid';
      const dummy = new this.THREE.Object3D();
      let idx = 0;
      for (let r = 0; r < rows; r++) {
        const z = origin.z + (r + 0.5) * cellSize;
        for (let c = 0; c < cols; c++) {
          if (grid[r][c] === 1) {
            const x = origin.x + (c + 0.5) * cellSize;
            dummy.position.set(x, this.floorY + 0.02, z);
            dummy.updateMatrix();
            instanced.setMatrixAt(idx++, dummy.matrix);
          }
        }
      }
      instanced.count = idx;
      instanced.instanceMatrix.needsUpdate = true;
      this.debugGridMesh = instanced;
      this.phuocGroup.add(this.debugGridMesh);
    }

    if (this.debugGridMesh) {
      this.debugGridMesh.visible = this.debugGridVisible;
    }
    this._refreshHUD();
  }

  /** Gọi hàm này trong vòng lặp animate() chính */
  update(deltaTime) {
    const dt = Math.min(Math.max(deltaTime || 0.016, 0), 0.05);
    this.elapsedTime += dt;

    this.targetRing.update(this.elapsedTime, dt);
    this.tableHaloRing.update(this.elapsedTime, dt);

    // Trạng thái đang phục vụ tại bàn
    if (this.state === 'SERVING') {
      this.waitTimer -= dt;
      // Quay mặt robot về phía bàn đang phục vụ
      if (this.activeOrder) {
        this.robotAdapter.faceDirection(
          this.activeOrder.x - this.robotAdapter.x,
          this.activeOrder.z - this.robotAdapter.z,
          dt
        );
      }
      this.robotAdapter.updateAnimation({
        speed: 0,
        delta: dt,
        isMoving: false,
        isServing: true,
        elapsedTime: this.elapsedTime,
      });

      if (this.waitTimer <= 0) {
        this._processNextOrder();
      }
      return;
    }

    // Trạng thái di chuyển theo lộ trình A*
    if ((this.state === 'MOVING' || this.state === 'RETURNING') && this.currentPath.length > 0) {
      const nextPoint = this.currentPath[0];
      const dx = nextPoint.x - this.robotAdapter.x;
      const dz = nextPoint.z - this.robotAdapter.z;
      const dist = Math.hypot(dx, dz);

      if (dist <= 0.08) {
        this.robotAdapter.setPosition(nextPoint.x, nextPoint.z, this.floorY);
        this.currentPath.shift();

        if (this.currentPath.length === 0) {
          if (this.state === 'RETURNING') {
            this.state = 'IDLE';
            this.activeOrder = null;
            this._clearPathVisuals();
            this._refreshHUD();
          } else {
            this.state = 'SERVING';
            this.waitTimer = this.serveDuration;
            this.targetRing.setServing(true);
            this.tableHaloRing.setServing(true);
            this._clearPathVisuals();
            this._refreshHUD();
          }
          return;
        }
      } else {
        const step = Math.min(this.speed * dt, dist);
        const nx = this.robotAdapter.x + (dx / dist) * step;
        const nz = this.robotAdapter.z + (dz / dist) * step;
        this.robotAdapter.setPosition(nx, nz, this.floorY);
        this.robotAdapter.faceDirection(dx, dz, dt);
      }

      this.robotAdapter.updateAnimation({
        speed: this.speed,
        delta: dt,
        isMoving: true,
        isServing: false,
        elapsedTime: this.elapsedTime,
      });
      return;
    }

    // Trạng thái chờ rảnh
    this.robotAdapter.updateAnimation({
      speed: 0,
      delta: dt,
      isMoving: false,
      isServing: false,
      elapsedTime: this.elapsedTime,
    });
  }

  _createHUD() {
    const panel = document.createElement('div');
    panel.id = 'phuoc-robot-hud';
    Object.assign(panel.style, {
      position: 'fixed',
      right: '16px',
      bottom: '16px',
      width: '260px',
      padding: '12px 14px',
      borderRadius: '10px',
      background: 'rgba(13, 21, 38, 0.84)',
      color: '#ecf5ff',
      fontFamily: 'system-ui, -apple-system, sans-serif',
      fontSize: '13px',
      lineHeight: '1.45',
      boxShadow: '0 8px 24px rgba(0, 0, 0, 0.35)',
      border: '1px solid rgba(0, 245, 212, 0.3)',
      zIndex: '1001',
      userSelect: 'none',
    });

    panel.innerHTML = `
      <div style="font-weight:700;color:#00f5d4;margin-bottom:6px;display:flex;justify-content:space-between;align-items:center;">
        <span>🤖 Robot Phục Vụ (A*)</span>
        <span data-role="badge" style="font-size:11px;padding:2px 7px;border-radius:999px;background:rgba(0,245,212,0.18);">Rảnh</span>
      </div>
      <div data-role="status" style="margin-bottom:6px;color:#cfe2f7;">Click vào bàn để gọi robot</div>
      <div data-role="queue" style="font-size:12px;color:#9cb3cc;margin-bottom:10px;max-height:76px;overflow-y:auto;"></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;">
        <button data-action="home" style="flex:1;cursor:pointer;padding:5px 8px;border-radius:6px;border:1px solid #355070;background:#1b2c47;color:#fff;font-size:12px;">Về quầy (H)</button>
        <button data-action="grid" style="flex:1;cursor:pointer;padding:5px 8px;border-radius:6px;border:1px solid #355070;background:#1b2c47;color:#fff;font-size:12px;">Lưới A* (G)</button>
        <button data-action="clear" style="cursor:pointer;padding:5px 8px;border-radius:6px;border:1px solid #6b2d3c;background:#3a1d28;color:#ffb3c1;font-size:12px;">Hủy</button>
      </div>
    `;

    panel.querySelector('[data-action="home"]').addEventListener('click', () => this.returnHome());
    panel.querySelector('[data-action="grid"]').addEventListener('click', () =>
      this.setDebugGridVisible(!this.debugGridVisible)
    );
    panel.querySelector('[data-action="clear"]').addEventListener('click', () => this.clearOrders());

    document.body.appendChild(panel);
    this.hud = {
      root: panel,
      badge: panel.querySelector('[data-role="badge"]'),
      status: panel.querySelector('[data-role="status"]'),
      queue: panel.querySelector('[data-role="queue"]'),
      gridBtn: panel.querySelector('[data-action="grid"]'),
    };
  }

  _refreshHUD() {
    if (!this.hud) return;
    const badgeMap = {
      IDLE: ['Rảnh', 'rgba(98,245,143,0.2)', '#62f58f'],
      MOVING: ['Đang đi', 'rgba(0,245,212,0.2)', '#00f5d4'],
      SERVING: ['Đang phục vụ', 'rgba(255,207,86,0.25)', '#ffcf56'],
      RETURNING: ['Về quầy', 'rgba(130,177,255,0.22)', '#82b1ff'],
    };
    const [text, bg, fg] = badgeMap[this.state] || badgeMap.IDLE;
    this.hud.badge.textContent = text;
    this.hud.badge.style.background = bg;
    this.hud.badge.style.color = fg;

    if (this.activeOrder) {
      const prefix =
        this.state === 'SERVING'
          ? 'Đang giao món tại: '
          : this.state === 'RETURNING'
          ? 'Đang quay về: '
          : 'Đang di chuyển tới: ';
      this.hud.status.textContent = `${prefix}${this.activeOrder.label}`;
    } else {
      this.hud.status.textContent = 'Click chuột trái vào bất kỳ bàn nào để gọi món';
    }

    if (this.orderQueue.length === 0) {
      this.hud.queue.textContent = 'Hàng đợi: trống';
    } else {
      const list = this.orderQueue
        .map((o, idx) => `${idx + 1}. ${o.label}`)
        .join(' · ');
      this.hud.queue.textContent = `Hàng đợi (${this.orderQueue.length}): ${list}`;
    }

    this.hud.gridBtn.style.borderColor = this.debugGridVisible ? '#ff4d6d' : '#355070';
    this.hud.gridBtn.style.color = this.debugGridVisible ? '#ff8fa3' : '#fff';
  }

  dispose() {
    this.domElement.removeEventListener('pointerdown', this._onPointerDown);
    this.domElement.removeEventListener('pointerup', this._onPointerUp);
    this.domElement.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('keydown', this._onKeyDown);
    this.domElement.style.cursor = '';

    this._clearPathVisuals();
    this._pathLineMaterial.dispose();
    this._pathPointsMaterial.dispose();

    this.targetRing.dispose();
    this.tableHaloRing.dispose();

    if (this.debugGridMesh) {
      this.phuocGroup.remove(this.debugGridMesh);
      this.debugGridMesh.geometry.dispose();
      this.debugGridMesh.material.dispose();
      this.debugGridMesh = null;
    }

    if (this._ownsRobot) {
      this.robotAdapter.dispose();
    }

    if (this.phuocGroup.parent) {
      this.phuocGroup.parent.remove(this.phuocGroup);
    }

    if (this.hud?.root?.parentNode) {
      this.hud.root.parentNode.removeChild(this.hud.root);
      this.hud = null;
    }
  }
}

/**
 * Hàm móc nối nhanh 1 dòng để sau này gắn vào cafeScene.js không bị conflict khi merge.
 */
export function attachPhuocFeatures({
  THREE = DefaultTHREE,
  scene,
  cafeGroup,
  camera,
  renderer,
  robot = null,
  robotOptions = {},
  ...rest
}) {
  return new RobotCafeController(THREE, {
    scene,
    cafeGroup: cafeGroup || scene.getObjectByName('CafeEnvironment') || scene,
    camera,
    domElement: renderer.domElement,
    robot,
    robotOptions,
    ...rest,
  });
}
