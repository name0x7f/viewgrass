// 화면 전환, 파일 받기, 잔디 툴팁, 기간 바 드래그
import { classifyShorts, buildCalendar, windowStats, dayKey, internRecords, makeLiveTop } from './stats.js?v=16';
import { layout, renderSvg, setBar, setSummary, setRanking, toGrid, TRACK_ROW, WIDTH, CREDIT_HEIGHT } from './render.js?v=16';
import { makeCurve, shuffledIndices } from './countup.js?v=16';
import { toPng, save, share } from './export.js?v=16';
import { isZip, historyFromZip, zipError } from './zip.js?v=16';

const $ = (id) => document.getElementById(id);
const dropView = $('drop-view');
const loadingView = $('loading-view');
const resultView = $('result-view');
const board = $('board');
const tooltip = $('tooltip');

const EN = navigator.language.startsWith('en');
if (EN) {
  document.documentElement.lang = 'en';
  const ko = document.querySelector('.steps[lang="ko"]');
  const en = document.querySelector('.steps[lang="en"]');
  if (ko && en) { ko.hidden = true; en.hidden = false; }
  const label = document.getElementById('drop-label');
  if (label) label.textContent = 'Drop watch-history.html or the zip here, or click to choose';
  for (const btn of document.querySelectorAll('.license-open')) btn.textContent = 'License';
  const licenseTitle = document.getElementById('license-title');
  if (licenseTitle) licenseTitle.textContent = 'License';
  const licenseClose = document.getElementById('license-close');
  if (licenseClose) licenseClose.textContent = 'Close';
}

// 지금 보고 있는 주소 (file:// 에서는 origin이 없어서 주소 전체에서 ?, # 뒤를 뺌)
const pageUrl = () =>
  location.origin === 'null' ? location.href.split(/[?#]/)[0] : location.origin + location.pathname;
const makeLabel = EN ? 'Make yours: ' : '나도 만드는 법: ';

// 오디오는 사용자 손짓(pointerdown/keydown/drop/change)의 동기 처리 안에서만 만들고 재개한다.
// 공유 AudioContext 하나. 비동기 파싱 뒤에 새로 만들면 자동재생 정책에 막힌다.
let audio = null;
let master = null;
let unlockAudio = null; // 손짓이 지나간 뒤 한 번 더 열려면 붙이는 일회 리스너

function armAudio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  if (!audio) audio = new AC();
  // resume()은 이 손짓 안에서 동기적으로 호출해야 함 (await 전에 걸면 제스처가 사라짐)
  if (audio.state === 'suspended') audio.resume();
  if (!master && audio) {
    master = audio.createDynamicsCompressor();
    master.threshold.value = -18;
    master.knee.value = 8;
    master.ratio.value = 10;
    master.attack.value = 0.001;
    master.release.value = 0.06;
    master.connect(audio.destination);
  }
  // 손짓 안에서 무음 버퍼를 한 번 재생해 컨텍스트를 실제로 열어 둔다 (재개만으로는 막히는 브라우저 대비)
  if (audio && !audio.__unlocked) {
    try {
      const buf = audio.createBuffer(1, 1, audio.sampleRate);
      const src = audio.createBufferSource();
      src.buffer = buf;
      src.connect(audio.destination);
      src.start(Math.max(audio.currentTime, 0));
      audio.__unlocked = true;
    } catch (e) {}
  }
}

function clearUnlock() {
  if (!unlockAudio) return;
  document.removeEventListener('pointerdown', unlockAudio, true);
  document.removeEventListener('keydown', unlockAudio, true);
  unlockAudio = null;
}

function listenForUnlock() {
  if (unlockAudio) return;
  unlockAudio = () => {
    armAudio();
    clearUnlock();
  };
  document.addEventListener('pointerdown', unlockAudio, true);
  document.addEventListener('keydown', unlockAudio, true);
}

// 카운트업 직전: 아직 닫혀 있으면 다시 resume을 시도하고, 다음 손짓에도 한 번 더 연다
function ensureAudio() {
  if (!audio) {
    listenForUnlock();
    return;
  }
  if (audio.state !== 'running') {
    audio.resume();
    if (audio.state !== 'running') listenForUnlock();
  }
}

// 짧은 팝/블룹. 프레임마다 많아도 한 번만 쳐서, 빠를 때는 빠른 틱, 느릴 때는 하나하나
let pendingTick = false;
function playTick() {
  if (!audio || audio.state !== 'running') return;
  if (!master) armAudio();
  const t = Math.max(audio.currentTime, 0);
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = 'sine';
  const f0 = 860 + Math.random() * 80; // 아주 약간의 음높이 변화
  osc.frequency.setValueAtTime(f0, t);
  osc.frequency.exponentialRampToValueAtTime(f0 * 1.4, t + 0.045);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.18, t + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t);
  osc.stop(t + 0.08);
}

function tick() {
  if (!audio) return;
  if (audio.state === 'running') {
    playTick();
    return;
  }
  // resume이 끝날 때까지 틱을 버리지 않음 (비동기 파싱 직후 아직 suspended일 때)
  const shoot = () => {
    pendingTick = false;
    playTick();
  };
  if (!pendingTick) {
    pendingTick = true;
    audio.resume().then(shoot).catch(() => { pendingTick = false; });
  } else audio.resume();
}


function show(view) {
  for (const v of [dropView, loadingView, resultView]) v.hidden = v !== view;
}

async function load(file) {
  $('drop-error').textContent = '';
  show(loadingView);
  $('progress').value = 0;
  $('progress-text').textContent = '0%';
  try {
    if (isZip(file)) {
      file = await historyFromZip(file);
    }
  } catch (err) {
    show(dropView);
    $('drop-error').textContent = zipError(err);
    return;
  }
  const worker = new Worker(new URL('./parse.worker.js?v=16', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => {
    if (data.type === 'progress') {
      const pct = data.total ? (data.bytes / data.total) * 100 : 100;
      $('progress').value = pct;
      $('progress-text').textContent = `${Math.round(pct)}%`;
      return;
    }
    worker.terminate();
    if (!data.records.length) {
      show(dropView);
      $('drop-error').textContent = '이 파일에서 시청 기록을 찾지 못했어요. "시청 기록.html" 파일을 넣어 주세요.';
      return;
    }
    data.records.sort((a, b) => a.t - b.t);
    classifyShorts(data.records);
    start(data.records);
  };
  worker.postMessage(file);
}

function start(records) {
  const calendar = buildCalendar(records);
  const geo = layout(calendar);
  const weekDays = (w) => calendar.days.filter((d) => d.week === w);
  let range = [0, calendar.weekCount - 1];
  let svg;

  let view; // 지금 화면의 기간과 통계 (저장/공유에 그대로 씀)
  let anim = null; // 숫자가 올라가는 중이면 { counts, long, short, ... }

  const draw = (animate) => {
    const period = [weekDays(range[0])[0].key, weekDays(range[1]).at(-1).key];
    view = { range, period, stats: windowStats(records, ...period) };
    board.innerHTML = renderSvg({ calendar, geo, animate, ...view });
    svg = board.firstElementChild;
  };

  // 0에서 올라가는 숫자·잔디·순위. 실제 시청 기록을 무작위 순서로 하나씩 더함
  const countUp = () => {
    ensureAudio();
    const days = calendar.days;
    const indexOf = new Map(days.map((d, i) => [d.key, i]));
    const inside = records.filter((r) => indexOf.has(dayKey(r.t)));
    const dayOf = new Int32Array(inside.length);
    for (let i = 0; i < inside.length; i++) dayOf[i] = indexOf.get(dayKey(inside[i].t));
    const pool = shuffledIndices(inside.length);
    const curve = makeCurve(pool.length);
    const videoIndex = internRecords(inside, (r) => r.vid, (r) => r.title, (vid) => `https://www.youtube.com/watch?v=${vid}`);
    const channelIndex = internRecords(inside, (r) => r.channelUrl, (r) => r.channel, (url) => url);
    const videoTop = makeLiveTop(videoIndex);
    const channelTop = makeLiveTop(channelIndex);
    const vidOf = videoIndex.ids;
    const chOf = channelIndex.ids;
    const state = {
      counts: new Int32Array(days.length),
      total: 0,
      dayCount: 0,
      combined: true,
      videos: [],
      channels: [],
    };
    const dayDirty = new Uint8Array(days.length);
    const dayDirtyList = new Int32Array(days.length);
    const period = [days[0].key, days.at(-1).key];
    view = { range, period, stats: windowStats(records, ...period) };
    anim = state;
    board.innerHTML = renderSvg({ calendar, geo, animate: false, shown: state, ...view });
    svg = board.firstElementChild;
    const bars = [...svg.querySelectorAll('.bars > g')];
    let shown = 0;
    let startPerf = 0;
    let startUnix = 0;
    let videoSig = '';
    let channelSig = '';
    const debugOn = new URLSearchParams(location.search).get('debug') === '1';
    let debugEl = null;
    if (debugOn) {
      debugEl = document.createElement('pre');
      debugEl.id = 'countup-debug';
      debugEl.style.cssText =
        'position:fixed;left:8px;bottom:8px;margin:0;padding:6px 8px;background:#111133cc;color:#fff;font:12px/1.4 ui-monospace,monospace;z-index:99;pointer-events:none;';
      document.body.appendChild(debugEl);
    }

    const frame = (now) => {
      if (anim !== state) return; // 도중에 기간을 바꿔서 멈춤
      if (!startPerf) {
        startPerf = now; // performance 타임라인 (rAF now). 시작은 한 번만 기록
        startUnix = Date.now();
      }
      const elapsed = (now - startPerf) / 1000;
      const target = curve.count(elapsed);
      const added = target - shown;
      let nDayDirty = 0;
      for (; shown < target; shown++) {
        const i = pool[shown];
        const day = dayOf[i];
        if (state.counts[day]++ === 0) state.dayCount++;
        state.total++;
        if (!dayDirty[day]) {
          dayDirty[day] = 1;
          dayDirtyList[nDayDirty++] = day;
        }
        videoTop.add(vidOf[i]);
        channelTop.add(chOf[i]);
      }
      for (let k = 0; k < nDayDirty; k++) {
        const day = dayDirtyList[k];
        dayDirty[day] = 0;
        setBar(bars[day], geo, days[day], state.counts[day], calendar);
      }
      if (added > 0) setSummary(svg, state);
      const vRows = videoTop.flush();
      if (vRows) {
        const sig = videoTop.sig(vRows);
        if (sig !== videoSig) {
          videoSig = sig;
          state.videos = vRows;
          setRanking(svg, 'rank-videos', vRows);
        }
      }
      const cRows = channelTop.flush();
      if (cRows) {
        const sig = channelTop.sig(cRows);
        if (sig !== channelSig) {
          channelSig = sig;
          state.channels = cRows;
          setRanking(svg, 'rank-channels', cRows);
        }
      }
      if (added > 0) tick();
      if (debugEl) {
        debugEl.textContent =
          `start ${startUnix}\nelapsed ${elapsed.toFixed(3)}\ntarget ${target}\nshown ${shown}\nadded ${added}`;
      }
      if (shown < pool.length) requestAnimationFrame(frame);
      else {
        anim = null;
        requestAnimationFrame(() => draw(false)); // 한 프레임 뒤에 정적 화면으로 마무리
      }
    };
    requestAnimationFrame(frame);
  };

  const stopCountUp = () => {
    if (!anim) return;
    anim = null;
    draw(false);
  };

  // 애니메이션 없이 다 자란 모습 그대로 PNG로 만듦 (아래에 이 페이지 주소를 한 줄 넣음)
  const credit = () => `${makeLabel}${pageUrl()}`;
  const makePng = () =>
    toPng(renderSvg({ calendar, geo, animate: false, credit: credit(), ...view }), WIDTH, geo.height + CREDIT_HEIGHT);
  const fileName = () => `watch-grass-${view.period[0]}_${view.period[1]}.png`;
  const flash = (button, label) => {
    const original = button.textContent;
    button.textContent = label;
    setTimeout(() => (button.textContent = original), 2000);
  };
  const DONE_LABEL = { shared: '공유함', copied: '복사됨', saved: '저장됨' };
  $('save').addEventListener('click', async () => {
    save(await makePng(), fileName());
    flash($('save'), '저장됨');
  });
  $('share').addEventListener('click', async () => {
    const result = await share(await makePng(), fileName(), `내 YouTube 시청 기록 (${view.period[0]} ~ ${view.period[1]})\n${credit()}`);
    if (DONE_LABEL[result]) flash($('share'), DONE_LABEL[result]);
  });
  show(resultView);
  countUp();

  const gridPoint = (e) => {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    return toGrid(geo, p.x, p.y);
  };
  const onTrack = ([u, v]) => v > TRACK_ROW - 1.4 && v < TRACK_ROW + 0.4 && u > -0.5 && u < calendar.weekCount + 0.5;
  const weekAt = (u) => Math.max(0, Math.min(calendar.weekCount - 1, Math.floor(u)));

  let dragging = -1; // 0: 시작 손잡이, 1: 끝 손잡이
  const moveHandle = (w) => {
    stopCountUp();
    const next = dragging === 0 ? [Math.min(w, range[1]), range[1]] : [range[0], Math.max(w, range[0])];
    if (next[0] !== range[0] || next[1] !== range[1]) {
      range = next;
      draw(false);
    }
  };

  board.addEventListener('pointerdown', (e) => {
    const g = gridPoint(e);
    if (!onTrack(g)) return;
    const w = weekAt(g[0]);
    dragging = Math.abs(w - range[0]) <= Math.abs(w - range[1]) && w <= range[1] ? 0 : 1;
    board.setPointerCapture(e.pointerId);
    moveHandle(w);
  });
  board.addEventListener('pointermove', (e) => {
    if (dragging >= 0) {
      moveHandle(weekAt(gridPoint(e)[0]));
      return;
    }
    board.classList.toggle('on-track', onTrack(gridPoint(e)));
    const bar = e.target.closest('[data-day]');
    if (!bar) {
      tooltip.hidden = true;
      return;
    }
    const d = calendar.days[bar.dataset.day];
    const n = anim ? anim.counts[bar.dataset.day] : d.count;
    const loc = n.toLocaleString('en-US');
    tooltip.textContent = EN ? `${d.key} (${loc} videos)` : `${d.key} (영상 ${loc}개)`;
    tooltip.hidden = false;
    const x = Math.min(e.clientX + 14, innerWidth - tooltip.offsetWidth - 8);
    const y = Math.min(e.clientY + 14, innerHeight - tooltip.offsetHeight - 8);
    tooltip.style.left = `${Math.max(8, x)}px`;
    tooltip.style.top = `${Math.max(8, y)}px`;
  });
  const stop = () => (dragging = -1);
  board.addEventListener('pointerup', stop);
  board.addEventListener('pointercancel', stop);
  board.addEventListener('pointerleave', () => (tooltip.hidden = true));
}

// 손짓의 동기 구간에서만 컨텍스트를 만들고 resume 한다 (숨은 input이 아니라 드롭존·문서에도 붙임)
const armOnGesture = (e) => {
  if (e.type === 'keydown' && e.repeat) return;
  armAudio();
};
const dropzone = document.querySelector('.dropzone');
for (const el of [dropzone, $('file'), dropView, document]) {
  if (!el) continue;
  el.addEventListener('pointerdown', armOnGesture, true);
  el.addEventListener('keydown', armOnGesture, true);
}
$('file').addEventListener('click', armOnGesture);
$('file').addEventListener('change', (e) => {
  armAudio();
  e.target.files[0] && load(e.target.files[0]);
});
addEventListener('dragover', (e) => {
  e.preventDefault();
  dropView.classList.add('dragging');
});
addEventListener('dragleave', (e) => e.relatedTarget === null && dropView.classList.remove('dragging'));
addEventListener('drop', (e) => {
  e.preventDefault();
  dropView.classList.remove('dragging');
  armAudio();
  const file = e.dataTransfer.files[0];
  if (file && !dropView.hidden) load(file);
});

const licenseDialog = $('license-dialog');
const openLicense = (e) => {
  e.preventDefault();
  e.stopPropagation();
  if (licenseDialog && !licenseDialog.open) licenseDialog.showModal();
};
for (const btn of document.querySelectorAll('.license-open')) btn.addEventListener('click', openLicense);
$('license-close').addEventListener('click', () => licenseDialog.close());
licenseDialog.addEventListener('click', (e) => {
  if (e.target === licenseDialog) licenseDialog.close();
});
