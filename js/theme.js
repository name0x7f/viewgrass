// github-profile-3d-contrib "season" 테마 (북반구, NorthSeasonSettings.json + create-css-colors.ts)
const SPRING = ['#efefef', '#ffe7ff', '#edaeda', '#e492ca', '#ba7aad'];
const SUMMER = ['#efefef', '#d8e887', '#8cc569', '#47a042', '#1d6a23'];
const AUTUMN = ['#efefef', '#ffed4a', '#ffc402', '#fe9400', '#fa6100'];
const WINTER = ['#efefef', '#999999', '#cccccc', '#dddddd', '#eeeeee'];

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (a, b, t) => rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * t));

// 패턴 0~19: 여름→가을, 가을→겨울, 겨울→봄, 봄→여름 각 0.2 간격 (d3.interpolate 순서 그대로)
const PATTERNS = [
  [SUMMER, AUTUMN],
  [AUTUMN, WINTER],
  [WINTER, SPRING],
  [SPRING, SUMMER],
].flatMap(([from, to]) => [0.2, 0.4, 0.6, 0.8, 1].map((t) => from.map((c, i) => mix(c, to[i], t))));

// decideSeasonPatternNo: 그 주 일요일의 월/일로 패턴 번호를 고름
export function patternNo(dateKey) {
  const d = new Date(`${dateKey}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - d.getUTCDay());
  const day = d.getUTCDate();
  const diff = day <= 7 ? 0 : day <= 14 ? 1 : day <= 21 ? 2 : day <= 28 ? 3 : 4;
  switch (d.getUTCMonth() + 1) {
    case 9: return diff;
    case 10: case 11: return 4;
    case 12: return 5 + diff;
    case 1: case 2: return 9;
    case 3: return 10 + diff;
    case 4: case 5: return 14;
    case 6: return 15 + diff;
    default: return 19;
  }
}

// d3.rgb(color).darker(k) -> 윗면 0, 왼쪽 0.5, 오른쪽 1
const darker = ([r, g, b], k) => `rgb(${[r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v * 0.7 ** k)))).join(', ')})`;

export const faces = (dateKey, level) => {
  const c = PATTERNS[patternNo(dateKey)][level];
  return [darker(c, 0), darker(c, 0.5), darker(c, 1)];
};
