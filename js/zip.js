// 테이크아웃 zip에서 시청 기록 HTML만 꺼냄. 외부 라이브러리 없이 DecompressionStream 사용.
const EOCD = 0x06054b50;
const CD = 0x02014b50;
const LOCAL = 0x04034b50;
const HISTORY = /(?:^|\/)(watch-history\.html|시청 기록\.html)$/i;

export const isZip = (file) =>
  /\.zip$/i.test(file.name) || file.type === 'application/zip' || file.type === 'application/x-zip-compressed';

const decodeName = (bytes) => new TextDecoder('utf-8', { fatal: false }).decode(bytes);

function findEocd(view) {
  const min = 22;
  const start = view.byteLength - min;
  const stop = Math.max(0, view.byteLength - min - 65535);
  for (let i = start; i >= stop; i--) {
    if (view.getUint32(i, true) !== EOCD) continue;
    const comment = view.getUint16(i + 20, true);
    if (i + min + comment === view.byteLength) return i;
  }
  return -1;
}

function readEntries(view, eocd) {
  const count = view.getUint16(eocd + 10, true);
  let off = view.getUint32(eocd + 16, true);
  if (count === 0xffff || off === 0xffffffff) throw new Error('zip64');
  const entries = [];
  for (let i = 0; i < count; i++) {
    if (view.getUint32(off, true) !== CD) throw new Error('zip');
    const flags = view.getUint16(off + 8, true);
    const method = view.getUint16(off + 10, true);
    const compressed = view.getUint32(off + 20, true);
    const uncompressed = view.getUint32(off + 24, true);
    const nameLen = view.getUint16(off + 28, true);
    const extraLen = view.getUint16(off + 30, true);
    const commentLen = view.getUint16(off + 32, true);
    const local = view.getUint32(off + 42, true);
    const name = decodeName(new Uint8Array(view.buffer, view.byteOffset + off + 46, nameLen));
    entries.push({ name, flags, method, compressed, uncompressed, local });
    off += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

function fileData(view, entry) {
  const off = entry.local;
  if (view.getUint32(off, true) !== LOCAL) throw new Error('zip');
  const nameLen = view.getUint16(off + 26, true);
  const extraLen = view.getUint16(off + 28, true);
  const start = off + 30 + nameLen + extraLen;
  const end = start + entry.compressed;
  if (end > view.byteLength) throw new Error('zip');
  return new Uint8Array(view.buffer, view.byteOffset + start, entry.compressed);
}

async function inflate(bytes) {
  if (typeof DecompressionStream !== 'function') throw new Error('deflate');
  const out = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();
  return new Uint8Array(out);
}

function pickHistory(entries) {
  const files = entries.filter((e) => !e.name.endsWith('/') && HISTORY.test(e.name.replace(/\\/g, '/')));
  return files.find((e) => /\/history\//i.test(e.name)) || files[0] || null;
}

export async function historyFromZip(file) {
  const buf = await file.arrayBuffer();
  const view = new DataView(buf);
  const eocd = findEocd(view);
  if (eocd < 0) throw new Error('zip');
  const entry = pickHistory(readEntries(view, eocd));
  if (!entry) throw new Error('no-history');
  if (entry.flags & 1) throw new Error('encrypted');
  let data = fileData(view, entry);
  if (entry.method === 8) data = await inflate(data);
  else if (entry.method !== 0) throw new Error('method');
  if (entry.uncompressed && data.byteLength !== entry.uncompressed) throw new Error('zip');
  const name = entry.name.replace(/\\/g, '/').split('/').pop();
  return new File([data], name, { type: 'text/html' });
}

export const zipError = (err) => {
  switch (err && err.message) {
    case 'no-history':
      return '이 zip에서 시청 기록을 찾지 못했어요. "시청 기록.html" 또는 "watch-history.html"이 들어 있는 파일을 넣어 주세요.';
    case 'deflate':
      return '이 브라우저는 zip을 풀 수 없어요. zip을 풀고 "시청 기록.html"을 넣어 주세요.';
    case 'encrypted':
      return '암호가 걸린 zip은 열 수 없어요. 압축을 푼 뒤 HTML 파일을 넣어 주세요.';
    case 'zip64':
    case 'method':
    case 'zip':
      return '이 zip을 읽지 못했어요. 압축을 푼 뒤 "시청 기록.html"을 넣어 주세요.';
    default:
      return '파일을 읽는 중 문제가 생겼어요. 다시 시도해 주세요.';
  }
};
