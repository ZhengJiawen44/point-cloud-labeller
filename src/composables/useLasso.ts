import { computed, onMounted, onUnmounted, ref, type Ref } from "vue";
import type PcdViewer from "../components/PcdViewer.vue";
import type { LassoSelection } from "../lib/lassoSelection";

export function useLasso(
  canvasRef: Ref<HTMLCanvasElement | null>,
  pcdViewer: Ref<InstanceType<typeof PcdViewer> | null>,
  lassoSelection: LassoSelection,
) {
  const isMouseDown = ref(false);
  const lassoToolSelected = ref(false);
  const selectionComplete = ref(false);
  const points = ref<{ x: number; y: number }[]>([]);
  const classifiedCount = ref(0);

  const unclassifiedCount = computed(() => {
    const total =
      pcdViewer.value?.pointsRef?.geometry.attributes.position.count ?? 0;
    return total - classifiedCount.value;
  });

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

  /**
   * applyLasso is now async — we await it so the UI can reflect the "computing"
   * state (e.g. a spinner) before selectionComplete flips to true.
   */
  async function onDragEnd() {
    if (!lassoToolSelected.value || !isMouseDown.value) return;
    const ctx = canvasRef.value?.getContext("2d");
    if (!ctx || !canvasRef.value) return;

    const points3D = pcdViewer.value?.pointsRef;
    const camera = pcdViewer.value?.cameraRef;

    isMouseDown.value = false;
    lassoToolSelected.value = false;

    if (points3D && camera) {
      // applyLasso now returns a Promise — await so workers finish before we
      // show the confirm button.
      await lassoSelection.applyLasso(points3D, camera, points.value);
    }

    ctx.clearRect(0, 0, canvasRef.value.width, canvasRef.value.height);
    selectionComplete.value = true;
  }

  function onSelectionConfirm() {
    const points3D = pcdViewer.value?.pointsRef;
    if (!points3D) return;
    classifiedCount.value += lassoSelection.confirmSelection(points3D);
    selectionComplete.value = false;
  }

  function handleCancel() {
    const ctx = canvasRef.value?.getContext("2d");
    if (!ctx || !canvasRef.value) return;
    const points3D = pcdViewer.value?.pointsRef;
    if (points3D) lassoSelection.reset(points3D);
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
    // Terminate the worker pool when the component unmounts
    lassoSelection.dispose();
  });

  return {
    lassoToolSelected,
    selectionComplete,
    points,
    handlelassoToolSelected,
    handleCancel,
    onSelectionConfirm,
    unclassifiedCount,
  };
}
