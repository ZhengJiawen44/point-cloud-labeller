// src/composables/useDebugLog.ts
import { ref } from "vue";

export type LogLevel = "INFO" | "PERF" | "WARN" | "ERROR" | "WORKER";

export interface LogEntry {
  id: number;
  level: LogLevel;
  message: string;
  /** Optional structured key/value pairs rendered as a sub-row */
  meta?: Record<string, string | number>;
  ts: number; // performance.now() at creation
  wallTime: string; // HH:MM:SS.mmm
}

let _id = 0;

function wallTimestamp(): string {
  const d = new Date();
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  const ss = String(d.getSeconds()).padStart(2, "0");
  const ms = String(d.getMilliseconds()).padStart(3, "0");
  return `${hh}:${mm}:${ss}.${ms}`;
}

// Module-level reactive store — one instance shared across all imports.
const entries = ref<LogEntry[]>([]);
const MAX_ENTRIES = 200;

export function useDebugLog() {
  function log(
    level: LogLevel,
    message: string,
    meta?: Record<string, string | number>,
  ): void {
    const entry: LogEntry = {
      id: _id++,
      level,
      message,
      meta,
      ts: performance.now(),
      wallTime: wallTimestamp(),
    };
    entries.value.push(entry);
    // Keep the buffer bounded so the DOM never gets huge
    if (entries.value.length > MAX_ENTRIES) {
      entries.value.splice(0, entries.value.length - MAX_ENTRIES);
    }
  }

  function clear(): void {
    entries.value = [];
  }

  return { entries, log, clear };
}
