<script setup lang="ts">
import { ref } from "vue";

const props = defineProps<{ selectedFile: string }>();
const emit = defineEmits(["update:selectedFile"]);

const open = ref(false);
const files = [
  "/0000.pcd",
  "/0001.pcd",
  "/0002.pcd",
  "/0003.pcd",
  "/kitti_2000w.pcd",
];

function select(f: string) {
  emit("update:selectedFile", f);
  open.value = false;
}
</script>

<template>
  <div class="wrapper">
    <button
      @click="open = !open"
      :class="open && 'active'"
      class="toolbar-item"
    >
      <img
        src="/file-plus.svg"
        alt="Files"
        style="filter: invert(1)"
        width="15"
        height="15"
      />
      Files
    </button>
    <div v-if="open" class="dropdown">
      <button
        v-for="f in files"
        :key="f"
        :class="f === props.selectedFile && 'active'"
        class="toolbar-item dropdown-item"
        @click="select(f)"
      >
        {{ f.replace("/", "") }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.wrapper {
  position: relative;
}
.active {
  background-color: #545454;
}
.dropdown-item {
  justify-content: start;
}
.dropdown {
  width: fit-content;
  position: absolute;
  top: 100%;
  left: 0;
  background-color: #2c2c2c;
  border: solid #595959 1px;
  border-radius: 5px;
  padding: 5px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  z-index: 100;
}
</style>
