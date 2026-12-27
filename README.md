# PADI OWD 예습·복습 연습 (padi-exam) · v1.3.0

스쿠버홀릭 제주 PADI 오픈워터 다이버(OWD) 교육생 전용 **예습·복습 연습 웹앱**입니다.
**공식 PADI 시험이 아니며**, 다이빙 공통 개념으로 새로 쓴 5단원 75문항 + **필수 수신호 22종 카드·이미지 퀴즈**로 예습·복습을 돕습니다.

- 배포 주소: `https://myounguk.github.io/padi-exam/`
- 제작: 스포츠산업연구소 / 스쿠버홀릭 제주

## 보안 구조 (문항 원문 0글자)

| 위치 | 내용 |
| --- | --- |
| 공개 GitHub 저장소(이 저장소) | 앱 코드 + 수신호 22종 자체 제작 일러스트(`assets/signals/`). **연습 문항·정답·해설·PIN 0글자** |
| 비공개 Google Sheets `PADI_OWD_연습시험_관리` | `문항` 탭 75행 · `설정` 탭 (소유자 1명 전용, 공유 없음) |
| Google Apps Script 웹 앱 | `설정.enabled` / `studentPin` 확인 후 `active=TRUE` 문항만 JSON으로 응답 |
| 서비스워커 `sw.js` | API 요청(`script.google.com` / `googleusercontent.com` / `?action=`)은 **Network Only** (`cache: 'no-store'`), 캐시 저장 안 함 |
| 브라우저 저장소 | `localStorage` · `sessionStorage` · IndexedDB **사용 안 함**. 문항은 메모리 변수에만 보관 |
| 복사 방지 보조 | 문항 영역 `user-select: none` + 우클릭·복사·끌기 억제 (완전 차단은 아님) |

관리자가 `전체 공개 OFF`로 바꾸면 학생 기기는 **다음 조회부터 바로** 문제가 사라집니다.

## 앱 기능

- **단원별 연습** — 5개 단원 칩, 보기 선택 즉시 채점 + 해설 + 진행률, 단원별 결과 요약
- **종합 모의고사** — 25문항 랜덤(단원별 5문항 · 25분) / 50문항 전체(단원별 10문항 · 50분), 타이머(0이 되면 자동 제출), 문항 번호 이동, 최종 점수·단원별 정답률·오답 다시 보기·결과 복사
- **수신호** *(v1.1.0 신규, v1.2.0 22종 확장, v1.3.0 다이버 캐릭터 통일 일러스트, 서버 공개 여부와 상관없이 항상 열림)* — 필수 수신호 22종 자체 제작 AI 일러스트 카드(22종 전부 같은 친근한 다이버 캐릭터가 상반신으로 직접 수신호를 보여 주는 통일 일러스트 · 분류 필터 전체 22 / 기본·이동 11 / 공기·안전 8 / 수면 3, 사용 상황·대처 요령, 누르면 크게 보기) + 이미지 4지선다 퀴즈(22종 중 10문항 랜덤 또는 전체 22종 도전, 즉시 채점·해설·점수 요약·다시 풀기)
- **학생 PIN 화면** — 서버가 `pinRequired: true`를 주면 PIN 입력 화면 표시, 틀리면 거부
- **🔐 관리자** (화면 맨 아래) — 관리자 PIN으로 `전체 공개 ON/OFF`, `학생 PIN 변경/해제`, `새로고침`, 비공개 시트 링크
- PWA 매니페스트 + 서비스워커(앱 껍데기만 오프라인 캐시)

## 파일 구성

```
index.html          화면 뼈대
style.css           딥 오션 블루 디자인 (모바일 390×844 최적화 · PC 반응형)
app.js              앱 로직 (문항은 메모리에만)
config.js           apiUrl · sheetUrl (문항·PIN 없음)
sw.js               서비스워커 (padi-exam-v1.3.0, API 캐시 금지 · 수신호 22종 프리캐시)
manifest.json       PWA 매니페스트
icons/              앱 아이콘
assets/signals/     수신호 22종 자체 제작 일러스트 (600×600 WebP, 01-ok ~ 22-surface-ok-two)
tools/validate.py   저장소 내 문항 원문 0건 · 수신호 자산 검증 스크립트
```

## 최초 연결 (관리자 1회)

1. 비공개 스프레드시트 `PADI_OWD_연습시험_관리` 열기 (주소는 `config.js`의 `sheetUrl`)
2. 스프레드시트 → **확장 프로그램 → Apps Script** → `downloads/padi-exam-sheets-Code.txt` 전체를 붙여넣고 저장
3. ⚙ 프로젝트 설정 → **스크립트 속성** → `ADMIN_PIN` = 관리자 PIN (6자 이상 권장, 코드·시트·GitHub에 적지 않음)
4. **배포 → 새 배포 → 웹 앱** · 다음 사용자로 실행: `나` · 액세스 권한: `모든 사용자` → 배포 → 권한 허용
5. 나온 웹 앱 URL(`https://script.google.com/macros/s/.../exec`)을 `config.js`의 `apiUrl`에 넣고 커밋·푸시
6. 주소창에 `<웹 앱 URL>?action=status` → `{"ok":true,"enabled":true,...}` 확인

## 설정 탭

| key | 설명 |
| --- | --- |
| `enabled` | `TRUE` 공개 / `FALSE` 전체 숨김 |
| `notice` | 학생 화면 상단 안내 문구 |
| `studentPin` | 빈칸 = PIN 없이 열람 · 값 입력 시 학생 PIN 잠금 (`영문·숫자 4~12자`) |
| `adminPin` | 비워 둠 — 실제 값은 Apps Script 속성 `ADMIN_PIN`에만 |
| `sheetUrl` | 비공개 시트 주소 |

## 문항 탭

`id | unit | difficulty | question | choice1 | choice2 | choice3 | choice4 | answerIndex | explanation | active`

- `answerIndex`는 `1~4` (보기 번호)
- `active`가 `TRUE`인 행만 학생에게 내려갑니다. 잠시 쉬게 하려면 `FALSE`.
- 문항을 고치면 저장만 하면 다음 조회부터 바로 반영됩니다. **공개 저장소에는 절대 올리지 않습니다.**

## 검증

```
python3 tools/validate.py
```

`data/` 등 저장소 어디에도 문항 원문이 없음을 확인합니다.
