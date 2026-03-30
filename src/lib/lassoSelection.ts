import * as THREE from "three";
import { pointRayCrossesShape } from "./pointRayCrossesShape";

/**
 * Handles lasso-based point selection in a 3D scene by projecting points into
 * NDC (Normalized Device Coordinates) space and testing containment within a
 * user-drawn polygon.
 */
export class LassoSelection {
  /** Bitmask tracking which points passed the last lasso test. 1 = inside lasso, 0 = outside or culled. */
  private visibleMask: Uint8Array | null = null;

  /** Total number of points in the last processed geometry. */
  private count: number = 0;

  /**
   * Projects all points in a THREE.Points object into NDC space and tests each
   * against the lasso polygon. Points inside the polygon are highlighted white;
   * all others are darkened. Updates visibleMask for use by confirmSelection().
   * @param points THREE.Points object whose geometry position attribute will be tested
   * @param camera Scene camera used to build the world-to-NDC projection matrix
   * @param polygon Array of screen-space {x, y} vertices defining the lasso shape
   */
  applyLasso(
    points: THREE.Points,
    camera: THREE.Camera,
    polygon: { x: number; y: number }[],
  ) {
    if (polygon.length < 3) return;

    // Convert raw screen-space polygon vertices to NDC [-1, 1] range
    const ndcPolygon = polygon.map((p) => {
      return {
        x: (p.x / window.innerWidth) * 2 - 1,
        y: -((p.y / window.innerHeight) * 2 - 1),
      };
    });

    // Build closed polygon as Line3 segments for ray-crossing tests
    const segments: THREE.Line3[] = ndcPolygon.map((p, i) => {
      const next = ndcPolygon[(i + 1) % ndcPolygon.length];
      const line = new THREE.Line3();
      line.start.set(p.x, p.y, 0);
      line.end.set(next.x, next.y, 0);
      return line;
    });

    // Combined world → view → clip matrix for projecting each point into NDC
    const toScreenSpaceMatrix = new THREE.Matrix4()
      .copy(points.matrixWorld)
      .premultiply((camera as THREE.PerspectiveCamera).matrixWorldInverse)
      .premultiply((camera as THREE.PerspectiveCamera).projectionMatrix);

    // Cache matrix elements to avoid repeated property lookups inside the loop
    const e = toScreenSpaceMatrix.elements;
    const m0 = e[0],
      m4 = e[4],
      m8 = e[8],
      m12 = e[12];
    const m1 = e[1],
      m5 = e[5],
      m9 = e[9],
      m13 = e[13];
    const m3 = e[3],
      m7 = e[7],
      m11 = e[11],
      m15 = e[15];

    // Compute bounding box of the NDC polygon for early-out rejection before the ray test
    let minX = Infinity,
      maxX = -Infinity;
    let minY = Infinity,
      maxY = -Infinity;
    for (const p of ndcPolygon) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }

    const positions = points.geometry.attributes.position;
    const posArray = positions.array as Float32Array;
    this.count = positions.count;

    const colors = new Float32Array(this.count * 3);
    const screenPoint = new THREE.Vector2();
    const newVisibleMask = new Uint8Array(this.count);

    for (let i = 0; i < this.count; i++) {
      // Skip points already culled by a previous lasso pass
      if (this.visibleMask !== null && !this.visibleMask[i]) continue;

      const i3 = i * 3;
      const px = posArray[i3];
      const py = posArray[i3 + 1];
      const pz = posArray[i3 + 2];

      // Manual perspective divide to get NDC coordinates for this point
      const w = m3 * px + m7 * py + m11 * pz + m15;
      const sx = (m0 * px + m4 * py + m8 * pz + m12) / w;
      const sy = (m1 * px + m5 * py + m9 * pz + m13) / w;

      // Skip ray casting if outside bounding box
      if (sx < minX || sx > maxX || sy < minY || sy > maxY) continue;

      screenPoint.set(sx, sy);
      const inside = pointRayCrossesShape(screenPoint, segments);

      if (inside) newVisibleMask[i] = 1;

      // White (1,1,1) for selected points, black (0,0,0) for unselected
      colors[i3] = inside ? 1 : 0;
      colors[i3 + 1] = inside ? 1 : 0;
      colors[i3 + 2] = inside ? 1 : 0;
    }

    this.visibleMask = newVisibleMask;
    this.applyColors(points, colors);
  }

  /**
   * Commits the current lasso selection by recoloring selected points yellow
   * and clearing the pending visibleMask. Should be called once the user
   * releases the lasso draw gesture.
   * @param points THREE.Points object to update colors on
   * @returns Number of newly confirmed selected points
   */
  confirmSelection(points: THREE.Points): number {
    if (!this.visibleMask) return 0;

    let newly = 0;
    // Start with all points white, then tint selected ones yellow
    const colors = new Float32Array(this.count * 3).fill(1);

    //Set RGB values for selected point
    for (let i = 0; i < this.count; i++) {
      if (this.visibleMask[i] === 1) {
        const i3 = i * 3;
        colors[i3] = 1;
        colors[i3 + 1] = 1;
        colors[i3 + 2] = 0;
        newly++;
      }
    }

    this.applyColors(points, colors);
    this.visibleMask = null;
    return newly;
  }

  /**
   * Clears all selection state and resets every point to white (unselected).
   * @param points THREE.Points object to reset colors on
   */
  reset(points: THREE.Points) {
    const colors = new Float32Array(this.count * 3).fill(1);
    this.applyColors(points, colors);
    this.visibleMask = null;
    this.count = 0;
  }

  /**
   * Writes a color buffer to the geometry's "color" attribute and flags it
   * for GPU upload. Also ensures vertexColors is enabled on the material.
   * @param points THREE.Points object to update
   * @param colors Flat Float32Array of RGB triplets, one per point
   */
  private applyColors(points: THREE.Points, colors: Float32Array) {
    points.geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    points.geometry.attributes.color.needsUpdate = true;
    (points.material as THREE.PointsMaterial).vertexColors = true;
    (points.material as THREE.PointsMaterial).needsUpdate = true;
  }
}
