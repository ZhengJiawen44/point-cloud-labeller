<script setup lang="ts">
// src/views/Home.vue
import { ref } from "vue";
import Toolbar from "../components/Toolbar.vue";
import { useLasso } from "../composables/useLasso";
import LassoTool from "../components/LassoTool.vue";
import PcdViewer from "../components/PcdViewer.vue";
import { LassoSelection } from "../lib/lassoSelection";
import Stats from "../components/Stats.vue";
import FileSelector from "../components/FileSelector.vue";
import DebugLog from "../components/DebugLog.vue";
import { useDebugLog } from "../composables/useDebugLog";

const canvasRef = ref<HTMLCanvasElement | null>(null);
const pcdViewer = ref<InstanceType<typeof PcdViewer> | null>(null);
const selectedFile = ref("/0000.pcd");

// Grab the logger and hand it straight into LassoSelection
const { log } = useDebugLog();
const lassoSelection = new LassoSelection(log);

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
    <nav>
      <RouterLink to="/docs">
        <div class="toolbar-item">
          <img
            src="/book-open.svg"
            alt="Files"
            style="filter: invert(1)"
            width="15"
            height="15"
          />Docs
        </div>
      </RouterLink>
    </nav>
    <FileSelector v-model:selectedFile="selectedFile" />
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

  <PcdViewer ref="pcdViewer" :file="selectedFile" />
  <Stats :unclassifiedCount="unclassifiedCount" />

  <!-- Fixed to bottom-left, z-index 9999, collapsible -->
  <DebugLog />
</template>
