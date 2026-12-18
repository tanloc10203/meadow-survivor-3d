/**
 * Zero-allocation 2D Spatial Hash Grid backed by Int32Array intrusive linked lists.
 * Keeps enemy-enemy separation, projectile hits, and nearest-target lookup O(1)
 * even with 500+ active enemies.
 */
export class SpatialHash {
  constructor(halfExtent, cellSize, maxItems) {
    this.cellSize = cellSize;
    this.invCellSize = 1 / cellSize;
    this.origin = -halfExtent;
    this.cols = Math.ceil((halfExtent * 2) / cellSize);
    this.head = new Int32Array(this.cols * this.cols);
    this.next = new Int32Array(maxItems);
    this.clear();
  }

  clear() {
    this.head.fill(-1);
  }

  _coord(v) {
    let c = Math.floor((v - this.origin) * this.invCellSize);
    if (c < 0) c = 0;
    else if (c >= this.cols) c = this.cols - 1;
    return c;
  }

  insert(id, x, z) {
    const cx = this._coord(x);
    const cz = this._coord(z);
    const cell = cz * this.cols + cx;
    this.next[id] = this.head[cell];
    this.head[cell] = id;
  }

  /**
   * Appends candidate item IDs into a reusable Int32Array or JS array.
   * Returns number of written items.
   */
  query(x, z, radius, out) {
    const minX = this._coord(x - radius);
    const maxX = this._coord(x + radius);
    const minZ = this._coord(z - radius);
    const maxZ = this._coord(z + radius);
    const cols = this.cols;
    const head = this.head;
    const next = this.next;

    let count = 0;
    for (let cz = minZ; cz <= maxZ; cz++) {
      const row = cz * cols;
      for (let cx = minX; cx <= maxX; cx++) {
        let id = head[row + cx];
        while (id !== -1) {
          out[count++] = id;
          id = next[id];
        }
      }
    }
    return count;
  }
}
