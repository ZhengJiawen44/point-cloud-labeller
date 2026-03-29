<script setup lang="ts">
const props = defineProps({
  lassoToolSelected: Boolean,
  selectionComplete: Boolean,
});
const emit = defineEmits(["lassoToolSelectedResponse", "cancel"]);

function handleLassoClick() {
  emit("lassoToolSelectedResponse", !props.lassoToolSelected);
}
</script>

<template>
  <button
    @click="handleLassoClick"
    :class="lassoToolSelected == true && 'active'"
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
  <button v-if="selectionComplete" class="confirm-btn">
    <img
      src="/check.svg"
      alt="confirm"
      style="filter: invert(1)"
      width="15"
      height="15"
    />
  </button>
  <button v-if="selectionComplete" class="cancel-btn" @click="emit('cancel')">
    <img
      src="/x.svg"
      alt="cancel"
      style="filter: invert(1)"
      width="15"
      height="15"
    />
  </button>
</template>
