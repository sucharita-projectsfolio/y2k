import type { CameraSettings } from '../editor/types';
import { processPixelBufferWithGeometry } from '../engine/renderPipeline';

export interface WorkerRenderRequest {
  id: number;
  width: number;
  height: number;
  buffer: ArrayBuffer;
  settings: CameraSettings;
  intensity: number;
  seed: number;
}

export interface WorkerRenderResponse {
  id: number;
  width: number;
  height: number;
  buffer: ArrayBuffer;
}

interface WorkerGlobal {
  onmessage: ((event: MessageEvent<WorkerRenderRequest>) => void) | null;
  postMessage: (message: WorkerRenderResponse, transfer: Transferable[]) => void;
}

const ctx = self as unknown as WorkerGlobal;

ctx.onmessage = (event: MessageEvent<WorkerRenderRequest>) => {
  const { id, width, height, buffer, settings, intensity, seed } = event.data;
  try {
    const src = new Uint8ClampedArray(buffer);
    const res = processPixelBufferWithGeometry(src, width, height, settings, { intensity, seed });
    const transferable = res.data.buffer.slice(res.data.byteOffset, res.data.byteOffset + res.data.byteLength);
    ctx.postMessage(
      { id, width: res.width, height: res.height, buffer: transferable } as WorkerRenderResponse,
      [transferable]
    );
  } catch {
    ctx.postMessage({ id, width, height, buffer } as WorkerRenderResponse, [buffer]);
  }
};
