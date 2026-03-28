import * as THREE from "three";
export function projectToScreen(
  point: THREE.Vector3,
  camera: THREE.Camera,
): { x: number; y: number } {
  const projected = point.clone().project(camera);
  return {
    x: (projected.x * 0.5 + 0.5) * window.innerWidth,
    y: (-projected.y * 0.5 + 0.5) * window.innerHeight,
  };
}
