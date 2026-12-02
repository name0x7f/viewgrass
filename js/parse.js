// Google 테이크아웃 시청 기록 HTML 파서. 한국어("시청 기록.html")와 영어("watch-history.html") 지원.
const CELL = /<div class="content-cell mdl-cell mdl-cell--6-col mdl-typography--body-1">([\s\S]*?)<\/div>/g;
const LINK = /<a href="([^"]+)">([\s\S]*?)<\/a>/g;
// 한국어: 2026. 12. 2. 오전 12:45:58 KST / 영어: Dec 2, 2026, 12:45:58 AM KST
const DATE_KO = /(\d{4})\. (\d{1,2})\. (\d{1,2})\. (오전|오후) (\d{1,2}):(\d{2}):(\d{2})/;
const DATE_EN = /([A-Z][a-z]{2}) (\d{1,2}), (\d{4}), (\d{1,2}):(\d{2}):(\d{2}) ([AP]M)/;
// 영국식 영어: 6 Oct 2020, 14:32:28 PDT
const DATE_GB = /(\d{1,2}) ([A-Z][a-z]{2}) (\d{4}), (\d{1,2}):(\d{2}):(\d{2})/;
const WATCHED_EN = /^\s*Watched(?![A-Za-z])/;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const ENTITY = /&(?:amp|lt|gt|quot|apos|#39|#(\d+)|#x([0-9a-f]+));/gi;
const NAMED = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'", '&#39;': "'" };

const unescape = (s) =>
  s.replace(ENTITY, (m, dec, hex) =>
    dec ? String.fromCodePoint(+dec) : hex ? String.fromCodePoint(parseInt(hex, 16)) : NAMED[m.toLowerCase()]);

const label = (s) => unescape(s.replace(/<[^>]*>/g, '')).trim();

const videoId = (url) =>
  url.includes('watch?v=') ? url.split('watch?v=')[1].split('&')[0] : url.replace(/\/+$/, '').split('/').pop();

// 기록에 적힌 현지 시각을 UTC 필드에 그대로 담은 ms (날짜 계산용)
const toMs = (y, mo, d, pm, h, mi, s) => Date.UTC(+y, mo, +d, (+h % 12) + (pm ? 12 : 0), +mi, +s);

function readDate(cell) {
  // 영어 파일은 시각과 AM/PM 사이에 줄바꿈 없는 공백(U+202F, U+00A0, &nbsp;)이 올 수 있음
  const text = cell.replace(/[\u202f\u00a0]|&nbsp;/g, ' ');
  const ko = DATE_KO.exec(text);
  if (ko) return toMs(ko[1], ko[2] - 1, ko[3], ko[4] === '오후', ko[5], ko[6], ko[7]);
  const en = DATE_EN.exec(text);
  const month = en ? MONTHS.indexOf(en[1]) : -1;
  if (month >= 0) return toMs(en[3], month, en[2], en[7] === 'PM', en[4], en[5], en[6]);
  const gb = DATE_GB.exec(text);
  const gbMonth = gb ? MONTHS.indexOf(gb[2]) : -1;
  return gbMonth < 0 ? null : Date.UTC(+gb[3], gbMonth, +gb[1], +gb[4], +gb[5], +gb[6]);
}

function toRecord(cell) {
  if (!cell.includes('시청했습니다') && !WATCHED_EN.test(cell)) return null;
  const t = readDate(cell);
  if (t === null) return null;
  const rec = { t, title: null, vid: null, channel: null, channelUrl: null };
  for (const [, href, text] of cell.matchAll(LINK)) {
    if (href.includes('watch?v=') || href.includes('/shorts/')) {
      rec.vid = videoId(href);
      rec.title = label(text) === href ? null : label(text);
    } else if (href.includes('/channel/') || href.includes('/@') || href.includes('/user/')) {
      rec.channelUrl = href;
      rec.channel = label(text);
    }
  }
  return rec;
}

// 버퍼에서 끝난 칸만 읽고, 아직 덜 들어온 뒷부분은 rest로 돌려줌
export function parseCells(buffer, out) {
  let end = 0;
  CELL.lastIndex = 0;
  for (let m; (m = CELL.exec(buffer)); end = CELL.lastIndex) {
    const rec = toRecord(m[1]);
    if (rec) out.push(rec);
  }
  return buffer.slice(end);
}
