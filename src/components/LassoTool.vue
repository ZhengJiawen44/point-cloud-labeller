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
    class="confirm-btn"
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
    class="cancel-btn"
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
