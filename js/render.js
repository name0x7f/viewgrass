// github-profile-3d-contrib 모양의 SVG를 문자열로 만듦 (svg.py와 같은 배치)
import { faces } from './theme.js?v=16';

export const WIDTH = 1280;
const ANGLE = 30;
const DX = WIDTH / 64;
const DY = DX * Math.tan((ANGLE * Math.PI) / 180);
const DXX = DX * 0.9;
const DYY = DY * 0.9;
const SIDE = Math.hypot(DXX, DYY) / DXX;
const SKEW_TOP = (Math.atan(DXX / 2 / DYY) * 180) / Math.PI;
const OFFSET_X = DX * 9; // 왼쪽 요일 글자 두 칸 자리
const HEADER_BOTTOM = 40;
export const TRACK_ROW = 7.4; // 기간 바: 일요일 줄 아래 한 줄
const HANDLE_HEIGHT = 10;
const ROW_H = 34;
const COL_W = 580;

const FONT = '"Ubuntu", "Helvetica", "Arial", "Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
const FG = '#00000f';
const STRONG = '#111133';
const WEAK = 'gray';
export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const fx = (v) => String(Math.round(v * 100) / 100);
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// 격자 좌표(주 u, 요일 v) -> 화면 좌표
export const toScreen = (geo, u, v) => [geo.ox + (u - v) * DX, geo.oy + (u + v) * DY];
export const toGrid = (geo, x, y) => {
  const a = (x - geo.ox) / DX;
  const b = (y - geo.oy) / DY;
  return [(a + b) / 2, (b - a) / 2];
};

export function layout(calendar) {
  const minTop = Math.min(...calendar.days.map((d) => (d.week + d.dow) * DY - d.height - DYY));
  const oy = HEADER_BOTTOM - minTop;
  const gridBottom = oy + (calendar.weekCount - 1 + TRACK_ROW) * DY + 2 * DY;
  const rankY = gridBottom + 50;
  return { ox: OFFSET_X, oy, rankY, height: Math.ceil(rankY + 45 + 10 * ROW_H) };
}

function block(x, y, h, [top, left, right], animate, attrs = '') {
  const hs = h / SIDE;
  const grow = animate
    ? `<animate attributeName="height" values="${fx(3 / SIDE)};${fx(hs)}" dur="3s" repeatCount="1"></animate>`
    : '';
  return (
    `<g transform="translate(${fx(x)} ${fx(y - h)})"${attrs}>` +
    (animate
      ? `<animateTransform attributeName="transform" type="translate" values="${fx(x)} ${fx(y - 3)};${fx(x)} ${fx(y - h)}" dur="3s" repeatCount="1"></animateTransform>`
      : '') +
    `<rect x="0" y="0" width="${fx(DXX)}" height="${fx(DXX)}" transform="skewY(${-ANGLE}) skewX(${fx(SKEW_TOP)}) scale(1 ${fx((2 * DYY) / DXX)})" fill="${top}"></rect>` +
    `<rect x="0" y="0" width="${fx(DXX)}" height="${fx(hs)}" transform="skewY(${ANGLE}) scale(1 ${fx(SIDE)})" fill="${left}">${grow}</rect>` +
    `<rect x="0" y="0" width="${fx(DXX)}" height="${fx(hs)}" transform="translate(${fx(DXX)} ${fx(DYY)}) skewY(${-ANGLE}) scale(1 ${fx(SIDE)})" fill="${right}">${grow}</rect>` +
    `</g>`
  );
}

// 이미 그려진 칸(block이 만든 <g>)의 높이와 색만 바꿈. block()과 같은 값을 씀
export function setBar(g, geo, day, count, calendar) {
  const [x, y] = toScreen(geo, day.week, day.dow);
  const h = calendar.heightOf(count);
  const hs = h / SIDE;
  const [top, left, right] = faces(day.key, calendar.levelOf(count));
  const [topRect, leftRect, rightRect] = g.children;
  g.setAttribute('transform', `translate(${fx(x)} ${fx(y - h)})`);
  topRect.setAttribute('fill', top);
  leftRect.setAttribute('fill', left);
  leftRect.setAttribute('height', fx(hs));
  rightRect.setAttribute('fill', right);
  rightRect.setAttribute('height', fx(hs));
}

// 격자 바닥면에 눕힌 글자: 글자 가로 = 주 방향, 세로 = 요일 방향 (1칸 = 20단위)
function weekdayLabels(geo) {
  const m = `matrix(${fx(DX / 20)} ${fx(DY / 20)} ${fx(-DX / 20)} ${fx(DY / 20)} ${fx(geo.ox)} ${fx(geo.oy - 3)})`;
  const rows = WEEKDAYS.map(
    (name, d) => `<text x="-5" y="${fx((d - 0.45) * 20)}" text-anchor="end" dominant-baseline="central">${name}</text>`,
  );
  return `<g transform="${m}" style="font-size: 13px;" fill="${WEAK}">${rows.join('')}</g>`;
}

function track(geo, calendar, [from, to]) {
  const parts = [];
  for (let w = 0; w < calendar.weekCount; w++) {
    const [x, y] = toScreen(geo, w, TRACK_ROW);
    const handle = w === from || w === to;
    const level = handle ? 4 : w > from && w < to ? 3 : 0;
    const monday = calendar.days[w * 7].key;
    parts.push(block(x, y, handle ? HANDLE_HEIGHT : 3, faces(monday, level), false));
  }
  return `<g class="track">${parts.join('')}</g>`;
}

function textWidth(s, size) {
  let w = 0;
  for (const ch of s) {
    const cp = ch.codePointAt(0);
    if (/[\u0300-\u036f\u200d\ufe0f]/.test(ch)) continue;
    const wide = cp > 0xffff || (cp >= 0x1100 && cp <= 0x115f) || (cp >= 0x2e80 && cp <= 0xa4cf) ||
      (cp >= 0xac00 && cp <= 0xd7a3) || (cp >= 0xf900 && cp <= 0xfaff) || (cp >= 0xfe30 && cp <= 0xfe4f) ||
      (cp >= 0xff00 && cp <= 0xff60) || (cp >= 0xffe0 && cp <= 0xffe6);
    w += wide ? 1 : 0.58;
  }
  return w * size;
}

function fit(s, size, maxWidth) {
  if (textWidth(s, size) <= maxWidth) return s;
  let chars = [...s];
  while (chars.length && textWidth(chars.join('') + '…', size) > maxWidth) chars.pop();
  return chars.join('').trimEnd() + '…';
}

// rows: { name, count, url } — 줄 전체가 링크(투명 칸으로 빈 곳도 눌림), 모양은 그대로
function rankingRows(x0, y0, rows) {
  const parts = [];
  rows.forEach(({ name, count, url }, i) => {
    const y = fx(y0 + 45 + i * ROW_H);
    const cnt = `${count.toLocaleString('en-US')}회`;
    const maxWidth = COL_W - 36 - textWidth(cnt, 20) - 20;
    parts.push(
      `<a href="${esc(url)}" target="_blank" rel="noopener">`,
      `<rect x="${x0}" y="${fx(y0 + 45 + i * ROW_H - 24)}" width="${COL_W}" height="${ROW_H}" fill="#ffffff" fill-opacity="0"></rect>`,
      `<text style="font-size: 20px; font-weight: bold;" x="${x0 + 24}" y="${y}" text-anchor="end" fill="${STRONG}">${i + 1}</text>`,
      `<text style="font-size: 20px;" x="${x0 + 36}" y="${y}" fill="${FG}">${esc(fit(name, 20, maxWidth))}</text>`,
      `<text style="font-size: 20px;" x="${x0 + COL_W}" y="${y}" text-anchor="end" fill="${WEAK}">${cnt}</text>`,
      `</a>`,
    );
  });
  return parts.join('');
}

function ranking(x0, y0, heading, rows, cls) {
  return (
    `<g class="${cls}" data-x="${x0}" data-y="${y0}">` +
    `<text style="font-size: 24px;" x="${x0}" y="${fx(y0)}" fill="${FG}">${esc(heading)}</text>` +
    rankingRows(x0, y0, rows) +
    `</g>`
  );
}

// 올라가는 중 순위 줄만 바꿈 (프레임당 최대 한 번, 내용이 바뀔 때만)
export function setRanking(svg, cls, rows) {
  const g = svg.querySelector(`g.${cls}`);
  if (!g) return;
  g.innerHTML = g.firstElementChild.outerHTML + rankingRows(+g.dataset.x, +g.dataset.y, rows);
}

// Lucide Icons (ISC): layers = 전체, sun = 하루. 라이선스는 LICENSE.lucide.
const ICON_SIZE = 18;
const ICON = {
  total:
    '<path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"/>' +
    '<path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12"/>' +
    '<path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"/>',
  day:
    '<circle cx="12" cy="12" r="4"/>' +
    '<path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/>' +
    '<path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/>' +
    '<path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
};

function icon(kind, title, x, cy) {
  return (
    `<svg x="${fx(x)}" y="${fx(cy - ICON_SIZE / 2)}" width="${ICON_SIZE}" height="${ICON_SIZE}" viewBox="0 0 24 24" fill="none" stroke="${STRONG}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">` +
    `<title>${title}</title>${ICON[kind]}</svg>`
  );
}

// 오른쪽 위: 기간, 전체/하루 영상 수. 하루 평균은 영상을 1개라도 본 날만 나눔
function videos(n) {
  const loc = n.toLocaleString('en-US');
  return document.documentElement.lang === 'en' ? `${loc} videos` : `영상 ${loc}개`;
}

function summaryLines(stats) {
  const n = stats.total;
  const perDay = stats.dayCount ? Math.round(n / stats.dayCount) : 0;
  return [
    ['total', '전체', videos(n)],
    ['day', '하루', videos(perDay)],
  ];
}

// 올라가는 중에는 shown(지금 숫자)을 쓰고, 글자 자리는 끝 숫자(stats) 기준으로 잡아 자리가 안 움직이게 함
function summary(stats, period, shown) {
  const right = WIDTH - 20;
  const lines = summaryLines(shown || stats);
  const textX = right - Math.max(...summaryLines(stats).map(([, , text]) => textWidth(text, 22)));
  return (
    `<text style="font-size: 16px;" x="${right}" y="20" dominant-baseline="hanging" text-anchor="end" fill="${WEAK}">${period[0]} / ${period[1]}</text>` +
    lines
      .map(([kind, title, text], i) => {
        const y = 66 + i * 32;
        return (
          icon(kind, title, textX - 8 - ICON_SIZE, y - 8) +
          `<text class="stat-${kind}" style="font-size: 22px; font-weight: bold;" x="${textX}" y="${y}" fill="${STRONG}">${text}</text>`
        );
      })
      .join('')
  );
}

// 올라가는 중 숫자만 바꿈
export function setSummary(svg, shown) {
  for (const [kind, , text] of summaryLines(shown)) svg.querySelector(`.stat-${kind}`).textContent = text;
}

export const CREDIT_HEIGHT = 30;

// range: [시작 주, 끝 주], stats: windowStats 결과, period: [시작 날짜, 끝 날짜]
// shown: 올라가는 중일 때 { counts, dayCount, videos, channels } (없으면 끝 숫자/순위 그대로)
// credit: 이미지에 넣는 아래쪽 안내 글 (저장/공유용)
export function renderSvg({ calendar, geo, range, stats, period, animate, shown, credit }) {
  const [from, to] = range;
  const bars = calendar.days.map((d, i) => {
    const [x, y] = toScreen(geo, d.week, d.dow);
    const on = d.week >= from && d.week <= to;
    const c = shown ? shown.counts[i] : d.count;
    const lv = on ? (shown ? calendar.levelOf(c) : d.level) : 0;
    const h = on ? (shown ? calendar.heightOf(c) : d.height) : 3;
    return block(x, y, h, faces(d.key, lv), animate && lv !== 0, on ? ` data-day="${i}"` : '');
  });
  const height = geo.height + (credit ? CREDIT_HEIGHT : 0);

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${height}" viewBox="0 0 ${WIDTH} ${height}" font-family='${FONT}'>` +
    `<rect x="0" y="0" width="${WIDTH}" height="${height}" fill="#ffffff"></rect>` +
    weekdayLabels(geo) +
    `<g class="bars">${bars.join('')}</g>` +
    track(geo, calendar, range) +
    summary(stats, period, shown) +
    ranking(40, geo.rankY, '가장 많이 본 영상', shown ? shown.videos || [] : stats.videos, 'rank-videos') +
    ranking(WIDTH - 40 - COL_W, geo.rankY, '가장 많이 본 채널', shown ? shown.channels || [] : stats.channels, 'rank-channels') +
    (credit
      ? `<text style="font-size: 14px;" x="${WIDTH / 2}" y="${fx(geo.height + 8)}" dominant-baseline="hanging" text-anchor="middle" fill="${WEAK}">${esc(credit)}</text>`
      : '') +
    `</svg>`
  );
}
