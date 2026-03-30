<script setup lang="ts">
const props = defineProps<{
  lassoToolSelected: boolean;
  selectionComplete: boolean;
  onSelectionConfirm: () => void;
}>();

const emit = defineEmits(["update:lassoToolSelected", "cancel"]);
</script>

<template>
  <button
    class="toolbar-item"
    @click="emit('update:lassoToolSelected', !props.lassoToolSelected)"
    :class="props.lassoToolSelected && 'active'"
  >
    <img
      src="/lasso.svg"
      alt="Lasso Tool"
      style="filter: invert(1)"
      width="15"
      height="15"
    />
    Lasso
  </button>
  <button
    v-if="props.selectionComplete"
    class="confirm-btn toolbar-item"
    @click="onSelectionConfirm"
  >
    <img
      src="/check.svg"
      alt="confirm"
      style="filter: invert(1)"
      width="15"
      height="15"
    />
  </button>
  <button
    v-if="props.selectionComplete"
    class="cancel-btn toolbar-item"
    @click="emit('cancel')"
  >
    <img
      src="/x.svg"
      alt="cancel"
      style="filter: invert(1)"
      width="15"
      height="15"
    />
  </button>
</template>
