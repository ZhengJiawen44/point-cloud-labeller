<script setup lang="ts">
const props = defineProps<{
  unclassifiedCount: number;
}>();
</script>
<template>
  <div class="stats">
    <p>Un-Classified: {{ unclassifiedCount }} pts</p>
  </div>
</template>
