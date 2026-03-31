// src/workers/lassoWorker.ts
//
// Reports back: { done, workerIndex, elapsed, tested, selected }
// so the main thread can log per-worker performance.

interface LassoTask {
  posBuffer: SharedArrayBuffer;
  prevMaskBuffer: SharedArrayBuffer | null;
  newMaskBuffer: SharedArrayBuffer;
  colorBuffer: SharedArrayBuffer;
  start: number;
  end: number;
  m0: number;
  m1: number;
  m3: number;
  m4: number;
  m5: number;
  m7: number;
  m8: number;
  m9: number;
  m11: number;
  m12: number;
  m13: number;
  m15: number;
  polygonX: number[];
  polygonY: number[];
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  workerIndex: number;
}

export interface WorkerResult {
  done: true;
  workerIndex: number;
  tested: number;
  selected: number;
  elapsed: number;
}

self.onmessage = function (e: MessageEvent<LassoTask>) {
  const t0 = performance.now();

  const {
    posBuffer,
    prevMaskBuffer,
    newMaskBuffer,
    colorBuffer,
    start,
    end,
    m0,
    m1,
    m3,
    m4,
    m5,
    m7,
    m8,
    m9,
    m11,
    m12,
    m13,
    m15,
    polygonX,
    polygonY,
    minX,
    maxX,
    minY,
    maxY,
    workerIndex,
  } = e.data;

  const posArray = new Float32Array(posBuffer);
  const prevMask = prevMaskBuffer ? new Uint8Array(prevMaskBuffer) : null;
  const newMask = new Uint8Array(newMaskBuffer);
  const colors = new Float32Array(colorBuffer);
  const polyLen = polygonX.length;

  let tested = 0;
  let selected = 0;

  for (let i = start; i < end; i++) {
    if (prevMask !== null && prevMask[i] === 0) continue;

    const i3 = i * 3;
    const px = posArray[i3];
    const py = posArray[i3 + 1];
    const pz = posArray[i3 + 2];

    const w = m3 * px + m7 * py + m11 * pz + m15;
    const sx = (m0 * px + m4 * py + m8 * pz + m12) / w;
    const sy = (m1 * px + m5 * py + m9 * pz + m13) / w;

    if (sx < minX || sx > maxX || sy < minY || sy > maxY) continue;

    tested++;
    const inside = pointInPolygon(sx, sy, polygonX, polygonY, polyLen);
    if (inside) {
      newMask[i] = 1;
      selected++;
    }

    const v = inside ? 1 : 0;
    colors[i3] = v;
    colors[i3 + 1] = v;
    colors[i3 + 2] = v;
  }

  self.postMessage({
    done: true,
    workerIndex,
    tested,
    selected,
    elapsed: performance.now() - t0,
  } satisfies WorkerResult);
};

// ── Geometry helpers (no THREE.js in worker) ────────────────────────────────

function pointInPolygon(
  px: number,
  py: number,
  polyX: number[],
  polyY: number[],
  n: number,
): boolean {
  let crossings = 0;
  let prevDir = polyY[n - 1] > polyY[0];
  for (let s = 0; s < n; s++) {
    const nextS = (s + 1) % n;
    const thisDir = polyY[s] > polyY[nextS];
    if (
      rayCrossesSegment(
        px,
        py,
        polyX[s],
        polyY[s],
        polyX[nextS],
        polyY[nextS],
        prevDir,
        thisDir,
      )
    )
      crossings++;
    prevDir = thisDir;
  }
  return (crossings & 1) === 1;
}

function rayCrossesSegment(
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
  const dx = ex - sx;
  const dy = ey - sy;
  const dot = dy * (px - sx) + -dx * (py - sy);
  return Math.sign(dot) !== Math.sign(dy);
}
