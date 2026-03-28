<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import * as THREE from "three";
import { PCDLoader } from "three/examples/jsm/Addons.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

const container = ref<HTMLCanvasElement | null>(null);
const pointsRef = ref<THREE.Points | null>(null);
const cameraRef = ref<THREE.Camera | null>(null);
let renderer: THREE.WebGLRenderer;
let onResize: () => void;

onMounted(async () => {
  if (!container.value) return;
  renderer = new THREE.WebGLRenderer({ canvas: container.value });
  const loader = new PCDLoader();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(
    75,
    window.innerWidth / window.innerHeight,
    0.1,
    1000,
  );
  cameraRef.value = camera;

  const controls = new OrbitControls(camera, container.value);
  let points: THREE.Points;

  try {
    points = await loader.loadAsync("/kitti_2000w.pcd");
    pointsRef.value = points;
    scene.add(points);
  } catch (e) {
    console.error("PCD load failed:", e);
  }

  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.position.z = 5;

  function render(time: number) {
    time *= 0.00001;
    const canvas = container.value;
    if (!canvas) return;
    controls.update();
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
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
  <canvas ref="container"></canvas>
</template>
