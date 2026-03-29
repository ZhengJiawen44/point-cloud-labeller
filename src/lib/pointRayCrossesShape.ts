import * as THREE from "three";
import { pointRayCrossesLine } from "./pointRayCrossesLine";

/**
 * given a shape and a 2D point, return true if point is inside the shape
 * @param point Threejs Vector2 object
 * @param segments Array of Threejs Line3 object
 * @returns boolean
 */
export function pointRayCrossesShape(
  point: THREE.Vector2,
  segments: THREE.Line3[],
): boolean {
  let crossings = 0;
  const firstSeg = segments[segments.length - 1];
  let prevDir = firstSeg.start.y > firstSeg.end.y;

  for (let s = 0; s < segments.length; s++) {
    const line = segments[s];
    const thisDir = line.start.y > line.end.y;
    if (pointRayCrossesLine(point, line, prevDir, thisDir)) crossings++;
    prevDir = thisDir;
  }
  return crossings % 2 === 1;
}
