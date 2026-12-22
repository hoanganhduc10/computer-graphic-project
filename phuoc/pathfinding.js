/**
 * phuoc/pathfinding.js
 * Thuật toán tìm đường A* (8 hướng, chống cắt góc, làm mịn đường đi)
 * và trình dựng lưới 2D khớp chính xác với mặt bằng 30x30 của quán cafe.
 */

export const CAFE_LAYOUT_CONFIG = {
  floorSize: 30,
  origin: { x: -15, z: -15 },
  cellSize: 0.5, // Lưới 60x60 -> mịn, mượt quanh bàn tròn, A* chạy < 0.3ms
  floorTopY: 0.01,
  robotRadius: 0.6,
  wallMargin: 0.65,
  homePos: { x: -4.5, z: -4.5 },

  // Tọa độ vật cản khớp 1:1 với cafeElements.js (hệ tọa độ local của CafeEnvironment)
  obstacles: [
    {
      id: 'Zone1TableRight',
      label: 'Quầy bar phải',
      type: 'box',
      xMin: -3.0,
      xMax: -0.5,
      zMin: -14.4,
      zMax: -6.4,
    },
    {
      id: 'Zone1TableFront',
      label: 'Quầy bar trước',
      type: 'box',
      xMin: -14.4,
      xMax: -6.0,
      zMin: -2.5,
      zMax: -0.5,
    },
    {
      id: 'Zone2CornerLTableBack',
      tableName: 'Zone2CornerLTable',
      label: 'Bàn chữ L (cánh sau)',
      type: 'box',
      xMin: 0.5,
      xMax: 14.9,
      zMin: -14.9,
      zMax: -12.5,
    },
    {
      id: 'Zone2CornerLTableRight',
      tableName: 'Zone2CornerLTable',
      label: 'Bàn chữ L (cánh phải)',
      type: 'box',
      xMin: 12.5,
      xMax: 14.9,
      zMin: -14.9,
      zMax: -0.2,
    },
    {
      id: 'Zone2RightWallTable',
      label: 'Bàn sát tường phải',
      type: 'box',
      xMin: 12.5,
      xMax: 14.9,
      zMin: 3.0,
      zMax: 14.4,
    },
    {
      id: 'RoundTableCenter',
      label: 'Bàn tròn trung tâm',
      type: 'circle',
      x: 5.5,
      z: 2.0,
      radius: 4.2, // baseRadius 4.0 + overhang 0.2
    },
    {
      id: 'RoundTableFrontLeft',
      label: 'Bàn tròn góc trái',
      type: 'circle',
      x: -7.5,
      z: 7.5,
      radius: 4.2,
    },
    {
      id: 'ChristmasTree',
      label: 'Cây thông Noel',
      type: 'circle',
      x: 0.5,
      z: 18.5, // Nằm ngoài tường trước (+15); giữ trong config để tự cập nhật nếu dời vào trong
      radius: 2.75,
    },
  ],
};

/**
 * Tự động đọc vật cản thực tế từ cafeGroup (nếu truyền vào) kết hợp config chuẩn.
 * - Với bàn chữ L (Zone2CornerLTable): tách từng box con để không chặn nhầm khoảng trống trong lòng chữ L.
 * - Với bàn tròn (RoundTable*): lấy hình tròn đúng bán kính để lối đi chéo không bị bóp nghẹt.
 * - Bỏ qua kệ treo tường / mái nhà có đáy cao hơn robot (minY > 2.2).
 */
export function buildCafeObstacleGrid({
  THREE = null,
  cafeGroup = null,
  config = CAFE_LAYOUT_CONFIG,
  extraObstacles = [],
} = {}) {
  const { floorSize, origin, cellSize, robotRadius, wallMargin } = config;
  const cols = Math.round(floorSize / cellSize);
  const rows = Math.round(floorSize / cellSize);
  const grid = Array.from({ length: rows }, () => new Uint8Array(cols));

  const markWallBorders = () => {
    for (let r = 0; r < rows; r++) {
      const cz = origin.z + (r + 0.5) * cellSize;
      for (let c = 0; c < cols; c++) {
        const cx = origin.x + (c + 0.5) * cellSize;
        if (
          cx < origin.x + wallMargin ||
          cx > origin.x + floorSize - wallMargin ||
          cz < origin.z + wallMargin ||
          cz > origin.z + floorSize - wallMargin
        ) {
          grid[r][c] = 1;
        }
      }
    }
  };

  const rasterizeBox = (xMin, xMax, zMin, zMax, inflate = robotRadius) => {
    const ixMin = xMin - inflate;
    const ixMax = xMax + inflate;
    const izMin = zMin - inflate;
    const izMax = zMax + inflate;

    const cStart = Math.max(0, Math.floor((ixMin - origin.x) / cellSize));
    const cEnd = Math.min(cols - 1, Math.floor((ixMax - origin.x) / cellSize));
    const rStart = Math.max(0, Math.floor((izMin - origin.z) / cellSize));
    const rEnd = Math.min(rows - 1, Math.floor((izMax - origin.z) / cellSize));

    for (let r = rStart; r <= rEnd; r++) {
      const cz = origin.z + (r + 0.5) * cellSize;
      if (cz < izMin || cz > izMax) continue;
      for (let c = cStart; c <= cEnd; c++) {
        const cx = origin.x + (c + 0.5) * cellSize;
        if (cx >= ixMin && cx <= ixMax) {
          grid[r][c] = 1;
        }
      }
    }
  };

  const rasterizeCircle = (cx0, cz0, radius, inflate = robotRadius) => {
    const totalR = radius + inflate;
    const totalR2 = totalR * totalR;

    const cStart = Math.max(0, Math.floor((cx0 - totalR - origin.x) / cellSize));
    const cEnd = Math.min(cols - 1, Math.floor((cx0 + totalR - origin.x) / cellSize));
    const rStart = Math.max(0, Math.floor((cz0 - totalR - origin.z) / cellSize));
    const rEnd = Math.min(rows - 1, Math.floor((cz0 + totalR - origin.z) / cellSize));

    for (let r = rStart; r <= rEnd; r++) {
      const cz = origin.z + (r + 0.5) * cellSize;
      const dz = cz - cz0;
      for (let c = cStart; c <= cEnd; c++) {
        const cx = origin.x + (c + 0.5) * cellSize;
        const dx = cx - cx0;
        if (dx * dx + dz * dz <= totalR2) {
          grid[r][c] = 1;
        }
      }
    }
  };

  markWallBorders();

  // Nếu có cafeGroup + THREE -> trích xuất tự động từ scene thật (vẫn tách L-table & round table)
  let extractedCount = 0;
  if (cafeGroup && THREE) {
    cafeGroup.updateWorldMatrix(true, true);
    const invParent = new THREE.Matrix4().copy(cafeGroup.matrixWorld).invert();
    const localBox = new THREE.Box3();
    const childBox = new THREE.Box3();

    const elementsRoot = cafeGroup.getObjectByName('CafeElements') || cafeGroup;

    // 1. Các bàn tròn (RoundTable*)
    const roundTablesGroup = elementsRoot.getObjectByName('RoundTables');
    if (roundTablesGroup) {
      for (const child of roundTablesGroup.children) {
        childBox.setFromObject(child).applyMatrix4(invParent);
        if (childBox.isEmpty() || childBox.min.y > 2.2) continue;
        const cx = (childBox.min.x + childBox.max.x) * 0.5;
        const cz = (childBox.min.z + childBox.max.z) * 0.5;
        const rx = (childBox.max.x - childBox.min.x) * 0.5;
        const rz = (childBox.max.z - childBox.min.z) * 0.5;
        rasterizeCircle(cx, cz, Math.max(rx, rz));
        extractedCount++;
      }
    }

    // 2. Các bàn vuông/chữ nhật & bàn chữ L
    elementsRoot.traverse((obj) => {
      if (!obj.isMesh || !obj.name) return;
      // Chỉ lấy các mesh chân/mặt bàn chạm sàn thấp, bỏ qua phần Top của L-table vì AABB của L-top che mất khoảng trống
      if (obj.name.endsWith('CornerLTableTop')) return;
      if (obj.parent && obj.parent.name && obj.parent.name.startsWith('RoundTable')) return;
      if (obj.name.includes('WallShelf')) return;

      const isTableOrCounter =
        obj.name.includes('Table') ||
        obj.name.includes('Counter') ||
        obj.name.includes('Bar');
      if (!isTableOrCounter) return;

      localBox.setFromObject(obj).applyMatrix4(invParent);
      if (localBox.isEmpty() || localBox.min.y > 2.2) return;

      // Phần BaseBack / BaseRight của L-table thụt vào 0.2 overhang -> bù lại 0.2
      const extraOverhang = obj.name.includes('CornerLTableBase') ? 0.2 : 0;
      rasterizeBox(
        localBox.min.x - extraOverhang,
        localBox.max.x + extraOverhang,
        localBox.min.z - extraOverhang,
        localBox.max.z + extraOverhang
      );
      extractedCount++;
    });

    // 3. Cây thông Noel (nếu nằm trong khuôn viên sàn)
    const tree = elementsRoot.getObjectByName('ChristmasTree');
    if (tree) {
      localBox.setFromObject(tree).applyMatrix4(invParent);
      const cx = (localBox.min.x + localBox.max.x) * 0.5;
      const cz = (localBox.min.z + localBox.max.z) * 0.5;
      const r = Math.max(
        (localBox.max.x - localBox.min.x) * 0.5,
        (localBox.max.z - localBox.min.z) * 0.5
      );
      if (
        cx + r > origin.x &&
        cx - r < origin.x + floorSize &&
        cz + r > origin.z &&
        cz - r < origin.z + floorSize
      ) {
        rasterizeCircle(cx, cz, r);
      }
    }
  }

  // Fallback hoặc bổ sung từ config tĩnh nếu chưa có cafeGroup (hoặc chưa trích xuất được)
  const obstaclesToApply =
    extractedCount > 0 ? extraObstacles : [...config.obstacles, ...extraObstacles];

  for (const obs of obstaclesToApply) {
    if (obs.type === 'circle') {
      rasterizeCircle(obs.x, obs.z, obs.radius, obs.inflate ?? robotRadius);
    } else if (obs.type === 'box') {
      rasterizeBox(obs.xMin, obs.xMax, obs.zMin, obs.zMax, obs.inflate ?? robotRadius);
    }
  }

  return {
    grid,
    rows,
    cols,
    cellSize,
    origin: { ...origin },
    floorTopY: config.floorTopY,
  };
}

/** Binary Min-Heap tối ưu tốc độ cho openSet của A* */
class MinHeap {
  constructor() {
    this.items = [];
  }
  get size() {
    return this.items.length;
  }
  push(node) {
    this.items.push(node);
    this._bubbleUp(this.items.length - 1);
  }
  pop() {
    if (this.items.length === 0) return null;
    const top = this.items[0];
    const last = this.items.pop();
    if (this.items.length > 0) {
      this.items[0] = last;
      this._sinkDown(0);
    }
    return top;
  }
  _bubbleUp(index) {
    const arr = this.items;
    while (index > 0) {
      const parent = (index - 1) >> 1;
      if (arr[index].f >= arr[parent].f) break;
      [arr[index], arr[parent]] = [arr[parent], arr[index]];
      index = parent;
    }
  }
  _sinkDown(index) {
    const arr = this.items;
    const len = arr.length;
    while (true) {
      let smallest = index;
      const left = index * 2 + 1;
      const right = left + 1;
      if (left < len && arr[left].f < arr[smallest].f) smallest = left;
      if (right < len && arr[right].f < arr[smallest].f) smallest = right;
      if (smallest === index) break;
      [arr[index], arr[smallest]] = [arr[smallest], arr[index]];
      index = smallest;
    }
  }
}

const SQRT2 = Math.SQRT2;
const DIRS_8 = [
  { r: -1, c: 0, cost: 1 },
  { r: 1, c: 0, cost: 1 },
  { r: 0, c: -1, cost: 1 },
  { r: 0, c: 1, cost: 1 },
  { r: -1, c: -1, cost: SQRT2 },
  { r: -1, c: 1, cost: SQRT2 },
  { r: 1, c: -1, cost: SQRT2 },
  { r: 1, c: 1, cost: SQRT2 },
];

const DIRS_4 = [
  { r: -1, c: 0 },
  { r: 1, c: 0 },
  { r: 0, c: -1 },
  { r: 0, c: 1 },
];

export class CafePathfinder {
  /**
   * @param {Array<Array<number>|Uint8Array>} grid - 0 = lối đi, 1 = vật cản
   * @param {number} cellSize - Kích thước 1 ô (mặc định 0.5 cho sàn 30x30)
   * @param {{x: number, z: number}} origin - Góc nhỏ nhất (xMin, zMin) của lưới (mặc định -15, -15)
   */
  constructor(grid, cellSize = 0.5, origin = { x: -15, z: -15 }) {
    this.grid = grid;
    this.rows = grid.length;
    this.cols = grid[0].length;
    this.cellSize = cellSize;
    this.origin = { x: origin.x, z: origin.z };
  }

  worldToGrid(x, z) {
    const col = Math.floor((x - this.origin.x) / this.cellSize);
    const row = Math.floor((z - this.origin.z) / this.cellSize);
    return {
      row: Math.max(0, Math.min(this.rows - 1, row)),
      col: Math.max(0, Math.min(this.cols - 1, col)),
    };
  }

  gridToWorld(row, col, y = 0) {
    return {
      x: this.origin.x + (col + 0.5) * this.cellSize,
      y,
      z: this.origin.z + (row + 0.5) * this.cellSize,
    };
  }

  isInside(row, col) {
    return row >= 0 && row < this.rows && col >= 0 && col < this.cols;
  }

  isWalkable(row, col) {
    return this.isInside(row, col) && this.grid[row][col] === 0;
  }

  /**
   * Nếu ô đích nằm trong bàn/vật cản (kể cả bàn tròn bán kính lớn 4.2m),
   * dùng BFS mở rộng tìm ô trống gần điểm click nhất (ưu tiên phía gần robot hơn).
   */
  resolveWalkableCell(target, preferToward = null) {
    if (this.isWalkable(target.row, target.col)) {
      return { row: target.row, col: target.col };
    }

    const total = this.rows * this.cols;
    const visited = new Uint8Array(total);
    const queue = [{ row: target.row, col: target.col, dist: 0 }];
    visited[target.row * this.cols + target.col] = 1;

    let foundRingDist = Infinity;
    let bestCell = null;
    let bestScore = Infinity;

    let head = 0;
    while (head < queue.length) {
      const curr = queue[head++];
      // Cho phép duyệt thêm 1 vòng sau khi tìm thấy ô trống đầu tiên để chọn góc tiếp cận đẹp nhất
      if (curr.dist > foundRingDist + 1) break;

      if (this.isWalkable(curr.row, curr.col)) {
        if (foundRingDist === Infinity) foundRingDist = curr.dist;
        const clickDist = Math.hypot(curr.row - target.row, curr.col - target.col);
        const startDist = preferToward
          ? Math.hypot(curr.row - preferToward.row, curr.col - preferToward.col)
          : 0;
        const score = clickDist + startDist * 0.15;
        if (score < bestScore) {
          bestScore = score;
          bestCell = { row: curr.row, col: curr.col };
        }
        continue;
      }

      for (const d of DIRS_4) {
        const nr = curr.row + d.r;
        const nc = curr.col + d.c;
        if (!this.isInside(nr, nc)) continue;
        const idx = nr * this.cols + nc;
        if (visited[idx]) continue;
        visited[idx] = 1;
        queue.push({ row: nr, col: nc, dist: curr.dist + 1 });
      }
    }

    return bestCell;
  }

  // Giữ tương thích với tên hàm cũ
  resolveGoal(goal, start) {
    return this.resolveWalkableCell(goal, start);
  }

  /** Octile heuristic chuẩn cho lưới 8 hướng */
  _heuristic(r1, c1, r2, c2) {
    const dr = Math.abs(r1 - r2);
    const dc = Math.abs(c1 - c2);
    return dr + dc + (SQRT2 - 2) * Math.min(dr, dc);
  }

  /**
   * Kiểm tra đoạn thẳng nối 2 ô có hoàn toàn thông thoáng không (supercover sampling)
   * Dùng cho bước string-pulling làm mịn đường đi.
   */
  hasLineOfSight(a, b) {
    const steps = Math.max(Math.abs(b.row - a.row), Math.abs(b.col - a.col)) * 2;
    if (steps === 0) return this.isWalkable(a.row, a.col);

    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const fr = a.row + (b.row - a.row) * t;
      const fc = a.col + (b.col - a.col) * t;
      const r0 = Math.floor(fr + 0.5);
      const c0 = Math.floor(fc + 0.5);
      if (!this.isWalkable(r0, c0)) return false;

      // Kiểm tra biên nhỏ xung quanh để chắc chắn không sượt góc vật cản
      const rLow = Math.floor(fr + 0.25);
      const rHigh = Math.floor(fr + 0.75);
      const cLow = Math.floor(fc + 0.25);
      const cHigh = Math.floor(fc + 0.75);
      if (
        !this.isWalkable(rLow, cLow) ||
        !this.isWalkable(rHigh, cHigh) ||
        !this.isWalkable(rLow, cHigh) ||
        !this.isWalkable(rHigh, cLow)
      ) {
        return false;
      }
    }
    return true;
  }

  /** Làm mịn đường đi (string-pulling) để robot đi thẳng tự nhiên thay vì zic-zac */
  smoothPath(cellPath) {
    if (cellPath.length <= 2) return cellPath;
    const smoothed = [cellPath[0]];
    let anchor = 0;

    while (anchor < cellPath.length - 1) {
      let farthest = anchor + 1;
      for (let i = cellPath.length - 1; i > anchor + 1; i--) {
        if (this.hasLineOfSight(cellPath[anchor], cellPath[i])) {
          farthest = i;
          break;
        }
      }
      smoothed.push(cellPath[farthest]);
      anchor = farthest;
    }

    return smoothed;
  }

  /**
   * Tìm đường A* từ startCell tới rawGoalCell.
   * @returns {Array<{row: number, col: number}>}
   */
  findPath(rawStartCell, rawGoalCell, { smooth = true } = {}) {
    const startCell = this.resolveWalkableCell(rawStartCell);
    if (!startCell) return [];

    const goalCell = this.resolveWalkableCell(rawGoalCell, startCell);
    if (!goalCell) return [];

    if (startCell.row === goalCell.row && startCell.col === goalCell.col) {
      return [goalCell];
    }

    const total = this.rows * this.cols;
    const gScore = new Float32Array(total);
    gScore.fill(Infinity);
    const cameFrom = new Int32Array(total);
    cameFrom.fill(-1);
    const closed = new Uint8Array(total);

    const startIdx = startCell.row * this.cols + startCell.col;
    const goalIdx = goalCell.row * this.cols + goalCell.col;

    gScore[startIdx] = 0;
    const openHeap = new MinHeap();
    openHeap.push({
      idx: startIdx,
      row: startCell.row,
      col: startCell.col,
      f: this._heuristic(startCell.row, startCell.col, goalCell.row, goalCell.col),
    });

    while (openHeap.size > 0) {
      const curr = openHeap.pop();
      if (closed[curr.idx]) continue;

      if (curr.idx === goalIdx) {
        const rawPath = [];
        let trace = goalIdx;
        while (trace !== -1) {
          const r = Math.floor(trace / this.cols);
          const c = trace - r * this.cols;
          rawPath.push({ row: r, col: c });
          trace = cameFrom[trace];
        }
        rawPath.reverse();
        return smooth ? this.smoothPath(rawPath) : rawPath;
      }

      closed[curr.idx] = 1;
      const currG = gScore[curr.idx];

      for (const d of DIRS_8) {
        const nr = curr.row + d.r;
        const nc = curr.col + d.c;
        if (!this.isWalkable(nr, nc)) continue;

        // Chống cắt góc vật cản khi đi chéo
        if (d.r !== 0 && d.c !== 0) {
          if (!this.isWalkable(curr.row + d.r, curr.col) || !this.isWalkable(curr.row, curr.col + d.c)) {
            continue;
          }
        }

        const nIdx = nr * this.cols + nc;
        if (closed[nIdx]) continue;

        const tentativeG = currG + d.cost;
        if (tentativeG < gScore[nIdx]) {
          gScore[nIdx] = tentativeG;
          cameFrom[nIdx] = curr.idx;
          const f = tentativeG + this._heuristic(nr, nc, goalCell.row, goalCell.col);
          openHeap.push({ idx: nIdx, row: nr, col: nc, f });
        }
      }
    }

    return [];
  }

  /**
   * Tiện ích tìm đường trực tiếp theo tọa độ 3D (x, z) trong không gian sàn cafe.
   */
  findWorldPath(startX, startZ, goalX, goalZ, y = 0, options = { smooth: true }) {
    const startCell = this.worldToGrid(startX, startZ);
    const goalCell = this.worldToGrid(goalX, goalZ);
    const cellPath = this.findPath(startCell, goalCell, options);
    return {
      cellPath,
      worldPath: cellPath.map((c) => this.gridToWorld(c.row, c.col, y)),
    };
  }
}
