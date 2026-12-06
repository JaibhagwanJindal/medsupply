import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(() => {
  cleanup();
});

// Provide non-zero layout box in jsdom for Recharts ResponsiveContainer
if (typeof HTMLElement !== "undefined") {
  HTMLElement.prototype.getBoundingClientRect = function () {
    return {
      width: 640,
      height: 240,
      top: 0,
      left: 0,
      bottom: 240,
      right: 640,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    } as DOMRect;
  };
}

class MockResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

if (typeof window !== "undefined" && !window.ResizeObserver) {
  window.ResizeObserver = MockResizeObserver;
}
