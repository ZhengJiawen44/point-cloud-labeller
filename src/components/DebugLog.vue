<script setup lang="ts">
import { ref, watch, nextTick } from "vue";
import { useDebugLog } from "../composables/useDebugLog";

const { entries } = useDebugLog();
const collapsed = ref(false);
const scrollEl = ref<HTMLElement | null>(null);
const expandedIds = ref<Set<number>>(new Set());

function toggleEntry(id: number) {
  if (expandedIds.value.has(id)) {
    expandedIds.value.delete(id);
  } else {
    expandedIds.value.add(id);
  }
  // Trigger reactivity — Set mutations aren't tracked natively
  expandedIds.value = new Set(expandedIds.value);
}

// Auto-scroll to bottom whenever a new entry arrives
watch(
  entries,
  async () => {
    if (collapsed.value) return;
    await nextTick();
    if (scrollEl.value) {
      scrollEl.value.scrollTop = scrollEl.value.scrollHeight;
    }
  },
  { deep: true },
);
</script>

<template>
  <div class="debug-root" :class="collapsed">
    <!-- ── Header bar ──────────────────────────────────────────────────── -->
    <div class="debug-header" @click="collapsed = !collapsed">
      <img
        src="/bug.svg"
        alt="Files"
        style="filter: invert(1)"
        width="15"
        height="15"
      />
      <span class="debug-title"> DEBUG LOG </span>
      <span class="debug-meta"> {{ entries.length }}</span>
    </div>

    <!-- ── Log body ────────────────────────────────────────────────────── -->
    <div v-show="!collapsed" class="debug-body" ref="scrollEl">
      <div v-if="entries.length === 0" class="empty">Waiting for events…</div>

      <div
        v-for="entry in entries"
        :key="entry.id"
        class="log-row"
        :class="[
          { 'has-meta': !!entry.meta, expanded: expandedIds.has(entry.id) },
        ]"
        @click="entry.meta && toggleEntry(entry.id)"
      >
        <!-- Main line -->
        <div class="log-line">
          <span class="log-ts">{{ entry.wallTime }}</span>
          <span class="log-level">{{ entry.level }}</span>
          <span class="log-msg">{{ entry.message }}</span>
          <span v-if="entry.meta" class="expand-caret">
            {{ expandedIds.has(entry.id) ? "▾" : "▸" }}
          </span>
        </div>

        <!-- Inline meta preview -->
        <div
          v-if="entry.meta && !expandedIds.has(entry.id)"
          class="log-meta-preview"
        >
          <span
            v-for="([k, v], i) in Object.entries(entry.meta).slice(0, 3)"
            :key="k"
            class="meta-chip"
          >
            <span class="meta-k">{{ k }}</span
            ><span class="meta-sep">:</span><span class="meta-v">{{ v }}</span
            ><span
              v-if="i < Math.min(Object.keys(entry.meta).length, 3) - 1"
              class="meta-comma"
              >,</span
            >
          </span>
          <span v-if="Object.keys(entry.meta).length > 3" class="meta-more">
            +{{ Object.keys(entry.meta).length - 3 }} more
          </span>
        </div>

        <!-- Expanded meta table -->
        <table
          v-if="entry.meta && expandedIds.has(entry.id)"
          class="meta-table"
        >
          <tr v-for="[k, v] in Object.entries(entry.meta)" :key="k">
            <td class="meta-key">{{ k }}</td>
            <td class="meta-val">{{ v }}</td>
          </tr>
        </table>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* ── Layout ─────────────────────────────────────────────────────────────── */
.debug-root {
  border-radius: 0px 10px 0px 0px;
  position: fixed;
  bottom: 0;
  left: 0;
  width: 420px;
  max-height: 340px;
  display: flex;
  flex-direction: column;
  font-family:
    "JetBrains Mono", "Fira Code", "Cascadia Code", ui-monospace, monospace;
  font-size: 11px;
  z-index: 9999;
  border: 2px solid #595959;
  overflow: hidden;
  background: rgb(0, 0, 0);
  backdrop-filter: blur(6px);
  box-shadow:
    0 -4px 32px rgba(0, 0, 0, 0.7),
    inset 0 0 60px rgba(26, 255, 110, 0.02);
  transition: max-height 0.2s ease;
}
.debug-root.collapsed {
  max-height: 32px;
}

/* ── Header ─────────────────────────────────────────────────────────────── */
.debug-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px;
  cursor: pointer;
  background: #2c2c2c;
  flex-shrink: 0;
  user-select: none;
}
.debug-title {
  color: #ffffff;
  font-weight: 700;
  letter-spacing: 0.12em;
  font-size: 11px;
}
.debug-meta {
  background-color: #141414;
  color: #b7b7b7;
  font-size: 10px;
  width: 10px;
  height: 10px;
  padding: 4px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  white-space: nowrap;
  overflow: hidden;
}
.btn-clear {
  border: none;
  background: transparent;
  color: #878787;
  font-family: inherit;
  font-size: 9px;
  letter-spacing: 0.08em;
  padding: 1px 6px;
  cursor: pointer;
}
.btn-clear:hover {
  color: #ffffff;
}

/* Blinking cursor in title */
.blink {
  animation: blink 1.1s step-end infinite;
  color: #1aff6e;
}
@keyframes blink {
  50% {
    opacity: 0;
  }
}

/* ── Body ───────────────────────────────────────────────────────────────── */
.debug-body {
  overflow-y: auto;
  flex: 1;
  padding: 4px 0;
  scrollbar-width: thin;
  scrollbar-color: #595959 transparent;
}
.debug-body::-webkit-scrollbar {
  width: 4px;
}
.debug-body::-webkit-scrollbar-thumb {
  background: #595959;
  border-radius: 2px;
}

.empty {
  color: #2a4035;
  padding: 12px 10px;
  font-style: italic;
}

/* ── Log row ─────────────────────────────────────────────────────────────── */
.log-row {
  padding: 2px 10px;
  line-height: 1.6;
  border-bottom: 1px solid rgba(255, 255, 255, 0.03);
  transition: background 0.1s;
}
.log-row.has-meta {
  cursor: pointer;
}
.log-row.has-meta:hover {
  background: rgba(255, 255, 255, 0.03);
}

.log-line {
  display: flex;
  align-items: baseline;
  gap: 7px;
}
.log-ts {
  color: #959595;
  font-size: 10px;
  flex-shrink: 0;
  min-width: 84px;
}
.log-level {
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.1em;
  min-width: 42px;
  text-align: center;
  border-radius: 2px;
  padding: 0 3px;
  flex-shrink: 0;
}
.log-msg {
  color: #b0cbb8;
  flex: 1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.expand-caret {
  color: #afafaf;
  font-size: 15px;
  flex-shrink: 0;
}

/* ── Meta preview chips ─────────────────────────────────────────────────── */
.log-meta-preview {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 6px;
  padding: 1px 0 2px 100px;
  font-size: 10px;
}
.meta-chip {
  display: inline-flex;
  gap: 1px;
}
.meta-k {
  color: #3a6649;
}
.meta-sep {
  color: #2d4535;
}
.meta-v {
  color: #5bbd80;
}
.meta-comma {
  color: #2d4535;
}
.meta-more {
  color: #2d5040;
  font-style: italic;
}

/* ── Expanded meta table ─────────────────────────────────────────────────── */
.meta-table {
  margin: 2px 0 4px 100px;
  border-collapse: collapse;
  font-size: 10px;
}
.meta-table tr:hover td {
  background: rgba(26, 255, 110, 0.04);
}
.meta-key {
  color: #3a6649;
  padding: 0 10px 0 0;
  vertical-align: top;
  white-space: nowrap;
}
.meta-val {
  color: #5bbd80;
  word-break: break-all;
}
</style>
