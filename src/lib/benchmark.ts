// @ts-ignore
global.window = { innerWidth: 1920, innerHeight: 1080 };
import * as THREE from "three";
import * as fs from "fs";
import * as path from "path";
import {
  applyLassoSelection,
  resetLassoSelection,
} from "./applyLassoSelection";

const LOG_FILE = path.resolve(process.cwd(), "benchmarkLogs.txt");

function log(msg: string) {
  console.log(msg);
  fs.appendFileSync(LOG_FILE, msg + "\n");
}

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

function makeCamera(): THREE.PerspectiveCamera {
  const camera = new THREE.PerspectiveCamera(75, 16 / 9, 0.1, 1000);
  camera.position.set(0, 0, 5);
  camera.updateMatrixWorld();
  return camera;
}

function makeLassoPolygon(): { x: number; y: number }[] {
  const cx = 960;
  const cy = 540;
  const r = 800;
  const steps = 64;
  return Array.from({ length: steps }, (_, i) => {
    const angle = (i / steps) * Math.PI * 2;
    return {
      x: cx + Math.cos(angle) * r,
      y: cy + Math.sin(angle) * r,
    };
  });
}

function benchmark(
  label: string,
  fn: () => void,
  iterations: number = 5,
): void {
  fn(); // warmup

  const times: number[] = [];
  for (let i = 0; i < iterations; i++) {
    const start = performance.now();
    fn();
    times.push(performance.now() - start);
  }

  const avg = times.reduce((a, b) => a + b, 0) / times.length;
  const min = Math.min(...times);
  const max = Math.max(...times);
  const utc = new Date().toUTCString();

  log(`\n  [${utc}] ${label}`);
  log(`  avg: ${avg.toFixed(2)}ms`);
  log(`  min: ${min.toFixed(2)}ms`);
  log(`  max: ${max.toFixed(2)}ms`);
  log(`  runs: ${iterations}`);
}

const POINT_COUNTS = [10_000, 100_000, 500_000, 1_000_000];
const camera = makeCamera();
const polygon = makeLassoPolygon();

log(`\n${"=".repeat(60)}`);
log(`Benchmark run — ${new Date().toUTCString()}`);
log("=".repeat(60));

for (const count of POINT_COUNTS) {
  const points = makePoints(count);
  benchmark(`applyLassoSelection — ${count.toLocaleString()} points`, () => {
    resetLassoSelection();
    applyLassoSelection(points, camera, polygon);
  });
}
