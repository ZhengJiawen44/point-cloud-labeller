// lasso.worker.ts
import { pointRayCrossesShape } from "./pointRayCrossesShape";
import * as THREE from "three";

self.onmessage = (e: MessageEvent) => {
  const {
    chunkIndex,
    posArray, // Float32Array slice
    visibleMask, // Uint8Array slice (optional)
    matrixElements,
    minX,
    maxX,
    minY,
    maxY,
    segmentsData, // Simplified line segments
    offset, // Global offset for this chunk
  } = e.data;

  const count = posArray.length / 3;
  const newVisibleMask = new Uint8Array(count);
  const colors = new Float32Array(count * 3);

  // Reconstruct Matrix elements
  const [m0, m4, m8, m12, m1, m5, m9, m13, m3, m7, m11, m15] = matrixElements;

  // Reconstruct segments as THREE-like objects for the helper function
  const segments = segmentsData.map((s: any) => ({
    start: new THREE.Vector3(s.start.x, s.start.y, 0),
    end: new THREE.Vector3(s.end.x, s.end.y, 0),
  })) as unknown as THREE.Line3[];

  const screenPoint = new THREE.Vector2();

  for (let i = 0; i < count; i++) {
    // If we have an existing mask and this point is already hidden, skip
    if (visibleMask && !visibleMask[i]) continue;

    const i3 = i * 3;
    const px = posArray[i3];
    const py = posArray[i3 + 1];
    const pz = posArray[i3 + 2];

    const w = m3 * px + m7 * py + m11 * pz + m15;
    const sx = (m0 * px + m4 * py + m8 * pz + m12) / w;
    const sy = (m1 * px + m5 * py + m9 * pz + m13) / w;

    if (sx < minX || sx > maxX || sy < minY || sy > maxY) {
      // Outside bounding box: set color to black
      colors[i3] = 0;
      colors[i3 + 1] = 0;
      colors[i3 + 2] = 0;
      continue;
    }

    screenPoint.set(sx, sy);
    const inside = pointRayCrossesShape(screenPoint, segments);

    if (inside) {
      newVisibleMask[i] = 1;
      colors[i3] = 1;
      colors[i3 + 1] = 1;
      colors[i3 + 2] = 1;
    } else {
      colors[i3] = 0;
      colors[i3 + 1] = 0;
      colors[i3 + 2] = 0;
    }
  }

  // Transfer the buffers back to the main thread
  self.postMessage(
    {
      chunkIndex,
      newVisibleMask,
      colors,
    },
    [newVisibleMask.buffer, colors.buffer] as any,
  );
};
