<script setup lang="ts">
import { ref } from "vue";
import Toolbar from "./components/Toolbar.vue";
import { useLasso } from "./composables/useLasso";
import LassoTool from "./components/LassoTool.vue";
import PcdViewer from "./components/PcdViewer.vue";

const canvasRef = ref<HTMLCanvasElement | null>(null);
const pcdViewer = ref<InstanceType<typeof PcdViewer> | null>(null);

const {
  lassoToolSelected,
  selectionComplete,
  handlelassoToolSelected,
  handleCancel,
} = useLasso(canvasRef, pcdViewer);
</script>

<template>
  <Toolbar>
    <LassoTool
      :lassoToolSelected="lassoToolSelected"
      :selectionComplete="selectionComplete"
      @lassoToolSelectedResponse="handlelassoToolSelected"
      @cancel="handleCancel"
      v-model:lassoToolSelected="lassoToolSelected"
    />
  </Toolbar>
  <canvas
    ref="canvasRef"
    class="lasso-canvas"
    :class="lassoToolSelected == false && 'lasso-canvas-inactive'"
  />
  <PcdViewer ref="pcdViewer" />
</template>
