# viewgrass

내 YouTube 시청 기록을 3D 잔디(기여 그래프)로 보여줘요. 구글이 주는 파일을 끌어다 놓으면 1년 치 시청이 한 장으로 나와요.

[English](README.md)

- 최근 1년의 하루하루를 블록으로 보여줘요. 높고 진할수록 그날 많이 본 날이에요.
- 오른쪽 위: 전체 개수와, 영상을 본 날만 나눈 하루 평균을 보여줘요.
- 아래: 가장 많이 본 영상과 채널 (누르면 YouTube에서 열려요).
- 슬라이더로 기간을 고르면 화면의 모든 숫자가 따라 바뀌어요.
- 그림을 PNG로 저장하거나 공유할 수 있어요.

## 개인정보

파일은 브라우저 밖으로 나가지 않아요. 이 페이지는 정적 HTML과 JavaScript뿐이고, 서버, 분석 도구, 쿠키, 외부 스크립트가 없어요. 파일을 읽는 동안 네트워크 요청도 없어요. 코드는 `web/js/`에서 직접 확인할 수 있어요. 저장과 공유도 브라우저 안에서 PNG를 만들어요. 공유는 그 이미지를 기기의 공유 창(또는 클립보드)에 넘길 뿐이고, 이 프로젝트가 어디에 올리지 않아요.

## 시청 기록 받는 법

1. YouTube 설정에서 **전체 기록 관리**에 들어가요. 계정이 `내채널-1234` 같은 임시 이름(브랜드 계정)으로 보이면, 다음 단계에서 그 계정을 쓰세요.
2. 그 계정으로 [takeout.google.com](https://takeout.google.com)에서 **YouTube 및 YouTube Music**만 골라 내보내세요. 옵션에서 **시청 기록**만 HTML 형식으로 선택하면 돼요.
3. zip을 풀고 `시청 기록.html`을 꺼내요. 영어 계정이면 `watch-history.html`이에요.
4. 페이지에 끌어다 놓으세요.

한국어와 영어로 받은 파일 모두 돼요. 100MB가 넘는 파일도 몇 초면 읽어요. Web Worker에서 조각으로 읽고, 진행률은 실제로 읽은 바이트예요.

## 실행

정적 사이트예요. ES 모듈과 워커 때문에 `index.html`을 더블클릭해서 열면 안 되고 `http://`로 열어야 해요. 저장소 루트에서:

```
cd web
python -m http.server 8080
```

그다음 <http://localhost:8080>을 열어요. GitHub Pages, Netlify 등 정적 호스팅이면 어디든 돼요. `.github/workflows/pages.yml`이 `web/`을 GitHub Pages에 올려줘요.

## 한계

- 구글이 기록한 항목만 있어요. 기록을 일시중지했거나 지운 것은 파일에 없어요.
- 날짜와 시각은 파일에 적힌 현지 시각 그대로예요.
- 한국어 파일(약 11만 건)로 확인했고, 영어 형식(미국식·영국식 날짜)은 만든 샘플 파일로 시험했어요.

## 출처

- 아이소메트릭 블록 배치와 계절 색은 [github-profile-3d-contrib](https://github.com/yoshi389111/github-profile-3d-contrib)(MIT, (c) 2021 SATO, Yoshiyuki)를 따랐어요.
- 아이콘: [Lucide](https://lucide.dev) (ISC)
- [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) 참고.

YouTube, Google과 관련이 없는 프로젝트예요. YouTube는 Google LLC의 상표예요.

## 라이선스

MIT. [LICENSE](LICENSE) 참고.
