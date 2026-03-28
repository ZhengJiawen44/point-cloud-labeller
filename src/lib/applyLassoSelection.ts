import * as THREE from "three";
import { projectToScreen } from "./projectToScreen";
import { isInsideLasso } from "./isInsideLasso";

export function applyLassoSelection(
  points: THREE.Points,
  camera: THREE.Camera,
  polygon: { x: number; y: number }[],
) {
  const positions = points.geometry.attributes.position;
  const count = positions.count;

  // create a colors array if it doesn't exist
  const colors = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    const vec = new THREE.Vector3(
      positions.getX(i),
      positions.getY(i),
      positions.getZ(i),
    );
    const screen = projectToScreen(vec, camera);
    const inside = isInsideLasso(screen, polygon);

    // white if inside, invisible (black with very low intensity) if outside
    colors[i * 3] = inside ? 1 : 0;
    colors[i * 3 + 1] = inside ? 1 : 0;
    colors[i * 3 + 2] = inside ? 1 : 0;
  }

  points.geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  (points.material as THREE.PointsMaterial).vertexColors = true;
}
