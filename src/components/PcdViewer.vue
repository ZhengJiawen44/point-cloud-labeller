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
let loader: PCDLoader;
let latestPath = "";
let onResize: () => void;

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

  const controls = new OrbitControls(camera, container.value);

  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.position.z = 5;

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
    <p>Loading point cloud...</p>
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
