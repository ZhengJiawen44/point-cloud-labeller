<script setup lang="ts">
import { ref } from "vue";
import Toolbar from "./components/Toolbar.vue";
import { useLasso } from "./composables/useLasso";
import LassoTool from "./components/LassoTool.vue";
import PcdViewer from "./components/PcdViewer.vue";
import { LassoSelection } from "./lib/lassoSelection";

const canvasRef = ref<HTMLCanvasElement | null>(null);
const pcdViewer = ref<InstanceType<typeof PcdViewer> | null>(null);
const lassoSelection = new LassoSelection();

const {
  lassoToolSelected,
  selectionComplete,
  handleCancel,
  onSelectionConfirm,
  unclassifiedCount,
} = useLasso(canvasRef, pcdViewer, lassoSelection);
</script>

<template>
  <Toolbar>
    <LassoTool
      v-model:lassoToolSelected="lassoToolSelected"
      :selectionComplete="selectionComplete"
      :onSelectionConfirm="onSelectionConfirm"
      @cancel="handleCancel"
    />
  </Toolbar>
  <canvas
    ref="canvasRef"
    class="lasso-canvas"
    :class="!lassoToolSelected && 'lasso-canvas-inactive'"
  />
  <PcdViewer ref="pcdViewer" />

  <div class="stats">
    <p>Un-Classified: {{ unclassifiedCount }} pts</p>
  </div>
</template>
