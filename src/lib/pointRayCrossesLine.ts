import * as THREE from "three";
/**
 * A partial implementation of ray casting algorithm to determine if a 2D point crosses a 2D line (z values ignored, essentially a 2D line)
 * @param point threejs Vector2 object
 * @param line threejs Line3 object
 * @param prevDir previous y direction of line (true for +gradient, false for -gradient)
 * @param thisDir current y direction of line
 * @returns boolean
 */
export function pointRayCrossesLine(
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

  //if line is level, or point is higher or lower than line, return false
  if (sy === ey) return false;
  if (py > sy && py > ey) return false;
  if (py < sy && py < ey) return false;

  //if point is on the right side of line, return false
  const sx = start.x,
    ex = end.x;
  if (px > sx && px > ex) return false;

  //if point is left side of line and:
  //1. point does not intersect exactly at the line start vertex and
  //2. line start vertex is not a reflex vertex then
  //return true else false
  if (px < sx && px < ex) {
    if (py === sy && prevDir !== thisDir) return false;
    return true;
  }

  //if point somewhere in the middle of the line, use dot product to find the side it is on
  const dx = ex - sx,
    dy = ey - sy;
  const dot = dy * (px - sx) + -dx * (py - sy);
  return Math.sign(dot) !== Math.sign(dy);
}
