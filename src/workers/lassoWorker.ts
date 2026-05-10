/**
 * Data structure received by the worker to process a chunk of points.
 * Contains SharedArrayBuffers for zero-copy memory access and projection matrix elements.
 */
interface LassoTask {
  posBuffer: SharedArrayBuffer; // Raw XYZ positions
  prevMaskBuffer: SharedArrayBuffer | null; // Previous selection state for refinement
  newMaskBuffer: SharedArrayBuffer; // Buffer to write new selection state
  colorBuffer: SharedArrayBuffer; // Buffer to write RGB feedback
  start: number; // Starting index for this worker's chunk
  end: number; // Ending index for this worker's chunk
  m0: number;
  m1: number;
  m3: number; // Matrix elements for manual projection
  m4: number;
  m5: number;
  m7: number;
  m8: number;
  m9: number;
  m11: number;
  m12: number;
  m13: number;
  m15: number;
  polygonX: number[]; // NDC X coordinates of lasso
  polygonY: number[]; // NDC Y coordinates of lasso
  minX: number;
  maxX: number; // AABB Min/Max X for early exit
  minY: number;
  maxY: number; // AABB Min/Max Y for early exit
  workerIndex: number; // ID for performance tracking
}

/**
 * Summary reported back to the main thread upon chunk completion.
 */
export interface WorkerResult {
  done: true;
  workerIndex: number;
  tested: number; // Points that passed the AABB check
  selected: number; // Points that were inside the polygon
  elapsed: number; // Time taken in milliseconds
}

/**
 * Main message listener. Processes a sub-section of the point cloud by projecting
 * 3D positions to 2D NDC space and performing point-in-polygon tests.
 */
self.onmessage = function (e: MessageEvent<LassoTask>) {
  const t0 = performance.now();

  // Unpack task data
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

  // Initialize TypedArray views over SharedArrayBuffers
  const posArray = new Float32Array(posBuffer);
  const prevMask = prevMaskBuffer ? new Uint8Array(prevMaskBuffer) : null;
  const newMask = new Uint8Array(newMaskBuffer);
  const colors = new Float32Array(colorBuffer);
  const polyLen = polygonX.length;

  let tested = 0;
  let selected = 0;

  // Iterate through the assigned chunk of points
  for (let i = start; i < end; i++) {
    // If a previous mask exists and this point was already unselected, skip it (refinement pass)
    if (prevMask !== null && prevMask[i] === 0) continue;

    const i3 = i * 3;
    const px = posArray[i3];
    const py = posArray[i3 + 1];
    const pz = posArray[i3 + 2];

    // Manually apply the World-View-Projection matrix to get NDC coordinates
    const w = m3 * px + m7 * py + m11 * pz + m15;
    const sx = (m0 * px + m4 * py + m8 * pz + m12) / w;
    const sy = (m1 * px + m5 * py + m9 * pz + m13) / w;

    // Perform an early exit check against the lasso's Axis-Aligned Bounding Box (AABB)
    if (sx < minX || sx > maxX || sy < minY || sy > maxY) continue;

    // Increment tested count for points that fell within the bounding box
    tested++;

    // Perform the high-precision Point-in-Polygon check
    const inside = pointInPolygon(sx, sy, polygonX, polygonY, polyLen);
    if (inside) {
      newMask[i] = 1;
      selected++;
    }

    // Update color buffer (grayscale feedback: white for selected, black for unselected)
    const v = inside ? 1 : 0;
    colors[i3] = v;
    colors[i3 + 1] = v;
    colors[i3 + 2] = v;
  }

  // Report results and timing back to the pool manager
  self.postMessage({
    done: true,
    workerIndex,
    tested,
    selected,
    elapsed: performance.now() - t0,
  } satisfies WorkerResult);
};

//Geometry Helpers

/**
 * Standard Jordan Curve Theorem implementation using ray casting to determine if
 * a point is inside a 2D polygon.
 * @param px Point X coordinate
 * @param py Point Y coordinate
 * @param polyX Array of polygon vertex X coordinates
 * @param polyY Array of polygon vertex Y coordinates
 * @param n Total number of vertices
 * @returns boolean
 */
function pointInPolygon(
  px: number,
  py: number,
  polyX: number[],
  polyY: number[],
  n: number,
): boolean {
  let crossings = 0;
  // Initialize y-direction relative to the closing segment of the polygon
  let prevDir = polyY[n - 1] > polyY[0];

  for (let s = 0; s < n; s++) {
    const nextS = (s + 1) % n;
    const thisDir = polyY[s] > polyY[nextS];

    // If a horizontal ray from the point crosses the current segment, increment crossings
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
    ) {
      crossings++;
    }
    prevDir = thisDir;
  }

  // Point is inside if the number of crossings is odd
  return (crossings & 1) === 1;
}

/**
 * Determines if a horizontal ray starting at (px, py) intersects a specific line segment.
 * @param px Ray origin X
 * @param py Ray origin Y
 * @param sx Segment start X
 * @param sy Segment start Y
 * @param ex Segment end X
 * @param ey Segment end Y
 * @param prevDir previous y direction of polygon path
 * @param thisDir current y direction of polygon path
 * @returns boolean
 */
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
  // If segment is perfectly horizontal, or point is vertically outside the segment range, return false
  if (sy === ey) return false;
  if (py > sy && py > ey) return false;
  if (py < sy && py < ey) return false;

  // If point is to the right of both segment endpoints, return false
  if (px > sx && px > ex) return false;

  // If point is to the left of both segment endpoints and:
  // 1. point does not intersect exactly at the segment start vertex and
  // 2. segment start vertex is not a reflex vertex then
  // return true else false
  if (px < sx && px < ex) {
    if (py === sy && prevDir !== thisDir) return false;
    return true;
  }

  // If point is within the X-bounds of the segment, calculate intersection via cross product
  const dx = ex - sx;
  const dy = ey - sy;
  const dot = dy * (px - sx) + -dx * (py - sy);

  // Return true if the sign of the cross product indicates the point is to the left of the edge
  return Math.sign(dot) !== Math.sign(dy);
}
