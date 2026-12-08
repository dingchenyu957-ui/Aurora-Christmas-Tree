import { createOrnamentLayout } from "./ornamentLayout";

self.onmessage = (event: MessageEvent<{ count: number; size: number; version: number }>) => {
  const { count, size, version } = event.data;
  self.postMessage({ version, size, positions: createOrnamentLayout(count, size) });
};
