import * as THREE from "three";
import { pointRayCrossesShape } from "./pointRayCrossesShape";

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

  const ndcPolygon = polygon.map((p) => ({
    x: (p.x / window.innerWidth) * 2 - 1,
    y: -((p.y / window.innerHeight) * 2 - 1),
  }));

  const segments: THREE.Line3[] = ndcPolygon.map((p, i) => {
    const next = ndcPolygon[(i + 1) % ndcPolygon.length];
    const line = new THREE.Line3();
    line.start.set(p.x, p.y, 0);
    line.end.set(next.x, next.y, 0);
    return line;
  });

  const toScreenSpaceMatrix = new THREE.Matrix4()
    .copy(points.matrixWorld)
    .premultiply((camera as THREE.PerspectiveCamera).matrixWorldInverse)
    .premultiply((camera as THREE.PerspectiveCamera).projectionMatrix);

  // extract matrix elements once — avoids repeated property lookups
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
  const posArray = positions.array as Float32Array; // raw array access, no method call overhead
  const count = positions.count;
  const colors = new Float32Array(count * 3);
  const screenPoint = new THREE.Vector2();
  const newVisibleMask = new Uint8Array(count);

  for (let i = 0; i < count; i++) {
    if (visibleMask !== null && !visibleMask[i]) continue;

    // raw array access instead of getX/getY/getZ
    const i3 = i * 3;
    const px = posArray[i3];
    const py = posArray[i3 + 1];
    const pz = posArray[i3 + 2];

    // manual x/y projection only — skip computing z entirely
    const w = m3 * px + m7 * py + m11 * pz + m15;
    const sx = (m0 * px + m4 * py + m8 * pz + m12) / w;
    const sy = (m1 * px + m5 * py + m9 * pz + m13) / w;

    if (sx < minX || sx > maxX || sy < minY || sy > maxY) continue;

    screenPoint.set(sx, sy);
    const inside = pointRayCrossesShape(screenPoint, segments);

    if (inside) newVisibleMask[i] = 1;
    colors[i3] = inside ? 1 : 0;
    colors[i3 + 1] = inside ? 1 : 0;
    colors[i3 + 2] = inside ? 1 : 0;
  }

  visibleMask = newVisibleMask;

  points.geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  points.geometry.attributes.color.needsUpdate = true;
  (points.material as THREE.PointsMaterial).vertexColors = true;
  (points.material as THREE.PointsMaterial).needsUpdate = true;
}
