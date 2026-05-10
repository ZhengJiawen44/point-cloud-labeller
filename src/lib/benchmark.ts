// @ts-ignore
global.window = { innerWidth: 1920, innerHeight: 1080 };
// @ts-ignore
Object.defineProperty(global, "navigator", {
  value: { hardwareConcurrency: 8 },
  configurable: true,
  writable: true,
});
import * as THREE from "three";
import * as fs from "fs";
import * as path from "path";
import { LassoSelection } from "./lassoSelection";

// ── Node.js Shims for Web APIs ──────────────────────────────────────────────

/**
 * Mock Worker for Node.js environment so the class can instantiate.
 * This runs the logic synchronously for benchmarking purposes.
 */
class MockWorker extends EventTarget {
  terminate() {}
  postMessage(data: any) {
    // We simulate the worker response immediately for the benchmark
    setTimeout(() => {
      this.dispatchEvent(
        new MessageEvent("message", {
          data: {
            done: true,
            workerIndex: data.workerIndex,
            tested: 0,
            selected: 0,
            elapsed: 0,
          },
        }),
      );
    }, 0);
  }
}

// @ts-ignore
if (typeof global.Worker === "undefined") global.Worker = MockWorker;

/**
 * SharedArrayBuffer shim for older Node environments if necessary
 */
if (typeof SharedArrayBuffer === "undefined") {
  // @ts-ignore
  global.SharedArrayBuffer = ArrayBuffer;
}

// ── Benchmark Configuration ─────────────────────────────────────────────────

const LOG_FILE = path.resolve(process.cwd(), "benchmarkLogs.txt");

function log(msg: string) {
  console.log(msg);
  fs.appendFileSync(LOG_FILE, msg + "\n");
}

/** Creates a random point cloud */
function makePoints(count: number): THREE.Points {
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count * 3; i++) {
    positions[i] = (Math.random() - 0.5) * 10;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({ size: 0.05 });
  return new THREE.Points(geometry, material);
}

/** Creates a camera positioned at a standard distance */
function makeCamera(): THREE.PerspectiveCamera {
  const camera = new THREE.PerspectiveCamera(75, 1920 / 1080, 0.1, 1000);
  camera.position.set(0, 0, 5);
  camera.updateMatrixWorld();
  return camera;
}

/** Creates a circular lasso polygon in screen coordinates */
function makeLassoPolygon(): { x: number; y: number }[] {
  const cx = 960;
  const cy = 540;
  const r = 400;
  const steps = 64;
  return Array.from({ length: steps }, (_, i) => {
    const angle = (i / steps) * Math.PI * 2;
    return {
      x: cx + Math.cos(angle) * r,
      y: cy + Math.sin(angle) * r,
    };
  });
}

/** Core benchmarking loop for async tasks */
async function runBenchmark(
  label: string,
  lassoInstance: LassoSelection,
  points: THREE.Points,
  camera: THREE.Camera,
  polygon: { x: number; y: number }[],
  iterations: number = 5,
) {
  // Warmup
  await lassoInstance.applyLasso(points, camera, polygon);

  const times: number[] = [];
  for (let i = 0; i < iterations; i++) {
    const start = performance.now();
    await lassoInstance.applyLasso(points, camera, polygon);
    times.push(performance.now() - start);
  }

  const avg = times.reduce((a, b) => a + b, 0) / times.length;
  const min = Math.min(...times);
  const max = Math.max(...times);

  log(`\n  [${new Date().toUTCString()}] ${label}`);
  log(`  avg: ${avg.toFixed(2)}ms`);
  log(`  min: ${min.toFixed(2)}ms`);
  log(`  max: ${max.toFixed(2)}ms`);
  log(`  runs: ${iterations}`);
}

// ── Execution ───────────────────────────────────────────────────────────────

const POINT_COUNTS = [10_000, 100_000, 500_000, 1_000_000];
const camera = makeCamera();
const polygon = makeLassoPolygon();

log(`\n${"=".repeat(60)}`);
log(`Lasso Selection Benchmark — ${new Date().toUTCString()}`);
log("=".repeat(60));

const lasso = new LassoSelection((level, msg) => {
  // Only log high-level performance notes from the class to the console
  if (level === "PERF") console.log(`    >> ${msg}`);
});

(async () => {
  try {
    for (const count of POINT_COUNTS) {
      const points = makePoints(count);
      await runBenchmark(
        `applyLasso — ${count.toLocaleString()} points`,
        lasso,
        points,
        camera,
        polygon,
      );
    }
  } catch (err) {
    console.error("Benchmark failed:", err);
  } finally {
    lasso.dispose();
    log("\nBenchmark complete.");
  }
})();
