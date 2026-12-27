/* ==========================================================================
 * PADI OWD 예습·복습 연습 — 스쿠버홀릭 제주 (v1.2.0)
 * - 문항 원문·정답·해설은 비공개 Google Sheets + Apps Script에서 실시간으로만 받습니다.
 * - 문항은 오직 메모리 변수(state.liveQuestions)에만 보관합니다.
 *   localStorage / sessionStorage / IndexedDB 에 아무것도 저장하지 않습니다.
 * - 수신호 22종 카드·이미지 퀴즈는 100% 자체 제작 일러스트·자체 설명(다이빙 공통 표준 개념)이라
 *   공개 저장소에 함께 들어갑니다. (연습 문제 75문항은 여전히 비공개 서버 전용)
 * - 100% 자체 신규 출제(다이빙 공통 개념) · 공식 PADI 시험 아님.
 * ========================================================================== */
(function () {
  'use strict';

  var UNIT_SHORT = { '1': '수중 물리', '2': '장비·수신호', '3': '환경·생물', '4': '호흡·감압', '5': '계획·비상' };
  var PASS_LINE = 75;

  /* 필수 다이빙 수신호 22종 — 100% 자체 제작 AI 일러스트 + 자체 설명 (공식 도표 복제 아님)
   * cat: basic(기본·이동) | safety(공기·안전) | surface(수면) */
  var SIGNAL_FILTERS = [
    { key: 'all', label: '전체' },
    { key: 'basic', label: '기본·이동' },
    { key: 'safety', label: '공기·안전' },
    { key: 'surface', label: '수면' }
  ];
  var SIGNAL_QUIZ_DEFAULT = 10;
  var SIGNALS = [
    {
      id: 'ok', num: '01', cat: 'basic', img: 'assets/signals/01-ok.webp',
      ko: 'OK · 괜찮아요', en: 'OK / I\'m OK',
      when: '강사·버디가 "괜찮아요?" 하고 묻거나 내가 괜찮다고 알릴 때',
      tip: '같은 OK 사인으로 답합니다. 수면에서는 머리 위로 두 팔을 올려 OK를 만들고, 버디가 보이지 않으면 먼저 찾아가 확인합니다.'
    },
    {
      id: 'up', num: '02', cat: 'basic', img: 'assets/signals/02-up.webp',
      ko: '상승 · 올라가요', en: 'Ascend / Going up',
      when: '더 얕은 수심으로 올라가자고 알릴 때',
      tip: '호흡을 참지 말고 분당 18m보다 천천히 상승합니다. 버디와 눈을 맞추고 5m에서 3분 안전정지를 한 뒤 수면으로 올라갑니다.'
    },
    {
      id: 'down', num: '03', cat: 'basic', img: 'assets/signals/03-down.webp',
      ko: '하강 · 내려가요', en: 'Descend / Going down',
      when: '더 깊은 수심으로 내려가자고 알릴 때',
      tip: '부력을 풀고 천천히 내려가며, 귀가 아프면 멈추고 압력 평형을 합니다. 버디와 같은 수심을 유지하고 바닥·산호와 거리를 둡니다.'
    },
    {
      id: 'stop', num: '04', cat: 'basic', img: 'assets/signals/04-stop.webp',
      ko: '정지 · 멈춰요', en: 'Stop',
      when: '위험이 있거나 더 가면 안 될 때 멈추라고 알릴 때',
      tip: '그 자리에서 바로 멈추고 호흡을 유지합니다. 신호를 보낸 사람의 다음 손짓을 눈으로 확인할 때까지 움직이지 않습니다.'
    },
    {
      id: 'problem', num: '05', cat: 'safety', img: 'assets/signals/05-problem.webp',
      ko: '문제 있음 · 이상해요', en: 'Something is wrong',
      when: '장비·귀·수심 등 뭔가 이상하다고 느낄 때',
      tip: '바로 버디 곁으로 가서 손짓으로 원인을 확인합니다. 공기나 장비 문제라면 호흡을 나누거나 상승하고, 해결되지 않으면 다이빙을 끝냅니다.'
    },
    {
      id: 'slow', num: '06', cat: 'basic', img: 'assets/signals/06-slow.webp',
      ko: '천천히 · 진정해요', en: 'Slow down / Take it easy',
      when: '너무 빠르거나 흥분했을 때 속도를 줄이라고 알릴 때',
      tip: '호흡을 길고 느리게 내쉬며 움직임을 줄입니다. 버디와 눈을 맞추고 서로 가까이 붙어 천천히 함께 움직입니다.'
    },
    {
      id: 'out-of-air', num: '07', cat: 'safety', img: 'assets/signals/07-out-of-air.webp',
      ko: '공기 없음', en: 'Out of air',
      when: '내 공기가 거의 떨어졌을 때 보내는 긴급 신호',
      tip: '바로 가까운 버디에게 다가가 예비 호흡기(옥토퍼스)를 받거나 건넵니다. 서로 눈을 보며 호흡을 나누고 함께 천천히 상승합니다.'
    },
    {
      id: 'level', num: '08', cat: 'basic', img: 'assets/signals/08-level.webp',
      ko: '이 수심 유지', en: 'Stay at this depth / Level off',
      when: '지금 수심을 그대로 유지하자고 할 때 (안전정지·수중 촬영 등)',
      tip: '지금 수심에서 벗어나지 않게 부력을 유지합니다. 수심계와 버디를 계속 확인하고, 안전정지 중이면 남은 시간을 채웁니다.'
    },
    {
      id: 'look', num: '09', cat: 'basic', img: 'assets/signals/09-look.webp',
      ko: '이쪽 보기 · 주목', en: 'Look / Watch me',
      when: '내가 가리키는 쪽이나 대상을 함께 보자고 할 때',
      tip: '손가락이 가리키는 방향을 눈으로 따라가 확인합니다. 고개를 돌리기 전에 호흡과 부력이 유지되는지 먼저 챙깁니다.'
    },
    {
      id: 'buddy-up', num: '10', cat: 'basic', img: 'assets/signals/10-buddy-up.webp',
      ko: '함께 · 모이기', en: 'Buddy up / Stay together',
      when: '버디와 가까이 붙어 함께 움직이자고 할 때',
      tip: '즉시 버디 곁으로 가서 팔이 닿을 거리에 두고 같은 수심과 방향을 유지합니다. 서로 자주 눈을 맞춰 확인합니다.'
    },
    {
      id: 'boat', num: '11', cat: 'basic', img: 'assets/signals/11-boat.webp',
      ko: '보트 · 배로 가요', en: 'Boat',
      when: '배로 돌아가자고 알리거나 보트가 있는 방향을 가리킬 때',
      tip: '버디와 함께 천천히 상승해 수면에서 배 쪽을 확인합니다. 수면에서는 주변 보트와 배의 소리를 살피고 서로 붙어 이동합니다.'
    },
    {
      id: 'breathe', num: '12', cat: 'safety', img: 'assets/signals/12-breathe.webp',
      ko: '호흡하세요', en: 'Breathe / Keep breathing',
      when: '호흡을 참고 있거나 숨이 가쁠 때 천천히 호흡하라고 알릴 때',
      tip: '조절기를 물고 숨을 참지 않은 채 길게 내쉽니다. 버디와 눈을 맞추고 호흡이 편안해질 때까지 천천히 함께 움직입니다.'
    },
    {
      id: 'come-here', num: '13', cat: 'basic', img: 'assets/signals/13-come-here.webp',
      ko: '이리 오세요', en: 'Come here',
      when: '버디나 다른 다이버를 내 곁으로 부를 때',
      tip: '손짓을 보낸 사람에게 천천히 다가가 눈을 맞춥니다. 부력과 남은 공기를 확인하고 주변 산호나 바닥과 부딪히지 않게 조심합니다.'
    },
    {
      id: 'danger', num: '14', cat: 'safety', img: 'assets/signals/14-danger.webp',
      ko: '위험', en: 'Danger',
      when: '앞쪽에 위험한 것이 있거나 가까이 가면 안 된다고 알릴 때',
      tip: '그 자리에서 멈추고 신호를 보낸 사람이 가리키는 곳을 확인합니다. 위험이 사라질 때까지 거리를 두고 버디와 함께 우회합니다.'
    },
    {
      id: 'distress', num: '15', cat: 'surface', img: 'assets/signals/15-distress.webp',
      ko: '수면 구조신호 · 도와주세요', en: 'Distress / Help',
      when: '수면에서 도움이 필요할 때 팔을 머리 위로 크게 흔드는 긴급 신호',
      tip: '배 위나 주변 다이버가 보이도록 팔을 크게 흔들고, 할 수 있으면 보조 부력으로 수면에 머뭅니다. 구조자가 오면 지시에 따라 함께 움직입니다.'
    },
    {
      id: 'ear', num: '16', cat: 'safety', img: 'assets/signals/16-ear.webp',
      ko: '귀가 아픕니다', en: 'Ear / Equalize',
      when: '하강 중 귀가 아프거나 압력 평형이 안 될 때',
      tip: '하강을 멈추고 조금 올라가서 코를 막고 숨을 불어넣는 평형을 시도합니다. 통증이 계속되면 더 깊이 내려가지 말고 버디와 함께 얕은 곳으로 올라갑니다.'
    },
    {
      id: 'hold-hands', num: '17', cat: 'basic', img: 'assets/signals/17-hold-hands.webp',
      ko: '손을 잡으세요 · 붙으세요', en: 'Hold hands / Stay close',
      when: '시야가 나쁘거나 서로 가까이 붙어 있어야 할 때',
      tip: '바로 버디의 손을 잡거나 팔이 닿을 거리로 붙습니다. 같은 수심과 방향을 유지하고 놓치지 않도록 서로 자주 눈을 맞춥니다.'
    },
    {
      id: 'how-much-air', num: '18', cat: 'safety', img: 'assets/signals/18-how-much-air.webp',
      ko: '공기가 얼마나 있나요?', en: 'How much air?',
      when: '버디의 남은 공기량을 확인할 때',
      tip: '수압계를 보여 주고 남은 공기량을 손가락으로 답합니다. 50바(Bar) 이하이면 남은 공기가 적음을 알리고 버디와 함께 상승을 준비합니다.'
    },
    {
      id: 'cold', num: '19', cat: 'safety', img: 'assets/signals/19-cold.webp',
      ko: '춥습니다', en: 'Cold',
      when: '몸이 떨리거나 수온이 낮아 춥다고 알릴 때',
      tip: '버디에게 알리고 움직임을 줄여 체온을 아낍니다. 떨림이 멈추지 않으면 무리하지 말고 안전하게 다이빙을 마치며 상승합니다.'
    },
    {
      id: 'low-on-air', num: '20', cat: 'safety', img: 'assets/signals/20-low-on-air.webp',
      ko: '공기 부족 · 남은 공기가 적어요', en: 'Low on air',
      when: '남은 공기가 적어 상승을 준비해야 할 때',
      tip: '버디에게 알리고 천천히 상승합니다. 50바(Bar)를 남기기 전에 상승을 시작하고, 버디와 함께 5m 안전정지를 한 뒤 수면으로 올라갑니다.'
    },
    {
      id: 'surface-ok-one', num: '21', cat: 'surface', img: 'assets/signals/21-surface-ok-one.webp',
      ko: '수면 OK · 한 손', en: 'Surface OK - One hand',
      when: '수면에서 한 손으로 괜찮다고 알릴 때',
      tip: '머리 위로 팔을 아치형으로 올려 손끝을 머리에 댑니다. 같은 신호로 답하고, 버디가 보이지 않으면 먼저 찾아가 확인합니다.'
    },
    {
      id: 'surface-ok-two', num: '22', cat: 'surface', img: 'assets/signals/22-surface-ok-two.webp',
      ko: '수면 OK · 두 손', en: 'Surface OK - Two hands',
      when: '수면에서 양팔로 크게 OK를 만들며 괜찮다고 알릴 때',
      tip: '두 팔을 머리 위로 크게 올려 손끝을 맞대고 원을 만듭니다. 멀리서도 잘 보이므로 배 위나 먼 곳의 버디에게 답할 때 씁니다.'
    }
  ];

  var state = {
    view: 'practice',              // 'practice' | 'exam' | 'signals'
    signals: { sub: 'cards', filter: 'all', quiz: null },   // sub: 'cards' | 'quiz' · 모두 메모리 전용 (저장 금지)
    liveStatus: 'idle',            // idle | loading | ready | off | pin | error | unconfigured
    liveError: '',
    notice: '',
    liveQuestions: [],             // ★ 메모리 전용 (저장 금지)
    studentPin: '',                // ★ 메모리 전용
    pinInput: '',
    pinError: false,
    practice: { unitIdx: 0, index: 0, answers: [], revealed: [], showSummary: false },
    examMode: 25,
    exam: null,
    admin: { open: false, pin: '', newPin: '', busy: false, msg: '', msgType: '', enabled: null, pinSet: null }
  };

  var fetchSeq = 0;
  var timerHandle = null;
  var toastHandle = null;

  /* ------------------------------------------------------------------ */
  /* helpers                                                             */
  /* ------------------------------------------------------------------ */

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function pad2(n) { return n < 10 ? '0' + n : '' + n; }

  function fmtTime(sec) {
    sec = Math.max(0, Math.floor(sec));
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    return pad2(m) + ':' + pad2(s);
  }

  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function apiUrl() {
    var cfg = window.PADI_EXAM_CONFIG || {};
    return String(cfg.apiUrl || '').trim();
  }

  function sheetUrl() {
    var cfg = window.PADI_EXAM_CONFIG || {};
    return String(cfg.sheetUrl || '').trim();
  }

  function showToast(text) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = text;
    el.classList.add('is-show');
    if (toastHandle) clearTimeout(toastHandle);
    toastHandle = setTimeout(function () { el.classList.remove('is-show'); }, 2200);
  }

  /* ------------------------------------------------------------------ */
  /* 비공개 서버 연결 (메모리 전용)                                        */
  /* ------------------------------------------------------------------ */

  function parseUnit(full) {
    var s = String(full || '').trim();
    var m = /^단원\s*(\d+)\s*·\s*(.+)$/.exec(s);
    if (m) return { num: m[1], name: m[2].trim(), full: s };
    return { num: '', name: s, full: s };
  }

  function normalizeQuestions(raw) {
    var out = [];
    if (!Array.isArray(raw)) return out;
    for (var i = 0; i < raw.length; i++) {
      var r = raw[i];
      if (!r || typeof r !== 'object') continue;
      var choices = Array.isArray(r.choices) ? r.choices.slice(0, 4).map(function (x) { return String(x == null ? '' : x); }) : [];
      if (choices.length !== 4) continue;
      var ai = Number(r.answerIndex);
      if (!(ai >= 1 && ai <= 4) || Math.floor(ai) !== ai) continue;
      var question = String(r.question == null ? '' : r.question).trim();
      if (!question) continue;
      out.push({
        id: String(r.id || ''),
        unit: String(r.unit || '').trim(),
        difficulty: String(r.difficulty || '').trim(),
        question: question,
        choices: choices,
        answerIndex: ai,
        explanation: String(r.explanation == null ? '' : r.explanation).trim()
      });
    }
    return out;
  }

  // 서버가 내려준 문항을 단원 순서대로 묶는다.
  function units() {
    var out = [];
    var byKey = {};
    for (var i = 0; i < state.liveQuestions.length; i++) {
      var q = state.liveQuestions[i];
      var key = q.unit || '기타';
      if (!byKey[key]) {
        var pu = parseUnit(key);
        byKey[key] = { key: key, num: pu.num, name: pu.name, full: pu.full, short: UNIT_SHORT[pu.num] || pu.name.slice(0, 10), questions: [] };
        out.push(byKey[key]);
      }
      byKey[key].questions.push(q);
    }
    out.sort(function (a, b) {
      var na = a.num ? parseInt(a.num, 10) : 999; var nb = b.num ? parseInt(b.num, 10) : 999;
      return na - nb;
    });
    return out;
  }

  function unitList(idx) {
    var us = units();
    if (!us.length) return [];
    if (idx < 0 || idx >= us.length) idx = 0;
    return us[idx].questions;
  }

  function clearLiveQuestions() {
    state.liveQuestions = [];
  }

  // 문항·공개 상태를 비공개 서버에서 실시간 재조회 — 캐시 금지(cache: 'no-store')
  function loadContent(opts) {
    opts = opts || {};
    var api = apiUrl();
    var seq = ++fetchSeq;
    clearLiveQuestions();
    state.liveError = '';
    state.notice = '';
    if (!opts.keepPinError) state.pinError = false;
    if (!api) {
      state.liveStatus = 'unconfigured';
      render();
      return;
    }
    state.liveStatus = 'loading';
    render();

    var url = api + (api.indexOf('?') >= 0 ? '&' : '?') + 'action=content';
    if (state.studentPin) url += '&pin=' + encodeURIComponent(state.studentPin);
    fetch(url, { method: 'GET', cache: 'no-store', redirect: 'follow', credentials: 'omit' })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (data) {
        if (seq !== fetchSeq) return;
        if (!data || data.ok !== true) throw new Error((data && (data.message || data.error)) || '응답 형식 오류');
        state.notice = String(data.notice || '');
        state.admin.enabled = !!data.enabled;
        if (!data.enabled) {
          clearLiveQuestions();
          state.liveStatus = 'off';
          state.studentPin = '';
          state.pinError = false;
        } else if (data.pinRequired) {
          clearLiveQuestions();
          state.liveStatus = 'pin';
          state.admin.pinSet = true;
          if (opts.keepPinError) { state.pinError = true; state.studentPin = ''; }
        } else {
          state.liveQuestions = normalizeQuestions(data.questions);
          state.liveStatus = 'ready';
          state.pinError = false;
          state.admin.pinSet = false;
          resetPractice(state.practice.unitIdx);
          state.exam = null;
        }
        render();
      })
      .catch(function (err) {
        if (seq !== fetchSeq) return;
        clearLiveQuestions();
        state.liveStatus = 'error';
        state.liveError = String(err && err.message ? err.message : err);
        render();
      });
  }

  function submitStudentPin() {
    var v = String(state.pinInput || '').trim();
    if (!v) {
      state.pinError = true;
      state.pinInput = '';
      render();
      return;
    }
    state.studentPin = v;
    state.pinInput = '';
    loadContent({ keepPinError: true });
  }

  /* ------------------------------------------------------------------ */
  /* 단원별 연습                                                          */
  /* ------------------------------------------------------------------ */

  function resetPractice(unitIdx) {
    var us = units();
    var idx = (typeof unitIdx === 'number' && unitIdx >= 0 && unitIdx < us.length) ? unitIdx : 0;
    var n = us.length ? us[idx].questions.length : 0;
    var answers = [], revealed = [];
    for (var i = 0; i < n; i++) { answers.push(null); revealed.push(false); }
    state.practice = { unitIdx: idx, index: 0, answers: answers, revealed: revealed, showSummary: false };
  }

  function practiceCounts() {
    var list = unitList(state.practice.unitIdx);
    var p = state.practice;
    var answered = 0, correct = 0;
    for (var i = 0; i < list.length; i++) {
      if (p.revealed[i]) {
        answered++;
        if (p.answers[i] === list[i].answerIndex) correct++;
      }
    }
    return { total: list.length, answered: answered, correct: correct };
  }

  function answerPractice(opt) {
    var p = state.practice;
    var list = unitList(p.unitIdx);
    if (!list.length || p.index < 0 || p.index >= list.length) return;
    if (p.revealed[p.index]) return;
    p.answers[p.index] = opt;
    p.revealed[p.index] = true;
    p.showSummary = false;
    render();
  }

  function practiceNext() {
    var p = state.practice;
    var list = unitList(p.unitIdx);
    if (!list.length) return;
    if (p.index === list.length - 1) {
      if (p.revealed[p.index]) { p.showSummary = true; render(); window.scrollTo(0, 0); }
      return;
    }
    p.index++;
    render();
    window.scrollTo(0, 0);
  }

  function practicePrev() {
    var p = state.practice;
    if (p.index > 0) { p.index--; p.showSummary = false; render(); window.scrollTo(0, 0); }
  }

  function practiceReviewWrong() {
    var p = state.practice;
    var list = unitList(p.unitIdx);
    for (var i = 0; i < list.length; i++) {
      if (p.answers[i] !== list[i].answerIndex) { p.index = i; p.showSummary = false; render(); window.scrollTo(0, 0); return; }
    }
  }

  /* ------------------------------------------------------------------ */
  /* 종합 모의고사                                                        */
  /* ------------------------------------------------------------------ */

  function countAnswered(ex) {
    var n = 0;
    for (var i = 0; i < ex.items.length; i++) if (ex.answers[i]) n++;
    return n;
  }

  function startExam() {
    var us = units();
    var mode = state.examMode === 50 ? 50 : 25;
    var perUnit = mode === 50 ? 10 : 5;
    var picked = [];
    for (var u = 0; u < us.length; u++) {
      var pool = shuffle(us[u].questions);
      for (var k = 0; k < pool.length && k < perUnit; k++) picked.push(pool[k]);
    }
    picked = shuffle(picked);
    if (!picked.length) return;
    var totalSec = mode * 60;
    var answers = [];
    for (var i = 0; i < picked.length; i++) answers.push(null);
    state.exam = {
      mode: mode,
      items: picked,
      answers: answers,
      index: 0,
      totalSec: totalSec,
      deadline: Date.now() + totalSec * 1000,
      submitted: false,
      result: null,
      showWrong: false
    };
    render();
    window.scrollTo(0, 0);
  }

  function answerExam(opt) {
    var ex = state.exam;
    if (!ex || ex.submitted) return;
    ex.answers[ex.index] = opt;
    render();
  }

  function examGoto(i) {
    var ex = state.exam;
    if (!ex || ex.submitted) return;
    if (i >= 0 && i < ex.items.length) { ex.index = i; render(); window.scrollTo(0, 0); }
  }

  function computeResult(ex) {
    var total = ex.items.length, correct = 0, wrong = [], byUnit = {};
    for (var i = 0; i < total; i++) {
      var q = ex.items[i];
      if (!byUnit[q.unit]) byUnit[q.unit] = { total: 0, correct: 0 };
      byUnit[q.unit].total++;
      if (ex.answers[i] === q.answerIndex) { correct++; byUnit[q.unit].correct++; }
      else wrong.push(i);
    }
    var rem = Math.max(0, Math.ceil((ex.deadline - Date.now()) / 1000));
    var elapsed = Math.max(0, Math.min(ex.totalSec, ex.totalSec - rem));
    return {
      total: total,
      correct: correct,
      percent: total ? Math.round(correct * 100 / total) : 0,
      wrong: wrong,
      byUnit: byUnit,
      elapsedSec: elapsed
    };
  }

  function submitExam(auto) {
    var ex = state.exam;
    if (!ex || ex.submitted) return;
    ex.submitted = true;
    ex.showWrong = false;
    ex.result = computeResult(ex);
    closeModal();
    render();
    window.scrollTo(0, 0);
    if (auto) showToast('시간이 끝나 자동으로 제출했습니다.');
  }

  function requestSubmitExam() {
    var ex = state.exam;
    if (!ex || ex.submitted) return;
    var unanswered = ex.items.length - countAnswered(ex);
    if (unanswered > 0) {
      openModal('<div class="modal-card" data-testid="submit-modal"><h3>모의고사를 제출할까요?</h3>' +
        '<p>아직 풀지 않은 문항이 ' + unanswered + '개 있습니다. 제출하면 점수를 계산하며 다시 고칠 수 없습니다.</p>' +
        '<div class="btn-row">' +
          '<button type="button" class="btn btn-ghost" data-action="modal-cancel" data-testid="modal-cancel">계속 풀기</button>' +
          '<button type="button" class="btn btn-primary" data-action="modal-confirm-submit" data-testid="modal-confirm-submit">제출하기</button>' +
        '</div></div>');
    } else {
      submitExam(false);
    }
  }

  function buildResultText(ex) {
    var r = ex.result;
    var lines = [];
    lines.push('[PADI OWD 예습·복습 연습 — 종합 모의고사 ' + r.total + '문항]');
    lines.push('점수: ' + r.correct + ' / ' + r.total + ' (' + r.percent + '%)');
    lines.push((r.percent >= PASS_LINE ? '기준 75% 이상 · 합격권' : '기준 75% 미만 · 다시 복습해 보세요') + ' · 걸린 시간 ' + fmtTime(r.elapsedSec));
    var us = units();
    for (var i = 0; i < us.length; i++) {
      var s = r.byUnit[us[i].full];
      if (!s) continue;
      lines.push('- ' + us[i].full + ': ' + s.correct + '/' + s.total + ' (' + Math.round(s.correct * 100 / s.total) + '%)');
    }
    if (r.wrong.length) {
      var nums = [];
      for (var w = 0; w < r.wrong.length; w++) nums.push(r.wrong[w] + 1);
      lines.push('틀린 문항 번호: ' + nums.join(', '));
    } else {
      lines.push('틀린 문항 없음');
    }
    lines.push('※ 공식 PADI 시험 아님 · 예습·복습용');
    return lines.join('\n');
  }

  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    showToast(ok ? '결과를 복사했습니다.' : '복사가 차단되었습니다. 직접 선택해 복사해 주세요.');
  }

  function copyResult() {
    var ex = state.exam;
    if (!ex || !ex.result) return;
    var text = buildResultText(ex);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { showToast('결과를 복사했습니다.'); }, function () { fallbackCopy(text); });
    } else {
      fallbackCopy(text);
    }
  }

  /* ---------- 타이머 ---------- */

  function tickTimer() {
    var ex = state.exam;
    if (!ex || ex.submitted) { stopTimer(); return; }
    var rem = Math.max(0, Math.ceil((ex.deadline - Date.now()) / 1000));
    var el = document.getElementById('exam-timer');
    if (el) {
      el.textContent = fmtTime(rem);
      if (rem <= 60) el.classList.add('is-low'); else el.classList.remove('is-low');
    }
    if (rem <= 0 && !ex.submitted) submitExam(true);
  }

  function stopTimer() {
    if (timerHandle) { clearInterval(timerHandle); timerHandle = null; }
  }

  function syncTimer() {
    var ex = state.exam;
    if (ex && !ex.submitted) {
      if (!timerHandle) timerHandle = setInterval(tickTimer, 250);
      tickTimer();
    } else {
      stopTimer();
    }
  }

  /* ------------------------------------------------------------------ */
  /* 관리자 (전체 공개 ON/OFF · 학생 PIN 변경/해제)                         */
  /* ------------------------------------------------------------------ */

  function adminEffectiveEnabled() {
    if (state.admin.enabled !== null) return state.admin.enabled;
    if (state.liveStatus === 'ready' || state.liveStatus === 'pin') return true;
    if (state.liveStatus === 'off') return false;
    return null;
  }

  function adminEffectivePinSet() {
    if (state.admin.pinSet !== null) return state.admin.pinSet;
    if (state.liveStatus === 'pin') return true;
    if (state.liveStatus === 'ready') return false;
    return null;
  }

  function adminPost(payload) {
    var api = apiUrl();
    return fetch(api, {
      method: 'POST',
      // Apps Script는 OPTIONS(preflight)를 지원하지 않으므로 JSON을 text/plain 본문으로 보낸다
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
      cache: 'no-store',
      redirect: 'follow',
      credentials: 'omit'
    }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    });
  }

  function handleAdminError(data, fallback) {
    state.admin.busy = false;
    if (data && data.error === 'unauthorized') {
      state.admin.pin = '';
      state.admin.msg = '관리자 PIN이 올바르지 않습니다.';
      state.admin.msgType = 'error';
    } else if (data && data.error === 'admin_not_configured') {
      state.admin.msg = '서버에 ADMIN_PIN이 아직 등록되지 않았습니다. Apps Script 프로젝트 속성을 확인해 주세요.';
      state.admin.msgType = 'error';
    } else if (data && data.error === 'invalid_pin') {
      state.admin.msg = data.message || '학생 PIN 형식이 올바르지 않습니다.';
      state.admin.msgType = 'error';
    } else {
      state.admin.msg = fallback + ': ' + ((data && (data.message || data.error)) || '알 수 없는 오류');
      state.admin.msgType = 'error';
    }
    render();
  }

  function adminRefreshStatus() {
    var api = apiUrl();
    if (!api) { render(); return; }
    state.admin.busy = true;
    state.admin.msg = '서버 상태를 확인하는 중…';
    state.admin.msgType = '';
    render();
    var url = api + (api.indexOf('?') >= 0 ? '&' : '?') + 'action=status&_=' + Date.now();
    fetch(url, { method: 'GET', cache: 'no-store', redirect: 'follow', credentials: 'omit' })
      .then(function (res) { if (!res.ok) throw new Error('HTTP ' + res.status); return res.json(); })
      .then(function (data) {
        state.admin.busy = false;
        if (data && data.ok) {
          state.admin.enabled = !!data.enabled;
          state.admin.pinSet = !!data.pinSet;
          state.admin.msg = '서버 상태를 확인했습니다. (v' + (data.version || '-') + ')';
          state.admin.msgType = 'ok';
        } else {
          state.admin.msg = '상태를 확인하지 못했습니다.';
          state.admin.msgType = 'error';
        }
        render();
      })
      .catch(function () {
        state.admin.busy = false;
        state.admin.msg = '서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.';
        state.admin.msgType = 'error';
        render();
      });
  }

  function adminToggleEnabled() {
    var api = apiUrl();
    if (!api) return;
    if (!state.admin.pin) {
      state.admin.msg = '관리자 PIN을 입력해 주세요.';
      state.admin.msgType = 'error';
      render();
      return;
    }
    if (state.admin.busy) return;
    var desired = !(adminEffectiveEnabled() === true);
    state.admin.busy = true;
    state.admin.msg = desired ? '전체 공개 ON으로 바꾸는 중…' : '전체 공개 OFF로 바꾸는 중…';
    state.admin.msgType = '';
    render();
    adminPost({ action: 'setEnabled', adminPin: state.admin.pin, enabled: desired })
      .then(function (data) {
        if (data && data.ok) {
          state.admin.busy = false;
          state.admin.enabled = !!data.enabled;
          if (typeof data.pinSet === 'boolean') state.admin.pinSet = data.pinSet;
          state.admin.msg = state.admin.enabled
            ? '전체 공개를 ON으로 바꿨습니다.'
            : '전체 공개를 OFF로 바꿨습니다. 학생 기기에는 다음 조회부터 바로 숨겨집니다.';
          state.admin.msgType = 'ok';
          loadContent();
        } else {
          handleAdminError(data, '바꾸지 못했습니다');
        }
      })
      .catch(function () {
        state.admin.busy = false;
        state.admin.msg = '서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.';
        state.admin.msgType = 'error';
        render();
      });
  }

  function adminSetPin(clear) {
    var api = apiUrl();
    if (!api) return;
    if (!state.admin.pin) {
      state.admin.msg = '관리자 PIN을 입력해 주세요.';
      state.admin.msgType = 'error';
      render();
      return;
    }
    if (state.admin.busy) return;
    var pinVal = clear ? '' : String(state.admin.newPin || '').trim();
    if (!clear && !/^[A-Za-z0-9]{4,12}$/.test(pinVal)) {
      state.admin.msg = '학생 PIN은 영문·숫자 4~12자로 정해 주세요. (해제는 아래 해제 버튼)';
      state.admin.msgType = 'error';
      render();
      return;
    }
    state.admin.busy = true;
    state.admin.msg = clear ? '학생 PIN을 해제하는 중…' : '학생 PIN을 바꾸는 중…';
    state.admin.msgType = '';
    render();
    adminPost({ action: 'setStudentPin', adminPin: state.admin.pin, pin: pinVal })
      .then(function (data) {
        if (data && data.ok) {
          state.admin.busy = false;
          state.admin.pinSet = !!data.pinSet;
          state.admin.newPin = '';
          state.admin.msg = clear
            ? '학생 PIN을 해제했습니다. 이제 PIN 없이 열람합니다.'
            : '학생 PIN을 바꿨습니다. 이제 학생은 새 PIN을 입력해야 합니다.';
          state.admin.msgType = 'ok';
          state.studentPin = '';
          state.pinInput = '';
          loadContent();
        } else {
          handleAdminError(data, '학생 PIN을 바꾸지 못했습니다');
        }
      })
      .catch(function () {
        state.admin.busy = false;
        state.admin.msg = '서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.';
        state.admin.msgType = 'error';
        render();
      });
  }

  /* ------------------------------------------------------------------ */
  /* 수신호 (자체 제작 일러스트 카드 · 이미지 퀴즈)                        */
  /* ------------------------------------------------------------------ */

  function signalById(id) {
    for (var i = 0; i < SIGNALS.length; i++) if (SIGNALS[i].id === id) return SIGNALS[i];
    return null;
  }

  function signalCatCount(key) {
    var n = 0;
    for (var i = 0; i < SIGNALS.length; i++) if (key === 'all' || SIGNALS[i].cat === key) n++;
    return n;
  }

  function startSignalQuiz(size) {
    var ids = shuffle(SIGNALS.map(function (s) { return s.id; }));
    var n = Number(size) > 0 ? Math.min(Number(size), ids.length) : SIGNALS.length;
    if (n < ids.length) ids = ids.slice(0, n);
    var options = [], answers = [], revealed = [];
    for (var i = 0; i < ids.length; i++) {
      var others = [];
      for (var j = 0; j < SIGNALS.length; j++) if (SIGNALS[j].id !== ids[i]) others.push(SIGNALS[j].id);
      var picks = shuffle(others).slice(0, 3);
      options.push(shuffle([ids[i]].concat(picks)));
      answers.push(null);
      revealed.push(false);
    }
    state.signals.sub = 'quiz';
    state.signals.quiz = { ids: ids, options: options, answers: answers, revealed: revealed, index: 0, showSummary: false };
    render();
    window.scrollTo(0, 0);
  }

  function signalQuizCounts() {
    var q = state.signals.quiz;
    var answered = 0, correct = 0;
    if (!q) return { total: 0, answered: 0, correct: 0 };
    for (var i = 0; i < q.ids.length; i++) {
      if (q.revealed[i]) {
        answered++;
        if (q.answers[i] != null && q.options[i][q.answers[i]] === q.ids[i]) correct++;
      }
    }
    return { total: q.ids.length, answered: answered, correct: correct };
  }

  function answerSignalQuiz(opt) {
    var q = state.signals.quiz;
    if (!q || q.showSummary) return;
    if (q.index < 0 || q.index >= q.ids.length) return;
    if (q.revealed[q.index]) return;
    q.answers[q.index] = opt;
    q.revealed[q.index] = true;
    render();
  }

  function signalQuizNext() {
    var q = state.signals.quiz;
    if (!q) return;
    if (q.index === q.ids.length - 1) {
      if (q.revealed[q.index]) { q.showSummary = true; render(); window.scrollTo(0, 0); }
      return;
    }
    q.index++;
    render();
    window.scrollTo(0, 0);
  }

  /* ------------------------------------------------------------------ */
  /* 렌더링                                                              */
  /* ------------------------------------------------------------------ */

  function renderStatusState() {
    var s = state.liveStatus;
    if (s === 'loading' || s === 'idle') {
      return '<section class="card state-card" data-testid="state-loading"><span class="state-icon" aria-hidden="true">🌊</span><b>연습 문제를 불러오는 중입니다.</b><p>비공개 서버에서 최신 공개 상태를 확인하고 있습니다.</p></section>';
    }
    if (s === 'unconfigured') {
      return '<section class="card state-card" data-testid="state-unconfigured"><span class="state-icon" aria-hidden="true">🔌</span><b>관리자 서버 연결 대기 중</b><p>연습 문제는 비공개 Google Sheets 서버에서 실시간으로 불러옵니다.<br>관리자가 Apps Script 주소를 연결하면 이 화면에서 바로 열람할 수 있습니다.</p></section>';
    }
    if (s === 'error') {
      return '<section class="card state-card" data-testid="state-error"><span class="state-icon" aria-hidden="true">⚠️</span><b>연습 문제를 불러오지 못했습니다.</b><p>인터넷 연결을 확인한 뒤 다시 시도해 주세요.<br><span class="small muted">' + esc(state.liveError) + '</span></p><div style="margin-top:12px"><button type="button" class="btn btn-primary btn-sm" data-action="retry-live" data-testid="retry-live">다시 시도</button></div></section>';
    }
    if (s === 'off') {
      return '<section class="card state-card" data-testid="state-off"><span class="state-icon" aria-hidden="true">🌙</span><b>현재 공개 중인 연습 문제가 없습니다.</b><p>관리자가 다시 공개하면 이 화면에서 바로 확인할 수 있습니다.</p></section>';
    }
    if (s === 'pin') {
      return '<section class="card pin-card" data-testid="state-pin">' +
        '<h2>교육생 PIN 입력</h2>' +
        '<p class="small muted" style="margin:0">관리자가 설정한 열람 PIN을 입력하면 연습 문제가 열립니다.</p>' +
        '<div class="pin-row">' +
          '<input type="password" id="student-pin-input" class="pin-input" data-testid="student-pin-input" inputmode="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="열람 PIN" aria-label="열람 PIN" value="' + esc(state.pinInput) + '">' +
          '<button type="button" class="btn btn-primary" data-action="submit-student-pin" data-testid="student-pin-submit">열람하기</button>' +
        '</div>' +
        (state.pinError ? '<div class="notice amber" style="margin:10px 0 0" data-testid="student-pin-error"><b>PIN이 올바르지 않습니다.</b> 다시 입력해 주세요.</div>' : '') +
      '</section>';
    }
    return '';
  }

  function renderPractice() {
    var us = units();
    if (!us.length) return '';
    var p = state.practice;
    if (p.unitIdx < 0 || p.unitIdx >= us.length) resetPractice(0);
    p = state.practice;
    var u = us[p.unitIdx];
    var list = u.questions;
    if (p.index < 0) p.index = 0;
    if (p.index >= list.length) p.index = 0;
    var cnt = practiceCounts();

    var html = '<div class="unit-chips" role="tablist" aria-label="단원 선택">';
    for (var i = 0; i < us.length; i++) {
      var on = i === p.unitIdx;
      html += '<button type="button" class="unit-chip' + (on ? ' is-active' : '') + '" role="tab" aria-selected="' + (on ? 'true' : 'false') + '" data-action="unit" data-unit="' + i + '" data-testid="unit-chip-' + i + '">' +
        '<span class="unit-num">' + esc(us[i].num ? '단원 ' + us[i].num : '단원') + '</span>' +
        '<span class="unit-short">' + esc(us[i].short) + '</span></button>';
    }
    html += '</div>';

    html += '<section class="view practice-view" data-testid="view-practice">';

    if (p.showSummary) {
      var wrongNos = [];
      for (var w = 0; w < list.length; w++) if (p.answers[w] !== list[w].answerIndex) wrongNos.push(w + 1);
      var pct = Math.round(cnt.correct * 100 / list.length);
      html += '<div class="card summary-card quiz-protect" data-testid="practice-summary">' +
        '<div class="summary-score" data-testid="practice-summary-score">' + cnt.correct + '<small> / ' + list.length + '</small></div>' +
        '<h3>' + esc(u.full) + ' 연습 결과</h3>' +
        '<p>' + pct + '% · ' + (wrongNos.length ? '틀린 문항: ' + wrongNos.join(', ') + '번' : '모두 맞혔습니다!') + '</p>' +
        '<div class="btn-row">' +
          (wrongNos.length ? '<button type="button" class="btn btn-primary" data-action="practice-review-wrong" data-testid="practice-review-wrong">틀린 문제 다시 보기</button>' : '') +
          '<button type="button" class="btn btn-ghost" data-action="practice-retry" data-testid="practice-retry">이 단원 다시 풀기</button>' +
          '<button type="button" class="btn btn-ghost" data-action="practice-go-exam" data-testid="practice-go-exam">종합 모의고사 보기</button>' +
        '</div></div>';
      html += '</section>';
      return html;
    }

    var q = list[p.index];
    var revealed = !!p.revealed[p.index];
    var picked = p.answers[p.index];
    var isLast = p.index === list.length - 1;
    var pctBar = list.length ? Math.round(cnt.answered * 100 / list.length) : 0;

    html += '<div class="card quiz-protect" data-testid="practice-card">' +
      '<div class="quiz-top"><span class="unit-full" data-testid="practice-unit-title">' + esc(u.full) + '</span><span class="pill">' + esc(q.difficulty || '기본') + '</span></div>' +
      '<div class="progress-row"><div class="progress"><span data-testid="practice-progress-bar" style="width:' + pctBar + '%"></span></div>' +
      '<span class="progress-text" data-testid="practice-progress">진행 ' + cnt.answered + '/' + list.length + ' · 정답 ' + cnt.correct + '</span></div>' +
      '<p class="q-text" data-testid="practice-question">' + (p.index + 1) + '. ' + esc(q.question) + '</p>' +
      '<div class="options" role="group" aria-label="보기">';
    for (var c = 0; c < 4; c++) {
      var cls = 'option';
      if (revealed) {
        if (c + 1 === q.answerIndex) cls += ' is-correct';
        else if (c + 1 === picked) cls += ' is-wrong';
        else cls += ' is-dim';
      } else if (c + 1 === picked) {
        cls += ' is-selected';
      }
      html += '<button type="button" class="' + cls + '" data-action="practice-opt" data-opt="' + c + '" data-testid="practice-option-' + c + '"' + (revealed ? ' disabled' : '') + '>' +
        '<span class="opt-num">' + (c + 1) + '</span><span class="opt-label">' + esc(q.choices[c]) + '</span></button>';
    }
    html += '</div>';

    if (revealed) {
      var ok = picked === q.answerIndex;
      html += '<div class="feedback ' + (ok ? 'is-correct' : 'is-wrong') + '" data-testid="practice-feedback">' +
        '<div class="fb-title">' + (ok ? '✓ 정답입니다!' : '✗ 아쉽네요 · 정답은 ' + q.answerIndex + '번') + '</div>' +
        '<div class="expl" data-testid="practice-explanation"><b>해설</b>' + esc(q.explanation) + '</div>' +
      '</div>';
    }

    html += '<div class="quiz-nav">' +
      '<button type="button" class="btn btn-ghost" data-action="practice-prev" data-testid="practice-prev"' + (p.index === 0 ? ' disabled' : '') + '>이전</button>' +
      '<button type="button" class="btn btn-primary" data-action="practice-next" data-testid="practice-next"' + (isLast && !revealed ? ' disabled' : '') + '>' +
        (isLast ? (revealed ? '결과 보기' : '보기를 선택하세요') : '다음 문제') + '</button>' +
    '</div>';
    html += '</div></section>';
    return html;
  }

  function renderExamSetup() {
    return '<section class="view exam-view" data-testid="view-exam">' +
      '<div class="card">' +
        '<h2 class="section-title">종합 모의고사</h2>' +
        '<p class="lead">5개 단원에서 골고루 뽑아 실제처럼 풀어 봅니다. 제출하면 점수·단원별 정답률·오답 해설을 바로 보여 줍니다.</p>' +
        '<div class="mode-grid" role="group" aria-label="문항 수 선택">' +
          '<button type="button" class="mode-card' + (state.examMode === 25 ? ' is-active' : '') + '" data-action="exam-mode" data-mode="25" aria-pressed="' + (state.examMode === 25 ? 'true' : 'false') + '" data-testid="mode-25"><strong>25문항 · 랜덤</strong><span>단원별 5문항씩 · 25분</span></button>' +
          '<button type="button" class="mode-card' + (state.examMode === 50 ? ' is-active' : '') + '" data-action="exam-mode" data-mode="50" aria-pressed="' + (state.examMode === 50 ? 'true' : 'false') + '" data-testid="mode-50"><strong>50문항 · 전체</strong><span>단원별 10문항씩 · 50분</span></button>' +
        '</div>' +
        '<button type="button" class="btn btn-primary btn-block" data-action="start-exam" data-testid="start-mock">모의고사 시작</button>' +
        '<p class="small muted" style="margin:12px 0 0">매번 새로 문제를 뽑습니다. 타이머가 0이 되면 자동으로 제출됩니다. 합격 참고선은 75%입니다.</p>' +
      '</div></section>';
  }

  function renderExamRunning() {
    var ex = state.exam;
    if (ex.index < 0) ex.index = 0;
    if (ex.index >= ex.items.length) ex.index = ex.items.length - 1;
    var q = ex.items[ex.index];
    var answered = countAnswered(ex);
    var rem = Math.max(0, Math.ceil((ex.deadline - Date.now()) / 1000));

    var html = '<section class="view exam-view" data-testid="view-exam">';
    html += '<div class="exam-bar">' +
      '<span class="timer' + (rem <= 60 ? ' is-low' : '') + '" id="exam-timer" data-testid="exam-timer">' + fmtTime(rem) + '</span>' +
      '<span class="exam-progress" data-testid="exam-progress">' + (ex.index + 1) + ' / ' + ex.items.length + ' · 답한 문항 ' + answered + '</span>' +
      '<button type="button" class="btn btn-primary btn-sm" data-action="exam-submit" data-testid="exam-submit">제출</button>' +
    '</div>';

    html += '<div class="card quiz-protect" data-testid="exam-card">' +
      '<div class="quiz-top"><span class="unit-full" data-testid="exam-unit-title">' + esc(q.unit) + '</span><span class="pill">' + esc(q.difficulty || '기본') + '</span></div>' +
      '<p class="q-text" data-testid="exam-question">' + (ex.index + 1) + '. ' + esc(q.question) + '</p>' +
      '<div class="options" role="group" aria-label="보기">';
    for (var c = 0; c < 4; c++) {
      var sel = ex.answers[ex.index] === c + 1;
      html += '<button type="button" class="option' + (sel ? ' is-selected' : '') + '" data-action="exam-opt" data-opt="' + c + '" data-testid="exam-option-' + c + '" aria-pressed="' + (sel ? 'true' : 'false') + '">' +
        '<span class="opt-num">' + (c + 1) + '</span><span class="opt-label">' + esc(q.choices[c]) + '</span></button>';
    }
    html += '</div><div class="quiz-nav">' +
      '<button type="button" class="btn btn-ghost" data-action="exam-prev" data-testid="exam-prev"' + (ex.index === 0 ? ' disabled' : '') + '>이전</button>' +
      '<button type="button" class="btn btn-primary" data-action="exam-next" data-testid="exam-next"' + (ex.index === ex.items.length - 1 ? ' disabled' : '') + '>다음</button>' +
    '</div></div>';

    html += '<div class="palette quiz-protect"><div class="palette-title">문항 번호 · 밝은 칸은 답한 문항</div><div class="pal-grid">';
    for (var i = 0; i < ex.items.length; i++) {
      var pcls = 'pal-btn' + (ex.answers[i] ? ' is-answered' : '') + (i === ex.index ? ' is-current' : '');
      html += '<button type="button" class="' + pcls + '" data-action="exam-goto" data-idx="' + i + '" data-testid="exam-palette-' + i + '" aria-label="' + (i + 1) + '번 문항으로 이동">' + (i + 1) + '</button>';
    }
    html += '</div></div>';
    html += '<button type="button" class="btn btn-primary btn-block" data-action="exam-submit" data-testid="exam-submit-bottom" style="margin-top:12px">모의고사 제출하기</button>';
    html += '</section>';
    return html;
  }

  function renderExamResult() {
    var ex = state.exam;
    var r = ex.result;
    var pass = r.percent >= PASS_LINE;
    var html = '<section class="view exam-view" data-testid="view-exam">';
    html += '<div class="card result-card" data-testid="exam-result">' +
      '<div class="result-top">' +
        '<div class="score-ring"><b data-testid="result-score">' + r.correct + '</b><span>/ ' + r.total + '</span></div>' +
        '<div>' +
          '<div class="result-percent" data-testid="result-percent">' + r.percent + '%</div>' +
          '<div class="result-grade ' + (pass ? 'is-pass' : 'is-fail') + '" data-testid="result-grade">' + (pass ? '기준 75% 이상 · 합격권' : '기준 75% 미만 · 다시 복습해요') + '</div>' +
          '<div class="small muted">걸린 시간 ' + fmtTime(r.elapsedSec) + ' · ' + (ex.mode === 50 ? '50문항 전체' : '25문항 랜덤') + '</div>' +
        '</div>' +
      '</div>';

    html += '<div class="unit-stats" data-testid="unit-stats">';
    var us = units();
    for (var i = 0; i < us.length; i++) {
      var s = r.byUnit[us[i].full];
      if (!s) continue;
      var pct = Math.round(s.correct * 100 / s.total);
      html += '<div class="unit-stat" data-testid="unit-stat-' + i + '">' +
        '<div class="unit-stat-top"><span class="unit-stat-name">' + esc(us[i].full) + '</span><span class="unit-stat-val">' + s.correct + '/' + s.total + ' · ' + pct + '%</span></div>' +
        '<div class="progress"><span style="width:' + pct + '%"></span></div>' +
      '</div>';
    }
    html += '</div>';

    html += '<div class="btn-row">' +
      '<button type="button" class="btn btn-primary" data-action="review-wrong" data-testid="review-wrong"' + (r.wrong.length ? '' : ' disabled') + '>' +
        (r.wrong.length ? (ex.showWrong ? '오답 닫기' : '오답 다시 보기 (' + r.wrong.length + ')') : '틀린 문항 없음') +
      '</button>' +
      '<button type="button" class="btn btn-ghost" data-action="copy-result" data-testid="copy-result">결과 복사</button>' +
      '<button type="button" class="btn btn-ghost" data-action="new-exam" data-testid="new-exam">새 모의고사</button>' +
    '</div>';
    html += '</div>';

    if (ex.showWrong && r.wrong.length) {
      html += '<div class="wrong-list quiz-protect" data-testid="wrong-list">';
      for (var w = 0; w < r.wrong.length; w++) {
        var idx = r.wrong[w];
        var q = ex.items[idx];
        var pk = ex.answers[idx];
        html += '<div class="card wrong-item" data-testid="wrong-item-' + w + '">' +
          '<div class="wrong-no">' + (idx + 1) + '번 · ' + esc(q.unit) + '</div>' +
          '<p class="wrong-q">' + esc(q.question) + '</p>' +
          '<div class="ans-row is-wrong"><span class="ans-tag">내 답</span>' + (pk ? (pk + '번. ' + esc(q.choices[pk - 1])) : '답하지 않음') + '</div>' +
          '<div class="ans-row is-correct"><span class="ans-tag">정답</span>' + q.answerIndex + '번. ' + esc(q.choices[q.answerIndex - 1]) + '</div>' +
          '<div class="wrong-expl"><b>해설</b> ' + esc(q.explanation) + '</div>' +
        '</div>';
      }
      html += '</div>';
    }
    html += '</section>';
    return html;
  }

  function renderExam() {
    if (!state.exam) return renderExamSetup();
    if (state.exam.submitted) return renderExamResult();
    return renderExamRunning();
  }

  /* ---------- 수신호 탭 ---------- */

  function renderSignalCards() {
    var f = state.signals.filter;
    var list = [];
    for (var k = 0; k < SIGNALS.length; k++) if (f === 'all' || SIGNALS[k].cat === f) list.push(SIGNALS[k]);
    var html = '<p class="lead">스쿠버 다이빙에서 꼭 쓰는 수신호 ' + SIGNALS.length + '종입니다. 그림을 누르면 크게 볼 수 있고, 카드마다 <b>사용 상황</b>과 <b>대처 요령</b>을 담았습니다.</p>';
    html += '<div class="signal-toolbar">' +
      '<span class="signal-count-badge" data-testid="signal-count-badge">' + SIGNALS.length + '종</span>' +
      '<div class="signal-filters" role="group" aria-label="수신호 분류">';
    for (var c = 0; c < SIGNAL_FILTERS.length; c++) {
      var fk = SIGNAL_FILTERS[c].key;
      var on = f === fk;
      html += '<button type="button" class="signal-filter' + (on ? ' is-active' : '') + '" data-action="signal-filter" data-filter="' + fk + '" data-testid="signal-filter-' + fk + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
        esc(SIGNAL_FILTERS[c].label) + ' ' + signalCatCount(fk) + '</button>';
    }
    html += '</div></div>';
    html += '<div class="signal-grid" data-testid="signal-grid">';
    for (var i = 0; i < list.length; i++) {
      var s = list[i];
      html += '<article class="card signal-card" data-testid="signal-card-' + esc(s.id) + '">' +
        '<button type="button" class="signal-img-btn" data-action="signal-zoom" data-id="' + esc(s.id) + '" data-testid="signal-zoom-' + esc(s.id) + '" aria-label="' + esc(s.ko) + ' 크게 보기">' +
          '<img class="signal-img" src="' + esc(s.img) + '" alt="수신호 ' + esc(s.ko) + '" width="600" height="600" decoding="async" data-testid="signal-img-' + esc(s.id) + '">' +
        '</button>' +
        '<div class="signal-body">' +
          '<div class="signal-title-row"><span class="signal-num">' + esc(s.num) + '</span><h3 class="signal-ko">' + esc(s.ko) + '</h3></div>' +
          '<div class="signal-en">' + esc(s.en) + '</div>' +
          '<p class="signal-line"><b>사용</b> ' + esc(s.when) + '</p>' +
          '<p class="signal-line"><b>대처</b> ' + esc(s.tip) + '</p>' +
        '</div></article>';
    }
    html += '</div>';
    return html;
  }

  function renderSignalQuiz() {
    var q = state.signals.quiz;
    if (!q) {
      return '<div class="card signal-quiz-intro" data-testid="signal-quiz-intro">' +
        '<h2 class="section-title">수신호 이미지 퀴즈</h2>' +
        '<p class="lead">수신호 ' + SIGNALS.length + '종 그림 중 무작위로 뽑은 문제를 보고 뜻을 맞혀 봅니다. 보기를 고르면 바로 채점하고 해설을 보여 줍니다.</p>' +
        '<ul class="signal-quiz-rules"><li>' + Math.min(SIGNAL_QUIZ_DEFAULT, SIGNALS.length) + '문항 · ' + SIGNALS.length + '종 중 매번 랜덤</li><li>4지선다 · 즉시 채점 + 해설</li><li>' + SIGNALS.length + '종 전체 도전 가능 · 점수 요약 · 다시 풀기</li></ul>' +
        '<button type="button" class="btn btn-primary btn-block" data-action="signal-quiz-start" data-testid="signal-quiz-start">수신호 퀴즈 시작 (' + Math.min(SIGNAL_QUIZ_DEFAULT, SIGNALS.length) + '문항)</button>' +
        '<button type="button" class="btn btn-ghost btn-block signal-quiz-all-btn" data-action="signal-quiz-start-all" data-testid="signal-quiz-start-all">전체 ' + SIGNALS.length + '종 도전</button>' +
      '</div>';
    }
    var total = q.ids.length;
    var cnt = signalQuizCounts();
    if (q.showSummary) {
      var pct = total ? Math.round(cnt.correct * 100 / total) : 0;
      var wrongHtml = '';
      for (var i = 0; i < total; i++) {
        var pk = q.answers[i];
        if (pk != null && q.options[i][pk] === q.ids[i]) continue;
        var ws = signalById(q.ids[i]);
        if (!ws) continue;
        wrongHtml += '<div class="sq-wrong" data-testid="signal-quiz-wrong-' + esc(ws.id) + '">' +
          '<img src="' + esc(ws.img) + '" alt="수신호 ' + esc(ws.ko) + '" width="52" height="52" loading="lazy">' +
          '<div><b>' + esc(ws.ko) + '</b><span>' + esc(ws.en) + '</span></div></div>';
      }
      var html = '<div class="card summary-card" data-testid="signal-quiz-summary">' +
        '<div class="summary-score" data-testid="signal-quiz-score">' + cnt.correct + '<small> / ' + total + '</small></div>' +
        '<h3>수신호 퀴즈 결과</h3>' +
        '<p data-testid="signal-quiz-summary-text">' + pct + '% · ' + (cnt.correct === total ? total + '종 수신호를 모두 맞혔습니다!' : '틀린 수신호는 카드 보기에서 다시 확인해 보세요.') + '</p>';
      if (wrongHtml) html += '<div class="sq-wrong-list" data-testid="signal-quiz-wrong-list">' + wrongHtml + '</div>';
      html += '<div class="btn-row">' +
        '<button type="button" class="btn btn-primary" data-action="signal-quiz-start" data-testid="signal-quiz-retry">다시 풀기</button>' +
        '<button type="button" class="btn btn-ghost" data-action="signal-quiz-start-all" data-testid="signal-quiz-retry-all">전체 ' + SIGNALS.length + '종 도전</button>' +
        '<button type="button" class="btn btn-ghost" data-action="signals-sub" data-sub="cards" data-testid="signal-quiz-to-cards">카드로 복습하기</button>' +
      '</div></div>';
      return html;
    }

    var idx = q.index;
    var sid = q.ids[idx];
    var s = signalById(sid);
    var revealed = !!q.revealed[idx];
    var picked = q.answers[idx];
    var correctOpt = q.options[idx].indexOf(sid);
    var isLast = idx === total - 1;
    var pctBar = total ? Math.round(cnt.answered * 100 / total) : 0;

    var out = '<div class="card quiz-protect" data-testid="signal-quiz-card">' +
      '<div class="quiz-top"><span class="unit-full">수신호 이미지 퀴즈</span><span class="pill" data-testid="signal-quiz-count">' + (idx + 1) + ' / ' + total + '</span></div>' +
      '<div class="progress-row"><div class="progress"><span data-testid="signal-quiz-progress-bar" style="width:' + pctBar + '%"></span></div>' +
      '<span class="progress-text" data-testid="signal-quiz-progress">진행 ' + cnt.answered + '/' + total + ' · 정답 ' + cnt.correct + '</span></div>' +
      '<div class="signal-quiz-imgwrap"><img class="signal-quiz-img" src="' + esc(s ? s.img : '') + '" alt="수신호 그림" width="600" height="600" decoding="async" data-testid="signal-quiz-image"></div>' +
      '<p class="q-text" data-testid="signal-quiz-question">' + (idx + 1) + '. 이 수신호의 뜻은 무엇일까요?</p>' +
      '<div class="options" role="group" aria-label="보기">';
    for (var c = 0; c < 4; c++) {
      var oid = q.options[idx][c];
      var os = signalById(oid);
      var cls = 'option';
      if (revealed) {
        if (c === correctOpt) cls += ' is-correct';
        else if (c === picked) cls += ' is-wrong';
        else cls += ' is-dim';
      }
      out += '<button type="button" class="' + cls + '" data-action="signal-quiz-opt" data-opt="' + c + '" data-testid="signal-quiz-option-' + c + '"' + (revealed ? ' disabled' : '') + '>' +
        '<span class="opt-num">' + (c + 1) + '</span><span class="opt-label">' + esc(os ? os.ko : oid) + '</span></button>';
    }
    out += '</div>';

    if (revealed && s) {
      var ok = picked === correctOpt;
      out += '<div class="feedback ' + (ok ? 'is-correct' : 'is-wrong') + '" data-testid="signal-quiz-feedback">' +
        '<div class="fb-title">' + (ok ? '✓ 정답입니다!' : '✗ 아쉽네요 · 정답은 ' + (correctOpt + 1) + '번') + '</div>' +
        '<div class="expl" data-testid="signal-quiz-explanation"><b>정답</b>' + esc(s.ko) + ' <span class="signal-en-inline">' + esc(s.en) + '</span><br>' + esc(s.when) + '<br><b>대처</b> ' + esc(s.tip) + '</div>' +
      '</div>';
    }

    out += '<div class="quiz-nav">' +
      '<button type="button" class="btn btn-primary" data-action="signal-quiz-next" data-testid="signal-quiz-next"' + (!revealed ? ' disabled' : '') + '>' +
        (isLast ? (revealed ? '결과 보기' : '보기를 선택하세요') : '다음 문제') + '</button>' +
    '</div></div>';
    return out;
  }

  function renderSignals() {
    var sub = state.signals.sub === 'quiz' ? 'quiz' : 'cards';
    var html = '<section class="view signals-view" data-testid="view-signals">' +
      '<div class="signal-subtabs" role="tablist" aria-label="수신호 보기 방식">' +
        '<button type="button" class="signal-subtab' + (sub === 'cards' ? ' is-active' : '') + '" role="tab" aria-selected="' + (sub === 'cards' ? 'true' : 'false') + '" data-action="signals-sub" data-sub="cards" data-testid="signals-sub-cards">카드 보기</button>' +
        '<button type="button" class="signal-subtab' + (sub === 'quiz' ? ' is-active' : '') + '" role="tab" aria-selected="' + (sub === 'quiz' ? 'true' : 'false') + '" data-action="signals-sub" data-sub="quiz" data-testid="signals-sub-quiz">이미지 퀴즈</button>' +
      '</div>' +
      (sub === 'quiz' ? renderSignalQuiz() : renderSignalCards()) +
    '</section>';
    return html;
  }

  function renderAdminZone() {
    var a = state.admin;
    var api = apiUrl();
    var sheet = sheetUrl();
    var html = '<section class="admin-zone" data-testid="admin-zone"><div class="admin-toggle-wrap">' +
      '<button type="button" class="btn btn-ghost btn-sm admin-toggle" data-action="admin-toggle" data-testid="admin-toggle" aria-expanded="' + (a.open ? 'true' : 'false') + '">🔐 관리자</button></div>';
    if (a.open) {
      var en = adminEffectiveEnabled();
      var pinSet = adminEffectivePinSet();
      html += '<div class="card admin-panel" data-testid="admin-panel">' +
        '<h3>관리자 설정</h3>' +
        '<p class="small admin-state" data-testid="admin-status">현재 상태: <b>' + (en === null ? '확인 필요' : (en ? '전체 공개 ON' : '전체 공개 OFF')) + '</b> · 학생 PIN <b>' + (pinSet === null ? '확인 필요' : (pinSet ? '설정됨' : '미설정')) + '</b></p>';
      if (!api) {
        html += '<p class="small muted admin-waiting" data-testid="admin-waiting" style="margin:6px 0 0;line-height:1.55">관리자 서버 연결 대기 중 — Apps Script 배포 후 <b>config.js</b>의 <b>apiUrl</b>에 웹 앱 주소를 넣으면 여기서 전체 공개 ON/OFF와 학생 PIN을 바꿀 수 있습니다.</p>';
      } else {
        html += '<label class="admin-label" for="admin-pin-input">관리자 PIN</label>' +
          '<input type="password" id="admin-pin-input" class="admin-input" data-testid="admin-pin-input" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="관리자 PIN" value="' + esc(a.pin) + '">' +
          '<div class="admin-actions">' +
            '<button type="button" class="btn btn-primary btn-sm" data-action="admin-toggle-enabled" data-testid="admin-toggle-enabled"' + (a.busy ? ' disabled' : '') + '>' + (en ? '전체 공개 OFF' : '전체 공개 ON') + '</button>' +
            '<button type="button" class="btn btn-ghost btn-sm" data-action="admin-status-refresh" data-testid="admin-status-refresh"' + (a.busy ? ' disabled' : '') + '>새로고침</button>' +
          '</div>' +
          '<hr class="admin-divider">' +
          '<label class="admin-label" for="admin-student-pin-input">학생 PIN 변경 (영문·숫자 4~12자 · 비우면 해제)</label>' +
          '<input type="text" id="admin-student-pin-input" class="admin-input" data-testid="admin-student-pin-input" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="새 학생 PIN (예: 1234)" value="' + esc(a.newPin) + '">' +
          '<div class="admin-actions">' +
            '<button type="button" class="btn btn-primary btn-sm" data-action="admin-set-pin" data-testid="admin-set-pin"' + (a.busy ? ' disabled' : '') + '>학생 PIN 변경</button>' +
            '<button type="button" class="btn btn-ghost btn-sm" data-action="admin-clear-pin" data-testid="admin-clear-pin"' + (a.busy ? ' disabled' : '') + '>학생 PIN 해제</button>' +
          '</div>';
      }
      html += '<div class="small admin-msg' + (a.msgType ? ' is-' + a.msgType : '') + '" data-testid="admin-msg" aria-live="polite">' + esc(a.msg) + '</div>';
      if (sheet) {
        html += '<div class="admin-sheet"><div class="small muted">Google Sheets · 비공개 관리 시트</div>' +
          '<a class="url" href="' + esc(sheet) + '" target="_blank" rel="noopener noreferrer" data-testid="admin-sheet-link">' + esc(sheet) + '</a></div>';
      }
      html += '</div>';
    }
    html += '</section>';
    return html;
  }

  function render() {
    var tabs = document.getElementById('main-tabs');
    var host = document.getElementById('app');
    if (!host) return;
    var ready = state.liveStatus === 'ready' && state.liveQuestions.length > 0;
    if (tabs) {
      tabs.hidden = false;   // 수신호 탭은 서버 공개 여부와 상관없이 항상 열 수 있다
      var btns = tabs.querySelectorAll('.tab');
      for (var i = 0; i < btns.length; i++) {
        var v = btns[i].getAttribute('data-view');
        var on = v === state.view;
        btns[i].classList.toggle('is-active', on);
        if (on) btns[i].setAttribute('aria-current', 'page'); else btns[i].removeAttribute('aria-current');
      }
    }
    var html = '';
    if (state.view === 'signals') {
      html += renderSignals();
    } else if (ready) {
      if (state.notice) html += '<div class="notice" data-testid="live-notice">' + esc(state.notice) + '</div>';
      html += state.view === 'practice' ? renderPractice() : renderExam();
    } else {
      html += renderStatusState();
    }
    html += renderAdminZone();
    host.innerHTML = html;
    syncTimer();
  }

  /* ------------------------------------------------------------------ */
  /* modal                                                               */
  /* ------------------------------------------------------------------ */

  function openModal(html) {
    var root = document.getElementById('modal-root');
    if (!root) return;
    root.innerHTML = html;
    root.hidden = false;
  }

  function closeModal() {
    var root = document.getElementById('modal-root');
    if (!root) return;
    root.hidden = true;
    root.innerHTML = '';
  }

  /* ------------------------------------------------------------------ */
  /* 이벤트                                                              */
  /* ------------------------------------------------------------------ */

  function onClick(e) {
    var el = e.target && e.target.closest ? e.target.closest('[data-action]') : null;
    if (!el) return;
    var action = el.getAttribute('data-action');

    if (action === 'tab') {
      var tv = el.getAttribute('data-view');
      state.view = (tv === 'exam' || tv === 'signals') ? tv : 'practice';
      render();
      window.scrollTo(0, 0);
    } else if (action === 'signals-sub') {
      state.signals.sub = el.getAttribute('data-sub') === 'quiz' ? 'quiz' : 'cards';
      render();
      window.scrollTo(0, 0);
    } else if (action === 'signal-filter') {
      var sfk = el.getAttribute('data-filter');
      state.signals.filter = (sfk === 'basic' || sfk === 'safety' || sfk === 'surface') ? sfk : 'all';
      render();
    } else if (action === 'signal-quiz-start') {
      startSignalQuiz(SIGNAL_QUIZ_DEFAULT);
    } else if (action === 'signal-quiz-start-all') {
      startSignalQuiz(SIGNALS.length);
    } else if (action === 'signal-quiz-opt') {
      answerSignalQuiz(Number(el.getAttribute('data-opt')));
    } else if (action === 'signal-quiz-next') {
      signalQuizNext();
    } else if (action === 'signal-zoom') {
      var zs = signalById(el.getAttribute('data-id'));
      if (zs) {
        openModal('<div class="modal-card signal-modal" data-testid="signal-zoom-modal">' +
          '<img class="signal-modal-img" src="' + esc(zs.img) + '" alt="수신호 ' + esc(zs.ko) + '" width="600" height="600">' +
          '<h3>' + esc(zs.ko) + '</h3>' +
          '<div class="signal-en">' + esc(zs.en) + '</div>' +
          '<p>' + esc(zs.when) + '</p>' +
          '<button type="button" class="btn btn-primary btn-block" data-action="modal-cancel" data-testid="signal-zoom-close">닫기</button>' +
        '</div>');
      }
    } else if (action === 'unit') {
      resetPractice(Number(el.getAttribute('data-unit')));
      render();
      window.scrollTo(0, 0);
    } else if (action === 'practice-opt') {
      answerPractice(Number(el.getAttribute('data-opt')) + 1);
    } else if (action === 'practice-prev') {
      practicePrev();
    } else if (action === 'practice-next') {
      practiceNext();
    } else if (action === 'practice-retry') {
      resetPractice(state.practice.unitIdx);
      render();
      window.scrollTo(0, 0);
    } else if (action === 'practice-review-wrong') {
      practiceReviewWrong();
    } else if (action === 'practice-go-exam') {
      state.view = 'exam';
      render();
      window.scrollTo(0, 0);
    } else if (action === 'exam-mode') {
      state.examMode = el.getAttribute('data-mode') === '50' ? 50 : 25;
      render();
    } else if (action === 'start-exam') {
      startExam();
    } else if (action === 'exam-opt') {
      answerExam(Number(el.getAttribute('data-opt')) + 1);
    } else if (action === 'exam-prev') {
      examGoto(state.exam ? state.exam.index - 1 : 0);
    } else if (action === 'exam-next') {
      examGoto(state.exam ? state.exam.index + 1 : 0);
    } else if (action === 'exam-goto') {
      examGoto(Number(el.getAttribute('data-idx')));
    } else if (action === 'exam-submit') {
      requestSubmitExam();
    } else if (action === 'modal-cancel') {
      closeModal();
    } else if (action === 'modal-confirm-submit') {
      submitExam(false);
    } else if (action === 'review-wrong') {
      if (state.exam) { state.exam.showWrong = !state.exam.showWrong; render(); }
    } else if (action === 'copy-result') {
      copyResult();
    } else if (action === 'new-exam') {
      state.exam = null;
      render();
      window.scrollTo(0, 0);
    } else if (action === 'submit-student-pin') {
      submitStudentPin();
    } else if (action === 'retry-live') {
      loadContent();
    } else if (action === 'admin-toggle') {
      state.admin.open = !state.admin.open;
      render();
    } else if (action === 'admin-toggle-enabled') {
      adminToggleEnabled();
    } else if (action === 'admin-status-refresh') {
      adminRefreshStatus();
    } else if (action === 'admin-set-pin') {
      adminSetPin(false);
    } else if (action === 'admin-clear-pin') {
      adminSetPin(true);
    }
  }

  function onInput(e) {
    var t = e.target;
    if (!t || !t.id) return;
    if (t.id === 'student-pin-input') state.pinInput = t.value;
    else if (t.id === 'admin-pin-input') state.admin.pin = t.value;
    else if (t.id === 'admin-student-pin-input') state.admin.newPin = t.value;
  }

  function onKeydown(e) {
    if (e.key !== 'Enter' && e.keyCode !== 13) return;
    var t = e.target;
    if (!t || !t.id) return;
    if (t.id === 'student-pin-input') {
      e.preventDefault();
      submitStudentPin();
    } else if (t.id === 'admin-pin-input' || t.id === 'admin-student-pin-input') {
      e.preventDefault();
    }
  }

  // 복사 방지 보조: 문항 영역(.quiz-protect)에서 우클릭·복사·끌기를 막는다.
  function inQuizArea(t) {
    return !!(t && t.closest && t.closest('.quiz-protect'));
  }
  function blockContext(e) { if (inQuizArea(e.target)) e.preventDefault(); }
  function blockCopy(e) {
    if (inQuizArea(e.target) || inQuizArea(document.activeElement)) {
      e.preventDefault();
      if (e.clipboardData) { try { e.clipboardData.setData('text/plain', ''); } catch (err) {} }
    }
  }

  function init() {
    document.addEventListener('click', onClick);
    document.addEventListener('input', onInput);
    document.addEventListener('keydown', onKeydown);
    document.addEventListener('contextmenu', blockContext);
    document.addEventListener('copy', blockCopy);
    document.addEventListener('cut', blockCopy);
    document.addEventListener('dragstart', blockContext);
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', function () {
        try { navigator.serviceWorker.register('./sw.js').catch(function () {}); } catch (e) {}
      });
    }
    loadContent();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
