// 잔디, 롱폼/쇼츠 구분, 순위 계산
const DAY_MS = 86400000;
const TOP_N = 10;
const MAX_BAR = 82;
// 같은 영상의 시청 사이 간격 중앙값이 이보다 짧으면 쇼츠로 봄 (유튜브 쇼츠 최대 길이 3분)
const SHORT_GAP_MS = 180 * 1000;

export const dayKey = (ms) => new Date(ms).toISOString().slice(0, 10);
const dayStart = (ms) => Math.floor(ms / DAY_MS) * DAY_MS;

const median = (xs) => xs.slice().sort((a, b) => a - b)[Math.floor(xs.length / 2)];

// 기록은 t 오름차순. 각 기록에 short 표시 (같은 영상은 같은 판정)
export function classifyShorts(records) {
  const gaps = new Map();
  for (let i = 0; i < records.length; i++) {
    const vid = records[i].vid;
    if (!vid) continue;
    const gap = i + 1 < records.length ? records[i + 1].t - records[i].t : Infinity;
    const list = gaps.get(vid);
    if (list) list.push(gap);
    else gaps.set(vid, [gap]);
  }
  const isShort = new Map();
  for (const [vid, list] of gaps) isShort.set(vid, median(list) < SHORT_GAP_MS);
  for (const r of records) r.short = Boolean(r.vid && isShort.get(r.vid));
}

// 월요일 시작 주, 마지막 기록 날짜에서 1년 전 주부터
export function buildCalendar(records) {
  const endMs = dayStart(records[records.length - 1].t);
  const yearAgo = new Date(endMs);
  yearAgo.setUTCFullYear(yearAgo.getUTCFullYear() - 1);
  const firstMs = yearAgo.getTime() - ((yearAgo.getUTCDay() + 6) % 7) * DAY_MS;

  const counts = new Map();
  const longs = new Map();
  const shorts = new Map();
  for (const r of records) {
    const key = dayKey(r.t);
    counts.set(key, (counts.get(key) || 0) + 1);
    if (r.short) shorts.set(key, (shorts.get(key) || 0) + 1);
    else longs.set(key, (longs.get(key) || 0) + 1);
  }

  const days = [];
  for (let ms = firstMs; ms <= endMs; ms += DAY_MS) {
    const key = dayKey(ms);
    const n = (ms - firstMs) / DAY_MS;
    days.push({
      key,
      week: Math.floor(n / 7),
      dow: n % 7,
      count: counts.get(key) || 0,
      long: longs.get(key) || 0,
      short: shorts.get(key) || 0,
    });
  }

  // 단계 0~4: 본 날들의 사분위 (GitHub contributionLevel 방식)
  const nz = days.map((d) => d.count).filter((c) => c > 0).sort((a, b) => a - b);
  const q = (p) => (nz.length ? nz[Math.min(nz.length - 1, Math.floor(p * nz.length))] : 0);
  const [q1, q2, q3] = [q(0.25), q(0.5), q(0.75)];
  const level = (c) => (c <= 0 ? 0 : c <= q1 ? 1 : c <= q2 ? 2 : c <= q3 ? 3 : 4);

  // 원본 높이 공식 log10(n/20+1)*144+3, 가장 높은 날이 82px이 되게 줄임
  const rawMax = Math.log10(Math.max(...days.map((d) => d.count)) / 20 + 1) * 144;
  const k = rawMax > 0 ? Math.min(1, (MAX_BAR - 3) / rawMax) : 1;
  const heightOf = (c) => Math.log10(c / 20 + 1) * 144 * k + 3;
  for (const d of days) {
    d.level = level(d.count);
    d.height = heightOf(d.count);
  }
  // 개수 -> 단계/높이 (숫자가 올라가는 동안 중간 개수에도 같은 기준을 씀)
  return { days, weekCount: days[days.length - 1].week + 1, levelOf: level, heightOf };
}

// 동점은 더 최근에 본 쪽이 위 (최근 기록부터 처음 본 순서). 정적 순위와 올라가는 중 순위가 같은 기준을 씀
function rankOrder(records, keyOf, nameOf) {
  const order = new Map();
  const names = new Map();
  let seq = 0;
  for (let i = records.length - 1; i >= 0; i--) {
    const r = records[i];
    const key = keyOf(r);
    if (!key) continue;
    if (!order.has(key)) order.set(key, seq++);
    if (!names.has(key) && nameOf(r)) names.set(key, nameOf(r));
  }
  return { order, names };
}

const byRank = (counts, order) => (a, b) =>
  (counts.get(b) || 0) - (counts.get(a) || 0) || order.get(a) - order.get(b);

function top(records, keyOf, nameOf, urlOf) {
  const { order, names } = rankOrder(records, keyOf, nameOf);
  const counts = new Map();
  for (const r of records) {
    const key = keyOf(r);
    if (!key) continue;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return [...counts.keys()]
    .sort(byRank(counts, order))
    .slice(0, TOP_N)
    .map((key) => ({ name: names.get(key) || key, count: counts.get(key), url: urlOf(key) }));
}

// 기록마다 정수 id를 미리 붙여, 올라가는 루프에서 문자열 Map/할당이 없게 함
export function internRecords(records, keyOf, nameOf, urlOf) {
  const { order, names } = rankOrder(records, keyOf, nameOf);
  const keys = [...order.keys()];
  const idOf = new Map(keys.map((key, i) => [key, i]));
  const n = keys.length;
  const ids = new Int32Array(records.length);
  for (let i = 0; i < records.length; i++) {
    const key = keyOf(records[i]);
    ids[i] = key && idOf.has(key) ? idOf.get(key) : -1;
  }
  return {
    ids,
    n,
    names: keys.map((key) => names.get(key) || key),
    urls: keys.map(urlOf),
  };
}

// 올라가는 동안 누적 횟수로 상위 10을 유지. 바뀐 id + 지금 상위만 다시 정렬 (프레임당 재사용 버퍼)
export function makeLiveTop(index) {
  const { n, names, urls } = index;
  const counts = new Int32Array(n);
  const dirty = new Uint8Array(n);
  const dirtyList = new Int32Array(n);
  let nDirty = 0;
  let current = [];
  const cmp = (a, b) => counts[b] - counts[a] || a - b;
  const row = (id) => ({ name: names[id], count: counts[id], url: urls[id] });
  return {
    add(id) {
      if (id < 0) return;
      counts[id]++;
      if (!dirty[id]) {
        dirty[id] = 1;
        dirtyList[nDirty++] = id;
      }
    },
    // 이번 프레임에 바뀐 것이 없으면 null (DOM 생략). 있으면 상위 행
    flush() {
      if (!nDirty) return null;
      const cand = current.slice();
      for (let i = 0; i < nDirty; i++) {
        const id = dirtyList[i];
        dirty[id] = 0;
        if (!current.includes(id)) cand.push(id);
      }
      nDirty = 0;
      current = cand.filter((id) => counts[id] > 0).sort(cmp).slice(0, TOP_N);
      return current.map(row);
    },
    sig(rows) {
      let s = '';
      for (const r of rows) s += r.url + '\t' + r.count + '\n';
      return s;
    },
  };
}

// 고른 기간(fromKey~toKey, 날짜 포함) 안의 기록만으로 계산
export function windowStats(records, fromKey, toKey) {
  const inside = records.filter((r) => {
    const key = dayKey(r.t);
    return key >= fromKey && key <= toKey;
  });
  const short = inside.reduce((n, r) => n + (r.short ? 1 : 0), 0);
  return {
    total: inside.length,
    long: inside.length - short,
    short,
    dayCount: new Set(inside.map((r) => dayKey(r.t))).size,
    videos: top(inside, (r) => r.vid, (r) => r.title, (vid) => `https://www.youtube.com/watch?v=${vid}`),
    channels: top(inside, (r) => r.channelUrl, (r) => r.channel, (url) => url),
  };
}
