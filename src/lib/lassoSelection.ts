// src/lib/lassoSelection.ts
import * as THREE from "three";
import type { WorkerResult } from "../workers/lassoWorker";
import type { LogLevel } from "../composables/useDebugLog";

export type LogFn = (
  level: LogLevel,
  message: string,
  meta?: Record<string, string | number>,
) => void;

const WORKER_COUNT = Math.min(navigator.hardwareConcurrency || 4, 8);

export class LassoSelection {
  private posBuffer: SharedArrayBuffer | null = null;
  private visibleMaskBuffer: SharedArrayBuffer | null = null;
  private colorBuffer: SharedArrayBuffer | null = null;
  private lastPosArray: Float32Array | null = null;
  private count = 0;
  private workers: Worker[] = [];
  private readonly log: LogFn;

  constructor(log: LogFn = () => {}) {
    this.log = log;

    if (typeof SharedArrayBuffer === "undefined") {
      this.log(
        "ERROR",
        "SharedArrayBuffer unavailable — add COOP/COEP headers",
      );
      throw new Error("SharedArrayBuffer is unavailable.");
    }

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

  // ---------------------------------------------------------------------------

  async applyLasso(
    points: THREE.Points,
    camera: THREE.Camera,
    polygon: { x: number; y: number }[],
  ): Promise<void> {
    if (polygon.length < 3) {
      this.log("WARN", "Polygon has fewer than 3 vertices — skipping");
      return;
    }

    const t_total = performance.now();

    // ── 1. Sync position buffer ───────────────────────────────────────────────
    const positions = points.geometry.attributes.position;
    const posArray = positions.array as Float32Array;
    this.count = positions.count;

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

    // ── 2. Build NDC polygon ──────────────────────────────────────────────────
    const W = window.innerWidth;
    const H = window.innerHeight;
    const polygonX: number[] = [];
    const polygonY: number[] = [];
    let minX = Infinity,
      maxX = -Infinity;
    let minY = Infinity,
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

    this.log("INFO", "Lasso polygon ready", {
      vertices: polygon.length,
      ndcMinX: +minX.toFixed(3),
      ndcMaxX: +maxX.toFixed(3),
      ndcMinY: +minY.toFixed(3),
      ndcMaxY: +maxY.toFixed(3),
      aabbAreaPct: +((((maxX - minX) * (maxY - minY)) / 4) * 100).toFixed(1),
    });

    // ── 3. Projection matrix ──────────────────────────────────────────────────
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

    // ── 4. Output SABs ────────────────────────────────────────────────────────
    const newMaskBuffer = new SharedArrayBuffer(this.count);
    const colorBuffer = new SharedArrayBuffer(this.count * 3 * 4);

    const maskBytesMB = +(this.count / 1_048_576).toFixed(2);
    const colorBytesMB = +((this.count * 12) / 1_048_576).toFixed(2);
    this.log("INFO", "Output SABs allocated", {
      maskMB: maskBytesMB,
      colorMB: colorBytesMB,
      refinementPass: this.visibleMaskBuffer ? "yes" : "no",
    });

    // ── 5. Dispatch workers ───────────────────────────────────────────────────
    const chunkSize = Math.ceil(this.count / WORKER_COUNT);
    const activeCount = this.workers.filter(
      (_, i) => i * chunkSize < this.count,
    ).length;

    this.log("INFO", `Dispatching ${activeCount} workers`, {
      totalPoints: this.count,
      chunkSize,
      workers: activeCount,
    });

    const workerResults: WorkerResult[] = [];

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

    await Promise.all(workerPromises);

    // ── 6. Log per-worker results ─────────────────────────────────────────────
    workerResults
      .sort((a, b) => a.workerIndex - b.workerIndex)
      .forEach((r) => {
        const start = r.workerIndex * chunkSize;
        const end = Math.min(start + chunkSize, this.count);
        this.log("WORKER", `Worker ${r.workerIndex} done`, {
          range: `${start}–${end}`,
          chunk: end - start,
          tested: r.tested,
          selected: r.selected,
          hitRate:
            r.tested > 0
              ? `${((r.selected / r.tested) * 100).toFixed(1)}%`
              : "0%",
          elapsedMs: +r.elapsed.toFixed(2),
        });
      });

    const totalSelected = workerResults.reduce((s, r) => s + r.selected, 0);
    const totalTested = workerResults.reduce((s, r) => s + r.tested, 0);
    const totalMs = +(performance.now() - t_total).toFixed(2);

    this.log("PERF", "applyLasso complete", {
      totalPoints: this.count,
      aabbTested: totalTested,
      aabbSkipped: this.count - totalTested,
      selected: totalSelected,
      selectedPct: `${((totalSelected / this.count) * 100).toFixed(2)}%`,
      totalMs,
      throughputMpts: +(this.count / totalMs / 1000).toFixed(2),
    });

    this.visibleMaskBuffer = newMaskBuffer;
    this.colorBuffer = colorBuffer;
    this.applyColors(points, new Float32Array(colorBuffer));
  }

  // ---------------------------------------------------------------------------

  confirmSelection(points: THREE.Points): number {
    if (!this.visibleMaskBuffer) return 0;

    const mask = new Uint8Array(this.visibleMaskBuffer);
    const colors = new Float32Array(this.count * 3).fill(1);
    let newly = 0;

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

    this.log("INFO", "Selection confirmed", {
      newlyClassified: newly,
      totalPoints: this.count,
    });

    return newly;
  }

  // ---------------------------------------------------------------------------

  reset(points: THREE.Points): void {
    this.applyColors(points, new Float32Array(this.count * 3).fill(1));
    this.visibleMaskBuffer = null;
    this.colorBuffer = null;
    this.log("WARN", "Selection reset — all points cleared");
    this.count = 0;
  }

  // ---------------------------------------------------------------------------

  dispose(): void {
    this.workers.forEach((w) => w.terminate());
    this.workers = [];
    this.log("WARN", "Worker pool disposed");
  }

  // ---------------------------------------------------------------------------

  private applyColors(points: THREE.Points, colors: Float32Array): void {
    points.geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    points.geometry.attributes.color.needsUpdate = true;
    (points.material as THREE.PointsMaterial).vertexColors = true;
    (points.material as THREE.PointsMaterial).needsUpdate = true;
  }
}
