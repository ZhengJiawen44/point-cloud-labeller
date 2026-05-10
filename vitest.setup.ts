import { vi } from "vitest";

class MockWorker extends EventTarget {
  constructor(
    public url: string,
    public options?: any,
  ) {
    super();
  }
  postMessage = vi.fn();
  terminate = vi.fn();
  addEventListener = vi.fn();
  removeEventListener = vi.fn();
}

vi.stubGlobal("Worker", MockWorker);

if (typeof SharedArrayBuffer === "undefined") {
  vi.stubGlobal(
    "SharedArrayBuffer",
    class {
      byteLength: number;
      constructor(len: number) {
        this.byteLength = len;
      }
    },
  );
}
