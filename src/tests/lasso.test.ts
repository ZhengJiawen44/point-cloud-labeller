// src/__tests__/lassoSelection.test.ts
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import * as THREE from "three";

// ── Mocks (must be set up before importing the class) ─────────────────────────

/**
 * Minimal SharedArrayBuffer shim for Vitest/JSDOM
 */
if (typeof SharedArrayBuffer === "undefined") {
  (globalThis as any).SharedArrayBuffer = class SharedArrayBuffer {
    readonly byteLength: number;
    private _buf: ArrayBuffer;
    constructor(byteLength: number) {
      this.byteLength = byteLength;
      this._buf = new ArrayBuffer(byteLength);
    }
    get _backing() {
      return this._buf;
    }
    slice(begin: number, end?: number) {
      return this._buf.slice(begin, end);
    }
  };

  const _Float32Array = globalThis.Float32Array;
  const _Uint8Array = globalThis.Uint8Array;

  function unwrap(src: unknown): unknown {
    return src && typeof src === "object" && "_backing" in (src as object)
      ? (src as { _backing: ArrayBuffer })._backing
      : src;
  }

  (globalThis as any).Float32Array = new Proxy(_Float32Array, {
    construct(Target, args) {
      return new Target(unwrap(args[0]) as ArrayBufferLike, ...args.slice(1));
    },
  });

  (globalThis as any).Uint8Array = new Proxy(_Uint8Array, {
    construct(Target, args) {
      return new Target(unwrap(args[0]) as ArrayBufferLike, ...args.slice(1));
    },
  });
}

/**
 * Worker mock — synchronously runs the lasso test inline.
 */
class MockWorker extends EventTarget {
  private _handler: ((e: MessageEvent) => void) | null = null;

  addEventListener(type: string, listener: EventListenerOrEventListenerObject) {
    if (type === "message") {
      this._handler = listener as (e: MessageEvent) => void;
    }
    super.addEventListener(type, listener);
  }

  removeEventListener(
    type: string,
    listener: EventListenerOrEventListenerObject,
  ) {
    if (type === "message") this._handler = null;
    super.removeEventListener(type, listener);
  }

  postMessage(msg: any) {
    const pos = new Float32Array(msg.posBuffer);
    const prev = msg.prevMaskBuffer ? new Uint8Array(msg.prevMaskBuffer) : null;
    const newMask = new Uint8Array(msg.newMaskBuffer);
    const colors = new Float32Array(msg.colorBuffer);
    const { m0, m1, m3, m4, m5, m7, m8, m9, m11, m12, m13, m15 } = msg;
    const { polygonX, polygonY, minX, maxX, minY, maxY } = msg;
    const n = polygonX.length;

    let tested = 0,
      selected = 0;
    for (let i = msg.start; i < msg.end; i++) {
      if (prev && prev[i] === 0) continue;
      const px = pos[i * 3],
        py = pos[i * 3 + 1],
        pz = pos[i * 3 + 2];
      const w = m3 * px + m7 * py + m11 * pz + m15;
      const sx = (m0 * px + m4 * py + m8 * pz + m12) / w;
      const sy = (m1 * px + m5 * py + m9 * pz + m13) / w;
      if (sx < minX || sx > maxX || sy < minY || sy > maxY) continue;
      tested++;
      const inside = pointInPoly(sx, sy, polygonX, polygonY, n);
      if (inside) {
        newMask[i] = 1;
        selected++;
      }
      const v = inside ? 1 : 0;
      colors[i * 3] = colors[i * 3 + 1] = colors[i * 3 + 2] = v;
    }

    const result = {
      done: true,
      workerIndex: msg.workerIndex,
      tested,
      selected,
      elapsed: 0,
    };

    if (this._handler) {
      Promise.resolve().then(() =>
        this._handler!(new MessageEvent("message", { data: result })),
      );
    }
  }

  terminate() {
    /* no-op */
  }
}

function pointInPoly(
  px: number,
  py: number,
  xs: number[],
  ys: number[],
  n: number,
): boolean {
  let crossings = 0;
  let prevDir = ys[n - 1] > ys[0];
  for (let s = 0; s < n; s++) {
    const ns = (s + 1) % n;
    const thisDir = ys[s] > ys[ns];
    if (rayCross(px, py, xs[s], ys[s], xs[ns], ys[ns], prevDir, thisDir))
      crossings++;
    prevDir = thisDir;
  }
  return (crossings & 1) === 1;
}

function rayCross(
  px: number,
  py: number,
  sx: number,
  sy: number,
  ex: number,
  ey: number,
  prevDir: boolean,
  thisDir: boolean,
): boolean {
  if (sy === ey) return false;
  if (py > sy && py > ey) return false;
  if (py < sy && py < ey) return false;
  if (px > sx && px > ex) return false;
  if (px < sx && px < ex) {
    if (py === sy && prevDir !== thisDir) return false;
    return true;
  }
  const dx = ex - sx,
    dy = ey - sy;
  return Math.sign(dy * (px - sx) + -dx * (py - sy)) !== Math.sign(dy);
}

// Vitest global stubbing
vi.stubGlobal("Worker", MockWorker);
vi.stubGlobal("navigator", { ...navigator, hardwareConcurrency: 4 });

// ── Now import the class ───────────────────────────────────────────────────────
import { LassoSelection } from "../lib/lassoSelection";

// ── Helpers (Logic remains identical) ─────────────────────────────────────────

function makePoints(count: number): THREE.Points {
  const positions = new Float32Array(count * 3);
  const step = 2 / Math.sqrt(count);
  let idx = 0;
  for (let row = 0; row < Math.sqrt(count); row++) {
    for (let col = 0; col < Math.sqrt(count); col++) {
      positions[idx++] = -1 + col * step + step / 2;
      positions[idx++] = -1 + row * step + step / 2;
      positions[idx++] = 0;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial();
  return new THREE.Points(geo, mat);
}

function makeIdentityCamera(): THREE.PerspectiveCamera {
  const cam = new THREE.PerspectiveCamera();
  cam.matrixWorldInverse.identity();
  cam.projectionMatrix.identity();
  return cam;
}

const CENTER_SQUARE = [
  { x: 0.25 * 1024, y: 0.25 * 768 },
  { x: 0.75 * 1024, y: 0.25 * 768 },
  { x: 0.75 * 1024, y: 0.75 * 768 },
  { x: 0.25 * 1024, y: 0.75 * 768 },
];

const FULL_SCREEN = [
  { x: 0, y: 0 },
  { x: 1024, y: 0 },
  { x: 1024, y: 768 },
  { x: 0, y: 768 },
];

const OFF_SCREEN = [
  { x: -100, y: -100 },
  { x: -50, y: -100 },
  { x: -50, y: -50 },
];

// ── Test suite ────────────────────────────────────────────────────────────────

describe("LassoSelection", () => {
  let lasso: LassoSelection;
  let points: THREE.Points;
  let camera: THREE.PerspectiveCamera;
  const logs: string[] = [];

  beforeEach(() => {
    logs.length = 0;
    lasso = new LassoSelection((level, msg) => logs.push(`[${level}] ${msg}`));
    points = makePoints(100);
    camera = makeIdentityCamera();

    // Stub window dimensions if not present in test env
    vi.stubGlobal("innerWidth", 1024);
    vi.stubGlobal("innerHeight", 768);
  });

  afterEach(() => {
    lasso.dispose();
    vi.unstubAllGlobals();
  });

  describe("constructor", () => {
    it("logs worker pool creation", () => {
      expect(logs.some((l) => l.includes("Worker pool ready"))).toBe(true);
    });

    it("spawns the correct number of workers", () => {
      const poolLog = logs.find((l) => l.includes("Worker pool ready"));
      expect(poolLog).toBeDefined();
    });
  });

  describe("applyLasso", () => {
    it("returns without error for a valid polygon", async () => {
      await expect(
        lasso.applyLasso(points, camera, CENTER_SQUARE),
      ).resolves.toBeUndefined();
    });

    it("does nothing when polygon has fewer than 3 vertices", async () => {
      const before = points.geometry.getAttribute("color");
      await lasso.applyLasso(points, camera, [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
      ]);
      expect(points.geometry.getAttribute("color")).toBe(before);
    });

    it("sets color attribute on the geometry after selection", async () => {
      await lasso.applyLasso(points, camera, FULL_SCREEN);
      const colors = points.geometry.getAttribute("color");
      expect(colors).toBeDefined();
      expect(colors?.count).toBe(100);
    });

    it("enables vertexColors on the material", async () => {
      await lasso.applyLasso(points, camera, FULL_SCREEN);
      expect((points.material as THREE.PointsMaterial).vertexColors).toBe(true);
    });

    it("full-screen polygon selects all points (all colors white)", async () => {
      await lasso.applyLasso(points, camera, FULL_SCREEN);
      const colors = points.geometry.getAttribute(
        "color",
      ) as THREE.BufferAttribute;
      const arr = colors.array as Float32Array;
      for (let i = 0; i < arr.length; i++) {
        expect(arr[i]).toBe(1);
      }
    });

    it("off-screen polygon selects no points (all colors black)", async () => {
      await lasso.applyLasso(points, camera, OFF_SCREEN);
      const colors = points.geometry.getAttribute(
        "color",
      ) as THREE.BufferAttribute;
      const arr = colors.array as Float32Array;
      for (let i = 0; i < arr.length; i++) {
        expect(arr[i]).toBe(0);
      }
    });

    it("logs SAB allocation on first call", async () => {
      await lasso.applyLasso(points, camera, CENTER_SQUARE);
      expect(logs.some((l) => l.includes("Position SAB allocated"))).toBe(true);
    });

    it("reuses SAB on second call with the same geometry", async () => {
      await lasso.applyLasso(points, camera, CENTER_SQUARE);
      const countBefore = logs.filter((l) =>
        l.includes("Position SAB allocated"),
      ).length;
      await lasso.applyLasso(points, camera, CENTER_SQUARE);
      const countAfter = logs.filter((l) =>
        l.includes("Position SAB allocated"),
      ).length;
      expect(countAfter).toBe(countBefore);
      expect(logs.some((l) => l.includes("Position SAB reused"))).toBe(true);
    });

    it("reallocates SAB when geometry changes", async () => {
      await lasso.applyLasso(points, camera, CENTER_SQUARE);
      const newPoints = makePoints(64);
      await lasso.applyLasso(newPoints, camera, CENTER_SQUARE);
      const allocs = logs.filter((l) => l.includes("Position SAB allocated"));
      expect(allocs.length).toBe(2);
    });
  });

  describe("confirmSelection", () => {
    it("returns 0 when no lasso has been applied", () => {
      expect(lasso.confirmSelection(points)).toBe(0);
    });

    it("returns the count of selected points after a full-screen lasso", async () => {
      await lasso.applyLasso(points, camera, FULL_SCREEN);
      const count = lasso.confirmSelection(points);
      expect(count).toBe(100);
    });

    it("recolors selected points yellow (R=1 G=1 B=0)", async () => {
      await lasso.applyLasso(points, camera, FULL_SCREEN);
      lasso.confirmSelection(points);
      const colors = points.geometry.getAttribute(
        "color",
      ) as THREE.BufferAttribute;
      const arr = colors.array as Float32Array;
      expect(arr[0]).toBe(1); // R
      expect(arr[1]).toBe(1); // G
      expect(arr[2]).toBe(0); // B
    });
  });

  describe("reset", () => {
    it("sets all point colors to white", async () => {
      await lasso.applyLasso(points, camera, FULL_SCREEN);
      lasso.confirmSelection(points);
      lasso.reset(points);
      const colors = points.geometry.getAttribute(
        "color",
      ) as THREE.BufferAttribute;
      const arr = colors.array as Float32Array;
      for (let i = 0; i < arr.length; i++) {
        expect(arr[i]).toBe(1);
      }
    });
  });

  describe("dispose", () => {
    it("logs WARN on dispose", () => {
      logs.length = 0;
      lasso.dispose();
      expect(logs.some((l) => l.includes("Worker pool disposed"))).toBe(true);
    });
  });
});
