import { onMounted, onUnmounted, ref, type Ref } from "vue";
import { applyLassoSelection } from "../lib/applyLassoSelection";
import type PcdViewer from "../components/PcdViewer.vue";

import * as THREE from "three";
export function useLasso(
  canvasRef: Ref<HTMLCanvasElement | null>,
  pcdViewer: Ref<InstanceType<typeof PcdViewer> | null>,
) {
  const isMouseDown = ref(false);
  const lassoToolSelected = ref(false);
  const selectionComplete = ref(false);
  const points = ref<{ x: number; y: number }[]>([]);

  function handlelassoToolSelected(val: boolean) {
    lassoToolSelected.value = val;
  }
  function redraw() {
    const ctx = canvasRef.value?.getContext("2d");
    if (!ctx || !canvasRef.value || points.value.length < 2) return;
    ctx.clearRect(0, 0, canvasRef.value.width, canvasRef.value.height);
    ctx.beginPath();
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = "green";
    ctx.moveTo(points.value[0].x, points.value[0].y);
    for (let i = 1; i < points.value.length; i++) {
      ctx.lineTo(points.value[i].x, points.value[i].y);
    }
    ctx.closePath();
    ctx.stroke();
  }
  function onBrowserWindowResize() {
    if (!canvasRef.value) return;
    canvasRef.value.width = window.innerWidth;
    canvasRef.value.height = window.innerHeight;
    redraw();
  }

  function onDragStart(e: MouseEvent) {
    if (!lassoToolSelected.value) return;
    isMouseDown.value = true;
    selectionComplete.value = false;
    points.value = [{ x: e.clientX, y: e.clientY }];
  }

  function onDrag(e: MouseEvent) {
    if (!isMouseDown.value || !lassoToolSelected.value || !canvasRef.value)
      return;
    const ctx = canvasRef.value.getContext("2d");
    if (!ctx) return;

    points.value.push({ x: e.clientX, y: e.clientY });
    redraw();
    ctx.stroke();
  }

  function onDragEnd() {
    if (!lassoToolSelected.value) return;
    const ctx = canvasRef.value?.getContext("2d");
    if (!ctx || !canvasRef.value) return;
    console.log("pcdViewer:", pcdViewer.value);
    console.log("pointsRef:", pcdViewer.value?.pointsRef);
    console.log("cameraRef:", pcdViewer.value?.cameraRef);

    const points3D = pcdViewer.value?.pointsRef;
    const camera = pcdViewer.value?.cameraRef;

    if (points3D && camera) {
      applyLassoSelection(points3D, camera, points.value);
    }

    // ctx.clearRect(0, 0, canvasRef.value.width, canvasRef.value.height);
    isMouseDown.value = false;
    selectionComplete.value = true;
  }

  function handleCancel() {
    const ctx = canvasRef.value?.getContext("2d");
    if (!ctx || !canvasRef.value) return;
    ctx.clearRect(0, 0, canvasRef.value.width, canvasRef.value.height);
    selectionComplete.value = false;
    lassoToolSelected.value = false;
    points.value = [];
  }

  onMounted(() => {
    const canvas = canvasRef.value;
    if (!canvas) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    window.addEventListener("resize", onBrowserWindowResize);
    document.addEventListener("mousemove", onDrag);
    document.addEventListener("mousedown", onDragStart);
    document.addEventListener("mouseup", onDragEnd);
  });

  onUnmounted(() => {
    window.removeEventListener("resize", onBrowserWindowResize);
    document.removeEventListener("mousemove", onDrag);
    document.removeEventListener("mousedown", onDragStart);
    document.removeEventListener("mouseup", onDragEnd);
  });

  return {
    lassoToolSelected,
    selectionComplete,
    points,
    handlelassoToolSelected,
    handleCancel,
  };
}
