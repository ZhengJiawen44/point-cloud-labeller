import * as THREE from "three";

function pointRayCrossesLine(
  point: THREE.Vector2,
  line: THREE.Line3,
  prevDir: boolean,
  thisDir: boolean,
): boolean {
  const { start, end } = line;
  const px = point.x,
    py = point.y;
  const sy = start.y,
    ey = end.y;

  if (sy === ey) return false; //if line is flat
  if (py > sy && py > ey) return false; //if point sits higher than line
  if (py < sy && py < ey) return false; //if point sits lower  than line

  const sx = start.x,
    ex = end.x;
  if (px > sx && px > ex) return false; //if point is on the right side of line

  if (px < sx && px < ex) {
    //if point is on the left side of the line
    if (py === sy && prevDir !== thisDir) return false; // actually crosses into the line and not just touch its edge
    return true;
  }

  const dx = ex - sx,
    dy = ey - sy;
  const dot = dy * (px - sx) + -dx * (py - sy);
  return Math.sign(dot) !== Math.sign(dy);
}

function pointRayCrossesShape(
  point: THREE.Vector2,
  segments: THREE.Line3[],
): number {
  let crossings = 0;
  const firstSeg = segments[segments.length - 1];
  let prevDir = firstSeg.start.y > firstSeg.end.y;

  for (let s = 0; s < segments.length; s++) {
    const line = segments[s];
    const thisDir = line.start.y > line.end.y;
    if (pointRayCrossesLine(point, line, prevDir, thisDir)) crossings++;
    prevDir = thisDir;
  }

  return crossings;
}

// tracks currently visible points, null means all are visible (first selection)
let visibleMask: Uint8Array | null = null;

export function resetLassoSelection() {
  visibleMask = null;
}
export function applyLassoSelection(
  points: THREE.Points,
  camera: THREE.Camera,
  polygon: { x: number; y: number }[],
) {
  if (polygon.length < 3) return;

  //convert x and y values from pixel coordinates to NDC (-1 to 1)
  const ndcPolygon = polygon.map((p) => ({
    x: (p.x / window.innerWidth) * 2 - 1,
    y: -((p.y / window.innerHeight) * 2 - 1),
  }));

  //convert {x,y}[] to a list of 2D lines
  const segments: THREE.Line3[] = ndcPolygon.map((p, i) => {
    const next = ndcPolygon[(i + 1) % ndcPolygon.length];
    const line = new THREE.Line3();
    line.start.set(p.x, p.y, 0);
    line.end.set(next.x, next.y, 0);
    return line;
  });

  //derive matrix transformation to convert 3D points to 2D points
  const toScreenSpaceMatrix = new THREE.Matrix4()
    .copy(points.matrixWorld)
    .premultiply((camera as THREE.PerspectiveCamera).matrixWorldInverse)
    .premultiply((camera as THREE.PerspectiveCamera).projectionMatrix);

  //get bounding box to reduce candidate points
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
  let counter = 0;
  const positions = points.geometry.attributes.position;
  const count = positions.count;
  const colors = new Float32Array(count * 3);
  const screenPoint = new THREE.Vector2();
  const vec = new THREE.Vector3(); // move outside loop
  const newVisibleMask = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    if (visibleMask !== null && !visibleMask[i]) continue;

    vec.set(positions.getX(i), positions.getY(i), positions.getZ(i));
    vec.applyMatrix4(toScreenSpaceMatrix);
    // cheap check first
    if (vec.x < minX || vec.x > maxX || vec.y < minY || vec.y > maxY) continue;

    screenPoint.set(vec.x, vec.y);

    const crossings = pointRayCrossesShape(screenPoint, segments);
    counter++;
    const inside = crossings % 2 === 1;
    if (inside) newVisibleMask[i] = 1;

    colors[i * 3] = inside ? 1 : 0;
    colors[i * 3 + 1] = inside ? 1 : 0;
    colors[i * 3 + 2] = inside ? 1 : 0;
  }
  console.log("raycasted for ", counter, " points");
  visibleMask = newVisibleMask;

  points.geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  points.geometry.attributes.color.needsUpdate = true;
  (points.material as THREE.PointsMaterial).vertexColors = true;
  (points.material as THREE.PointsMaterial).needsUpdate = true;
}
