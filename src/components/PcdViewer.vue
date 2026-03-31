<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from "vue";
import * as THREE from "three";
import { PCDLoader } from "three/examples/jsm/Addons.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

const props = defineProps<{ file: string }>();

const isLoading = ref(true);
const container = ref<HTMLCanvasElement | null>(null);
const pointsRef = ref<THREE.Points | null>(null);
const cameraRef = ref<THREE.Camera | null>(null);

let renderer: THREE.WebGLRenderer;
let scene: THREE.Scene;
let controls: OrbitControls;
let loader: PCDLoader;
let latestPath = "";
let onResize: () => void;

/**
 * Reframes the camera so the entire point cloud is visible, regardless of
 * where the user was looking before.  Uses the geometry bounding sphere so
 * the cloud always fills a comfortable portion of the viewport.
 */
function resetCamera(points: THREE.Points) {
  const camera = cameraRef.value as THREE.PerspectiveCamera | null;
  if (!camera) return;

  // Compute world-space bounding box → center + sphere radius
  points.geometry.computeBoundingBox();
  points.geometry.computeBoundingSphere();

  const box = points.geometry.boundingBox!;
  const center = new THREE.Vector3();
  box.getCenter(center);
  // Transform center into world space (handles any matrixWorld offset)
  center.applyMatrix4(points.matrixWorld);

  const sphere = points.geometry.boundingSphere!;
  const radius = sphere.radius;

  // Distance needed to fit the sphere in the FOV with a small padding factor
  const fovRad = THREE.MathUtils.degToRad(camera.fov);
  const distance = (radius / Math.sin(fovRad / 2)) * 1.2;

  // Place the camera directly in front of the center, reset up-vector
  camera.position.set(center.x, center.y, center.z + distance);
  camera.up.set(0, 1, 0);
  camera.near = distance * 0.001;
  camera.far = distance * 100;
  camera.updateProjectionMatrix();

  // Aim OrbitControls at the cloud center so pan/rotate feel natural
  controls.target.copy(center);
  controls.update();
}

async function loadPcd(path: string) {
  isLoading.value = true;
  latestPath = path;

  for (const child of [...scene.children]) {
    scene.remove(child);
    if (child instanceof THREE.Points) {
      child.geometry.dispose();
      (child.material as THREE.Material).dispose();
    }
  }
  pointsRef.value = null;

  try {
    const points = await loader.loadAsync(path);
    if (path !== latestPath) return;
    pointsRef.value = points;
    scene.add(points);
    resetCamera(points); // ← reframe every time a file loads
  } catch (e) {
    console.error("PCD load failed:", e);
  } finally {
    if (path === latestPath) isLoading.value = false;
  }
}

onMounted(async () => {
  if (!container.value) return;

  renderer = new THREE.WebGLRenderer({ canvas: container.value });
  loader = new PCDLoader();
  scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(
    75,
    window.innerWidth / window.innerHeight,
    0.1,
    1000,
  );
  cameraRef.value = camera;

  controls = new OrbitControls(camera, container.value);
  renderer.setSize(window.innerWidth, window.innerHeight);

  await loadPcd(props.file);
  watch(() => props.file, loadPcd);

  function render() {
    if (!container.value) return;
    controls.update();
    camera.aspect = container.value.clientWidth / container.value.clientHeight;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    requestAnimationFrame(render);
  }
  requestAnimationFrame(render);

  onResize = () => renderer.setSize(window.innerWidth, window.innerHeight);
  window.addEventListener("resize", onResize);
});

onUnmounted(() => {
  renderer.setAnimationLoop(null);
  renderer.dispose();
  window.removeEventListener("resize", onResize);
});

defineExpose({ pointsRef, cameraRef });
</script>

<template>
  <div v-if="isLoading" class="loading">
    <p>Loading point cloud…</p>
  </div>
  <canvas ref="container"></canvas>
</template>

<style scoped>
.loading {
  position: fixed;
  left: 50%;
  bottom: 50%;
  transform: translate(-50%, 50%);
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  background: black;
  z-index: 10;
}
</style>
