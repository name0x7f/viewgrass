// 숫자는 해석적으로 적분되는 속도 r(t)를 따라 올라간다.
// N(t) = ∫_0^t r = total · F(t/T)  (0 ≤ t ≤ T, 그 밖은 0 또는 total)
//
// F는 단일 봉우리(unimodal) 밀도의 닫힌 꼴 CDF이다.
//   Uniform(0,1)과 Kumaraswamy(a, b)의 혼합:
//     F(u) = w u + (1-w) (1 - (1 - u^a)^b),   u = t/T
//     w = r0 T / total
// Uniform 항이 초반을 거의 일정한 느린 속도 r0(초당 약 1개: 1, 2, 3…)로 열고,
// Kumaraswamy 항
//     G(u) = 1 - (1 - u^a)^b
//     g(u) = a b u^{a-1} (1 - u^a)^{b-1}
// 이 가운데 하나의 봉우리와 끝의 느린 꼬리를 만든다 (a>1, b>1 이면 단봉).
// 따라서
//     N(t) = r0 t + (total - r0 T) (1 - (1 - (t/T)^a)^b)   (0 ≤ t ≤ T)
//     r(t) = N'(t) = r0 + ((total - r0 T)/T) · g(t/T)
// t ≤ 0 이면 N=0, t ≥ T 이면 N=total.
// total ≤ r0 T 이면 혼합이 필요 없어서 F(u)=u, T=total/r0 (느린 선형).
// 상수: r0 = 1.15/s, T = 9s, a = 22, b = 5000.

const R0 = 1.15;
const T0 = 9;
const A = 22;
const B = 5000;

function kumaraswamyCdf(u) {
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  const ua = u ** A;
  if (ua >= 1) return 1;
  return 1 - Math.exp(B * Math.log1p(-ua));
}

export function makeCurve(total) {
  const linear = total <= R0 * T0;
  const T = linear ? (total > 0 ? total / R0 : 0) : T0;
  const w = linear || total <= 0 ? 1 : (R0 * T) / total;

  const N = (t) => {
    if (t <= 0 || total <= 0) return 0;
    if (t >= T) return total;
    const u = t / T;
    if (w >= 1) return total * u;
    return total * (w * u + (1 - w) * kumaraswamyCdf(u));
  };

  return {
    // 시간 t(초)까지 올라가야 할 개수. 프레임이 늦어도 경과 시간만으로 결정.
    count(t) {
      return Math.min(total, Math.max(0, Math.floor(N(t) + 1e-12)));
    },
    duration() {
      return T;
    },
  };
}

// 0..n-1을 무작위 순서로 (복원 없는 추첨). 실제 시청 기록 인덱스에 씀
export function shuffledIndices(n) {
  const pool = new Int32Array(n);
  for (let i = 0; i < n; i++) pool[i] = i;
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }
  return pool;
}
