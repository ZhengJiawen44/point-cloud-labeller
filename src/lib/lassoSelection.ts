import * as THREE from "three";
import type { WorkerResult } from "../workers/lassoWorker";
import type { LogLevel } from "../composables/useDebugLog";

export type LogFn = (
  level: LogLevel,
  message: string,
  meta?: Record<string, string | number>,
) => void;

/** Determines worker count based on hardware, capped at 8 to prevent overhead */
const WORKER_COUNT = Math.min(navigator.hardwareConcurrency || 4, 8);

/**
 * Manages multi-threaded lasso selection for THREE.Points using Web Workers and SharedArrayBuffers.
 * Provides high-performance point-in-polygon testing by offloading spatial calculations.
 */
export class LassoSelection {
  private posBuffer: SharedArrayBuffer | null = null;
  private visibleMaskBuffer: SharedArrayBuffer | null = null;
  private colorBuffer: SharedArrayBuffer | null = null;
  private lastPosArray: Float32Array | null = null;
  private count = 0;
  private workers: Worker[] = [];
  private readonly log: LogFn;

  /**
   * Initializes the worker pool and ensures environment compatibility.
   * @param log Optional callback for debug logging and performance metrics.
   */
  constructor(log: LogFn = () => {}) {
    this.log = log;

    // If SharedArrayBuffer is missing, the multi-threaded approach cannot function.
    // This usually requires specific COOP/COEP headers on the server.
    if (typeof SharedArrayBuffer === "undefined") {
      this.log(
        "ERROR",
        "SharedArrayBuffer unavailable — add COOP/COEP headers",
      );
      throw new Error("SharedArrayBuffer is unavailable.");
    }

    // Spawn the worker pool using the provided worker script URL
    for (let i = 0; i < WORKER_COUNT; i++) {
      this.workers.push(
        new Worker(new URL("../workers/lassoWorker.ts", import.meta.url), {
          type: "module",
        }),
      );
    }

    this.log("INFO", "Worker pool ready", {
      workers: WORKER_COUNT,
      hardwareConcurrency: navigator.hardwareConcurrency ?? "unknown",
    });
  }

  /**
   * Project 3D points to 2D screen space and perform the lasso intersection test.
   * @param points The THREE.Points object containing the geometry to test.
   * @param camera The camera used for the current view projection.
   * @param polygon Array of screen-space {x, y} coordinates defining the lasso shape.
   */
  async applyLasso(
    points: THREE.Points,
    camera: THREE.Camera,
    polygon: { x: number; y: number }[],
  ): Promise<void> {
    // If polygon has fewer than 3 points, it cannot enclose an area, so skip.
    if (polygon.length < 3) {
      this.log("WARN", "Polygon has fewer than 3 vertices — skipping");
      return;
    }

    const t_total = performance.now();

    // Prepare geometry data and determine if the position buffer needs a sync.
    const positions = points.geometry.attributes.position;
    const posArray = positions.array as Float32Array;
    this.count = positions.count;

    // If the geometry reference hasn't changed, reuse the existing SharedArrayBuffer.
    const sabAlreadySynced =
      this.posBuffer &&
      this.posBuffer.byteLength === posArray.byteLength &&
      this.lastPosArray === posArray;

    if (!sabAlreadySynced) {
      const t0 = performance.now();
      this.posBuffer = new SharedArrayBuffer(posArray.byteLength);
      new Float32Array(this.posBuffer).set(posArray);
      this.lastPosArray = posArray;
      this.log("INFO", "Position SAB allocated & synced", {
        points: this.count,
        bytesMB: +(posArray.byteLength / 1_048_576).toFixed(2),
        syncMs: +(performance.now() - t0).toFixed(2),
      });
    } else {
      this.log("INFO", "Position SAB reused (geometry unchanged)", {
        points: this.count,
      });
    }

    // Convert screen coordinates to Normalized Device Coordinates (NDC) -1 to 1.
    // Also calculate the Axis-Aligned Bounding Box (AABB) for early-exit testing.
    const W = window.innerWidth;
    const H = window.innerHeight;
    const polygonX: number[] = [];
    const polygonY: number[] = [];
    let minX = Infinity,
      maxX = -Infinity,
      minY = Infinity,
      maxY = -Infinity;

    for (const p of polygon) {
      const nx = (p.x / W) * 2 - 1;
      const ny = -((p.y / H) * 2 - 1);
      polygonX.push(nx);
      polygonY.push(ny);
      if (nx < minX) minX = nx;
      if (nx > maxX) maxX = nx;
      if (ny < minY) minY = ny;
      if (ny > maxY) maxY = ny;
    }

    // Pre-calculate the combined World-View-Projection matrix for the workers.
    const mat = new THREE.Matrix4()
      .copy(points.matrixWorld)
      .premultiply((camera as THREE.PerspectiveCamera).matrixWorldInverse)
      .premultiply((camera as THREE.PerspectiveCamera).projectionMatrix);

    const e = mat.elements;
    const matProps = {
      m0: e[0],
      m1: e[1],
      m3: e[3],
      m4: e[4],
      m5: e[5],
      m7: e[7],
      m8: e[8],
      m9: e[9],
      m11: e[11],
      m12: e[12],
      m13: e[13],
      m15: e[15],
    };

    // Allocate output buffers for the selection mask (1 byte/pt) and colors (12 bytes/pt).
    const newMaskBuffer = new SharedArrayBuffer(this.count);
    const colorBuffer = new SharedArrayBuffer(this.count * 3 * 4);

    // Calculate workload distribution across the worker pool.
    const chunkSize = Math.ceil(this.count / WORKER_COUNT);
    const workerPromises = this.workers.map((worker, idx) => {
      const start = idx * chunkSize;
      const end = Math.min(start + chunkSize, this.count);
      if (start >= end) return Promise.resolve();

      return new Promise<void>((resolve) => {
        const handler = (ev: MessageEvent<WorkerResult>) => {
          worker.removeEventListener("message", handler);
          workerResults.push(ev.data);
          resolve();
        };
        worker.addEventListener("message", handler);

        // Send all shared buffers and projection parameters to the worker.
        worker.postMessage({
          posBuffer: this.posBuffer,
          prevMaskBuffer: this.visibleMaskBuffer,
          newMaskBuffer,
          colorBuffer,
          start,
          end,
          ...matProps,
          polygonX,
          polygonY,
          minX,
          maxX,
          minY,
          maxY,
          workerIndex: idx,
        });
      });
    });

    const workerResults: WorkerResult[] = [];
    await Promise.all(workerPromises);

    // After all chunks are processed, update state and apply visual feedback.
    const totalMs = +(performance.now() - t_total).toFixed(2);
    this.visibleMaskBuffer = newMaskBuffer;
    this.colorBuffer = colorBuffer;
    this.applyColors(points, new Float32Array(colorBuffer));

    this.log("PERF", "applyLasso complete", { totalMs });
  }

  /**
   * Finalizes the current selection and highlights selected points in yellow.
   * @param points The THREE.Points object to apply the final colors to.
   * @returns The number of points successfully selected.
   */
  confirmSelection(points: THREE.Points): number {
    // If no mask exists, there is no selection to confirm, return 0.
    if (!this.visibleMaskBuffer) return 0;

    const mask = new Uint8Array(this.visibleMaskBuffer);
    const colors = new Float32Array(this.count * 3).fill(1); // Default to white
    let newly = 0;

    // Loop through the mask; if bit is set, change color to yellow (RGB: 1, 1, 0).
    for (let i = 0; i < this.count; i++) {
      if (mask[i] === 1) {
        const i3 = i * 3;
        colors[i3] = 1;
        colors[i3 + 1] = 1;
        colors[i3 + 2] = 0;
        newly++;
      }
    }

    this.applyColors(points, colors);
    this.visibleMaskBuffer = null;
    this.colorBuffer = null;

    return newly;
  }

  /**
   * Clears all selection masks and reverts point colors to default white.
   * @param points The THREE.Points object to reset.
   */
  reset(points: THREE.Points): void {
    this.applyColors(points, new Float32Array(this.count * 3).fill(1));
    this.visibleMaskBuffer = null;
    this.colorBuffer = null;
    this.count = 0;
    this.log("WARN", "Selection reset — all points cleared");
  }

  /** Terminate all workers to free up system resources. */
  dispose(): void {
    this.workers.forEach((w) => w.terminate());
    this.workers = [];
    this.log("WARN", "Worker pool disposed");
  }

  /**
   * Internal helper to update the THREE.js geometry attributes and material.
   * @param points The target THREE.Points object.
   * @param colors The Float32Array containing RGB data.
   */
  private applyColors(points: THREE.Points, colors: Float32Array): void {
    points.geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    points.geometry.attributes.color.needsUpdate = true;
    (points.material as THREE.PointsMaterial).vertexColors = true;
    (points.material as THREE.PointsMaterial).needsUpdate = true;
  }
}
