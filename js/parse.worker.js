// 파일을 조각으로 읽으면서 파싱하고, 실제로 읽은 바이트 수로 진행률을 보냄
import { parseCells } from './parse.js?v=16';

const PROGRESS_EVERY_MS = 50;

self.onmessage = async ({ data: file }) => {
  const reader = file.stream().getReader();
  const decoder = new TextDecoder('utf-8');
  const records = [];
  let bytes = 0;
  let buffer = '';
  let lastPost = 0;

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    buffer = parseCells(buffer + decoder.decode(value, { stream: true }), records);
    const now = performance.now();
    if (now - lastPost >= PROGRESS_EVERY_MS) {
      lastPost = now;
      self.postMessage({ type: 'progress', bytes, total: file.size, count: records.length });
    }
  }
  parseCells(buffer + decoder.decode(), records);
  self.postMessage({ type: 'progress', bytes, total: file.size, count: records.length });
  self.postMessage({ type: 'done', records });
};
