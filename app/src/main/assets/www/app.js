const EXAM_META = {
  groupd: {
    name: "RRB Group D",
    short: "Group D",
    neg: 1/3,
    sections: [
      { key: "gs", label: "General Science", short: "GS" },
      { key: "math", label: "Mathematics", short: "Math" },
      { key: "gi", label: "Reasoning", short: "GI" },
      { key: "ga", label: "General Awareness", short: "GA" }
    ]
  },
  ntpc: {
    name: "RRB NTPC (UG)",
    short: "NTPC UG",
    neg: 1/3,
    sections: [
      { key: "ga", label: "General Awareness", short: "GA" },
      { key: "math", label: "Mathematics", short: "Math" },
      { key: "gi", label: "Reasoning", short: "GI" }
    ]
  },
  clerkship: {
    name: "WBPSC Clerkship",
    short: "Clerkship",
    neg: 0.25,
    sections: [
      { key: "eng", label: "English", short: "ENG" },
      { key: "gs", label: "General Studies", short: "GS" },
      { key: "math", label: "Mathematics", short: "Math" }
    ]
  }
};

let state = {
  user: JSON.parse(localStorage.getItem("alpha_user") || "null"),
  history: JSON.parse(localStorage.getItem("alpha_history") || "[]"),
  revision: JSON.parse(localStorage.getItem("alpha_revision") || "[]"),
  target: JSON.parse(localStorage.getItem("alpha_target") || "null"),
  mistakes: JSON.parse(localStorage.getItem("alpha_mistakes") || '{"unknown":0,"guess":0,"silly":0}'),
  modalExam: "groupd",
  modalLang: "en",
  modalStartSec: "gs",
  examKey: "groupd",
  setTitle: "",
  questions: [],
  activeSec: "gs",
  lang: "en",
  currentIdx: 0,
  answers: {},      // idx -> option index
  visited: {},      // idx -> true
  timeSpent: {},    // idx -> seconds
  tempSelection: null,
  timerSec: 5400,
  timerHandle: null,
  qEnteredAt: Date.now(),
  lastResult: null,
  introTimer: null
};

function showToast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(window._toastT);
  window._toastT = setTimeout(() => el.classList.remove("show"), 2200);
}

function showScreen(id) {
  document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
  document.getElementById(id).classList.add("active");
  window.scrollTo(0, 0);
}

/* Intro scaling & synced audio */
function scaleIntroStage() {
  const stage = document.getElementById("intro-stage");
  if (!stage) return;
  const s = Math.min(window.innerWidth / 390, window.innerHeight / 844, 1.05);
  stage.style.transform = `scale(${s})`;
}
window.addEventListener("resize", scaleIntroStage);
scaleIntroStage();

function startIntroAudio() {
  const a = document.getElementById("intro-audio");
  if (!a) return;
  a.currentTime = 0;
  a.volume = 1;
  a.play().catch(() => {});
}

function finishIntro() {
  const ov = document.getElementById("intro-overlay");
  const ctrl = document.getElementById("intro-controls");
  if (ov) ov.classList.add("hidden");
  if (ctrl) ctrl.style.display = "none";
}

function skipIntro() {
  clearTimeout(state.introTimer);
  const a = document.getElementById("intro-audio");
  if (a) { a.pause(); a.currentTime = 0; }
  finishIntro();
}

function replayIntroWithSound() {
  const ov = document.getElementById("intro-overlay");
  const ctrl = document.getElementById("intro-controls");
  ov.classList.remove("hidden", "playing");
  // Force reflow to restart CSS keyframes identically
  void ov.offsetWidth;
  ov.classList.add("playing");
  ctrl.style.display = "flex";
  scaleIntroStage();
  startIntroAudio();
  clearTimeout(state.introTimer);
  state.introTimer = setTimeout(finishIntro, 5950);
}

window.addEventListener("DOMContentLoaded", () => {
  scaleIntroStage();
  startIntroAudio();
  state.introTimer = setTimeout(finishIntro, 5950);
  renderStudy("groupd");
});

/* Splash -> Login/Main */
function goAfterSplash() {
  if (state.user) showScreen("screen-main");
  else showScreen("screen-login");
}

function handleLogin() {
  const email = document.getElementById("login-email").value.trim();
  const pw = document.getElementById("login-password").value.trim();
  if (!email) { showToast("Enter your email"); return; }
  if (!pw) { showToast("Enter your password"); return; }
  state.user = { email };
  localStorage.setItem("alpha_user", JSON.stringify(state.user));
  showToast("Logged in!");
  showScreen("screen-main");
}
function handleSignup() {
  const email = document.getElementById("login-email").value.trim();
  const pw = document.getElementById("login-password").value.trim();
  if (!email || pw.length < 4) { showToast("Enter email & 4+ char password"); return; }
  state.user = { email };
  localStorage.setItem("alpha_user", JSON.stringify(state.user));
  showToast("Account created!");
  showScreen("screen-main");
}
function handleForgot() {
  const email = document.getElementById("login-email").value.trim();
  if (!email) { showToast("Enter email first for OTP"); return; }
  showToast("Password reset link ready in Firebase mode");
}
function handleLogout() {
  state.user = null;
  localStorage.removeItem("alpha_user");
  showScreen("screen-login");
}
function copyWhatsapp() {
  if (navigator.clipboard) navigator.clipboard.writeText("7501127020").catch(() => {});
  showToast("WhatsApp 7501127020 copied!");
}

/* Dataset lookup */
function getSetsForExam(examKey) {
  if (examKey === "groupd" && Array.isArray(window.ALPHA_GROUPD_SETS)) return window.ALPHA_GROUPD_SETS;
  if (examKey === "ntpc" && Array.isArray(window.ALPHA_NTPC_SETS)) return window.ALPHA_NTPC_SETS;
  if (examKey === "clerkship" && Array.isArray(window.ALPHA_CLERKSHIP_SETS)) return window.ALPHA_CLERKSHIP_SETS;
  return [];
}

function getSectionKey(q, examKey) {
  const raw = String(q.s || "").toLowerCase();
  if (examKey === "clerkship") {
    if (raw.includes("eng")) return "eng";
    if (raw.includes("math")) return "math";
    return "gs";
  }
  if (examKey === "ntpc") {
    if (raw.includes("math")) return "math";
    if (raw.includes("gi") || raw.includes("reason")) return "gi";
    return "ga";
  }
  if (raw.includes("gs") || raw.includes("sci")) return "gs";
  if (raw.includes("math")) return "math";
  if (raw.includes("gi") || raw.includes("reason")) return "gi";
  return "ga";
}

function getQTextObj(q, lang) {
  const t = q.t || {};
  if (t[lang] && t[lang].q) return { ...t[lang], usedLang: lang };
  if (t.en && t.en.q) return { ...t.en, usedLang: "en" };
  if (t.bn && t.bn.q) return { ...t.bn, usedLang: "bn" };
  if (t.hi && t.hi.q) return { ...t.hi, usedLang: "hi" };
  return { q: q.q || "Question", o: q.o || ["A", "B", "C", "D"], usedLang: lang };
}

/* Start Modal */
function openStartModal(examKey) {
  state.modalExam = examKey;
  const meta = EXAM_META[examKey];
  document.getElementById("modal-exam-title").textContent = meta.name;

  const sel = document.getElementById("modal-set-select");
  const sets = getSetsForExam(examKey);
  sel.innerHTML = sets.length
    ? sets.map((s, i) => `<option value="${i}">${s.title || (meta.short + ' Set ' + (i+1))}</option>`).join("")
    : `<option value="0">${meta.short} Sample Set</option>`;

  state.modalStartSec = meta.sections[0].key;
  renderModalSecChips();
  document.getElementById("start-modal").classList.add("open");
}
function closeStartModal() {
  document.getElementById("start-modal").classList.remove("open");
}
function renderModalSecChips() {
  const meta = EXAM_META[state.modalExam];
  document.getElementById("modal-sec-chips").innerHTML = meta.sections.map(sec =>
    `<button class="choice-chip ${state.modalStartSec===sec.key?'active':''}" onclick="state.modalStartSec='${sec.key}';renderModalSecChips();">${sec.label}</button>`
  ).join("");
}
function pickModalLang(lang) {
  state.modalLang = lang;
  document.querySelectorAll("#modal-lang-chips .choice-chip").forEach(b => {
    b.classList.toggle("active", b.dataset.lang === lang);
  });
}

function startSelectedExam() {
  const examKey = state.modalExam;
  const sets = getSetsForExam(examKey);
  const idx = parseInt(document.getElementById("modal-set-select").value || "0", 10);
  const chosenSet = sets[idx] || { title: EXAM_META[examKey].short + " Mock", questions: [] };

  state.examKey = examKey;
  state.setTitle = chosenSet.title || (EXAM_META[examKey].short + " Mock " + (idx+1));
  state.questions = chosenSet.questions.map((q, i) => ({ ...q, _idx: i, _sec: getSectionKey(q, examKey) }));
  state.lang = state.modalLang;
  state.activeSec = state.modalStartSec;
  state.answers = {};
  state.visited = {};
  state.timeSpent = {};
  state.timerSec = 90 * 60;

  const firstIdx = state.questions.findIndex(q => q._sec === state.activeSec);
  state.currentIdx = firstIdx >= 0 ? firstIdx : 0;
  state.visited[state.currentIdx] = true;
  state.tempSelection = null;
  state.qEnteredAt = Date.now();

  closeStartModal();
  showScreen("screen-exam");
  document.getElementById("palette-panel").classList.add("open");
  startTimer();
  renderExamUI();
}

function startTimer() {
  clearInterval(state.timerHandle);
  const update = () => {
    const m = Math.floor(state.timerSec / 60);
    const s = state.timerSec % 60;
    document.getElementById("exam-timer").innerHTML = `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}<span>left</span>`;
  };
  update();
  state.timerHandle = setInterval(() => {
    if (state.timerSec > 0) {
      state.timerSec--;
      update();
    } else {
      clearInterval(state.timerHandle);
      submitExam();
    }
  }, 1000);
}

function recordTimeSpent() {
  const now = Date.now();
  const delta = Math.max(0, Math.round((now - state.qEnteredAt) / 1000));
  state.timeSpent[state.currentIdx] = (state.timeSpent[state.currentIdx] || 0) + delta;
  state.qEnteredAt = now;
}

function setExamLang(lang) {
  state.lang = lang;
  renderExamUI();
}

function switchSection(secKey) {
  recordTimeSpent();
  state.activeSec = secKey;
  const target = state.questions.findIndex(q => q._sec === secKey);
  if (target >= 0) {
    state.currentIdx = target;
    state.visited[state.currentIdx] = true;
    state.tempSelection = state.answers.hasOwnProperty(state.currentIdx) ? state.answers[state.currentIdx] : null;
  }
  document.getElementById("palette-panel").classList.add("open");
  renderExamUI();
}

function jumpToQuestion(idx) {
  recordTimeSpent();
  state.currentIdx = idx;
  state.activeSec = state.questions[idx]._sec;
  state.visited[idx] = true;
  state.tempSelection = state.answers.hasOwnProperty(idx) ? state.answers[idx] : null;
  renderExamUI();
}

function togglePalette() {
  document.getElementById("palette-panel").classList.toggle("open");
}

function updateSaveBtnLabel() {
  const saveBtn = document.getElementById("btn-save-next");
  const hasSaved = state.answers.hasOwnProperty(state.currentIdx);
  const changed = state.tempSelection !== null && state.tempSelection !== (hasSaved ? state.answers[state.currentIdx] : null);
  saveBtn.disabled = false;
  if (changed) {
    saveBtn.textContent = "Save and next";
    saveBtn.style.opacity = "1";
  } else if (hasSaved) {
    saveBtn.textContent = "Next (saved)";
    saveBtn.style.opacity = "0.92";
  } else {
    saveBtn.textContent = "Skip & next";
    saveBtn.style.opacity = "0.85";
  }
}

function selectOption(optIdx) {
  state.tempSelection = optIdx;
  document.querySelectorAll("#options-list .opt-btn").forEach((b, i) => {
    b.classList.toggle("selected", i === optIdx);
  });
  updateSaveBtnLabel();
}

function saveAndNext() {
  recordTimeSpent();
  if (state.tempSelection !== null) {
    state.answers[state.currentIdx] = state.tempSelection;
  }
  // Move to next question inside current section, or next overall
  const secQs = state.questions.filter(q => q._sec === state.activeSec);
  const posInSec = secQs.findIndex(q => q._idx === state.currentIdx);
  let nextIdx = -1;
  if (posInSec >= 0 && posInSec + 1 < secQs.length) {
    nextIdx = secQs[posInSec + 1]._idx;
  } else if (state.currentIdx + 1 < state.questions.length) {
    nextIdx = state.currentIdx + 1;
    state.activeSec = state.questions[nextIdx]._sec;
  }
  if (nextIdx >= 0) {
    state.currentIdx = nextIdx;
    state.visited[nextIdx] = true;
    state.tempSelection = state.answers.hasOwnProperty(nextIdx) ? state.answers[nextIdx] : null;
  } else {
    showToast("End of test — tap Submit test when ready");
  }
  renderExamUI();
}

function renderExamUI() {
  const q = state.questions[state.currentIdx];
  if (!q) return;

  ["en", "bn", "hi"].forEach(l => {
    document.getElementById("lang-" + l).classList.toggle("active", state.lang === l);
  });

  document.getElementById("exam-qcount").textContent = `Question ${state.currentIdx + 1} of ${state.questions.length}`;

  // Section pills with attempted/total count
  const meta = EXAM_META[state.examKey];
  document.getElementById("section-bar").innerHTML = meta.sections.map(sec => {
    const qs = state.questions.filter(item => item._sec === sec.key);
    const att = qs.filter(item => state.answers.hasOwnProperty(item._idx)).length;
    return `<button class="sec-pill ${state.activeSec===sec.key?'active':''}" onclick="switchSection('${sec.key}')">
      <span>${sec.short}</span>
      <span class="sec-pill-sub">${att}/${qs.length}</span>
    </button>`;
  }).join("");

  // Question & Options
  const tObj = getQTextObj(q, state.lang);
  document.getElementById("question-text").textContent = tObj.q;
  const letters = ["A", "B", "C", "D"];
  const selected = state.tempSelection !== null ? state.tempSelection : (state.answers.hasOwnProperty(state.currentIdx) ? state.answers[state.currentIdx] : null);
  document.getElementById("options-list").innerHTML = (tObj.o || []).map((opt, i) =>
    `<button class="opt-btn ${selected===i?'selected':''}" onclick="selectOption(${i})">${letters[i]}. ${opt}</button>`
  ).join("");

  updateSaveBtnLabel();

  // Palette for current section (GREEN = attempted, RED = skipped/visited unanswered)
  const secQs = state.questions.filter(item => item._sec === state.activeSec);
  let attCount = 0, skipCount = 0, leftCount = 0;
  secQs.forEach(item => {
    if (state.answers.hasOwnProperty(item._idx)) attCount++;
    else if (state.visited[item._idx]) skipCount++;
    else leftCount++;
  });
  document.getElementById("stat-att").textContent = attCount;
  document.getElementById("stat-skip").textContent = skipCount;
  document.getElementById("stat-left").textContent = leftCount;

  document.getElementById("palette-grid").innerHTML = secQs.map((item, i) => {
    const cls = state.answers.hasOwnProperty(item._idx)
      ? "attempted"
      : (state.visited[item._idx] ? "skipped" : "");
    const cur = item._idx === state.currentIdx ? "current" : "";
    return `<button class="p-btn ${cls} ${cur}" onclick="jumpToQuestion(${item._idx})">${item._idx + 1}</button>`;
  }).join("");
}

function fmtTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function submitExam() {
  recordTimeSpent();
  clearInterval(state.timerHandle);
  const meta = EXAM_META[state.examKey];
  let correct = 0, wrong = 0, skipped = 0;
  const topicStats = {};
  meta.sections.forEach(s => { topicStats[s.key] = { label: s.label, right: 0, total: 0 }; });

  const qDetails = state.questions.map((q, i) => {
    const sec = q._sec;
    if (topicStats[sec]) topicStats[sec].total++;
    const ans = state.answers.hasOwnProperty(i) ? state.answers[i] : null;
    const isCorrect = ans !== null && ans === q.a;
    if (ans === null) skipped++;
    else if (isCorrect) { correct++; if (topicStats[sec]) topicStats[sec].right++; }
    else wrong++;
    return { num: i+1, ans, correctAns: q.a, isCorrect, skipped: ans === null, sec, time: state.timeSpent[i] || 0 };
  });

  const score = Math.max(0, +(correct - wrong * meta.neg).toFixed(1));
  const now = new Date();
  const stamp = now.toLocaleDateString("en-IN", { day: "2-digit", month: "short" }) + ", " + now.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

  const res = {
    examKey: state.examKey,
    examShort: meta.short,
    title: state.setTitle,
    date: stamp,
    score,
    correct,
    wrong,
    skipped,
    total: state.questions.length,
    topicStats,
    qDetails
  };
  state.lastResult = res;
  state.history.push(res);
  if (state.history.length > 20) state.history.shift();
  localStorage.setItem("alpha_history", JSON.stringify(state.history));

  // Auto-queue wrong & skipped questions into 1 / 3 / 7-day Memory Revision
  const nowMs = Date.now();
  qDetails.forEach(qd => {
    if (!qd.isCorrect) {
      state.revision.push({
        examKey: state.examKey,
        title: state.setTitle,
        num: qd.num,
        due1: nowMs + 86400000,
        due3: nowMs + 3 * 86400000,
        due7: nowMs + 7 * 86400000
      });
    }
  });
  if (state.revision.length > 300) state.revision = state.revision.slice(-300);
  localStorage.setItem("alpha_revision", JSON.stringify(state.revision));

  renderResultScreen(res);
  showScreen("screen-result");
}

function openResultFromHistory() {
  const res = state.lastResult || state.history[state.history.length - 1] || {
    examKey: "groupd",
    examShort: "Group D",
    title: "Group D mock 5",
    date: "22 Dec, 7:30 PM",
    score: 74.0,
    correct: 78,
    wrong: 12,
    skipped: 10,
    total: 100,
    topicStats: {
      gs: { label: "General Science", right: 19, total: 25 },
      math: { label: "Mathematics", right: 18, total: 25 },
      gi: { label: "Reasoning", right: 25, total: 30 },
      ga: { label: "General Awareness", right: 12, total: 20 }
    },
    qDetails: [
      { num: 1, isCorrect: true, skipped: false, correctAns: 0, time: 42 },
      { num: 2, isCorrect: false, skipped: false, correctAns: 1, time: 11 },
      { num: 3, isCorrect: true, skipped: false, correctAns: 2, time: 6 }
    ]
  };
  state.lastResult = res;
  renderResultScreen(res);
  showScreen("screen-result");
}

function renderResultScreen(res) {
  document.getElementById("res-score").textContent = res.score.toFixed(1);
  const resAcc = (res.correct + res.wrong) ? Math.round((res.correct / (res.correct + res.wrong)) * 100) : 0;
  const resTotTime = (res.qDetails || []).reduce((s, q) => s + (q.time || 0), 0);
  document.getElementById("res-meta").textContent = `Correct ${res.correct}, wrong ${res.wrong}, skipped ${res.skipped} • Accuracy ${resAcc}% • Time ${fmtTime(resTotTime)}`;
  document.getElementById("res-prog-title").textContent = `${res.examShort} progress`;
  document.getElementById("res-latest-title").textContent = res.title;
  document.getElementById("res-latest-sub").textContent = `${res.date}, ${res.score.toFixed(1)} marks`;

  const bars = state.history.filter(h => h.examKey === res.examKey).slice(-5);
  const displayBars = bars.length >= 2
    ? bars.map((b, i) => ({ label: `T${i+1}`, val: Math.round(b.score) }))
    : [{ label: "T1", val: 48 }, { label: "T2", val: 56 }, { label: "T3", val: 52 }, { label: "T4", val: 67 }, { label: "T5", val: Math.round(res.score) }];
  const maxVal = Math.max(100, ...displayBars.map(b => b.val));

  document.getElementById("res-bar-chart").innerHTML = displayBars.map(b =>
    `<div class="bar-col">
      <div class="bar-val">${b.val}</div>
      <div class="bar-fill" style="height:${Math.max(12, Math.round((b.val / maxVal) * 115))}px"></div>
      <div class="bar-lbl">${b.label}</div>
    </div>`
  ).join("");
}

function openDashboard() {
  const res = state.lastResult;
  if (!res) return;
  document.getElementById("dash-score").textContent = res.score.toFixed(1);
  document.getElementById("dash-meta").textContent = `Correct ${res.correct}, wrong ${res.wrong}, skipped ${res.skipped}`;

  document.getElementById("dash-topic-wise").innerHTML = Object.values(res.topicStats)
    .map(t => `<div>${t.label}: ${t.right} / ${t.total}</div>`).join("");

  const timedQs = res.qDetails.filter(q => q.time > 0);
  const tagQ = q => q.isCorrect ? "Correct" : (q.skipped ? "Skipped" : "Wrong");
  const slowest = [...timedQs].sort((a,b) => b.time - a.time).slice(0,5)
    .map(q => `Q${q.num} (${fmtTime(q.time)}, ${tagQ(q)})`).join(", ");
  const fastest = [...timedQs].sort((a,b) => a.time - b.time).slice(0,5)
    .map(q => `Q${q.num} (${fmtTime(q.time)}, ${tagQ(q)})`).join(", ");

  // Ghost race: compare strictly against previous attempt of the SAME exam
  const sameExamHist = state.history.filter(h => h.examKey === res.examKey);
  let ghostMsg = `Take one more ${res.examShort} test to unlock Ghost race.`;
  if (sameExamHist.length > 1) {
    const prev = sameExamHist[sameExamHist.length - 2];
    const diff = +(res.score - prev.score).toFixed(1);
    if (diff > 0) ghostMsg = `${diff.toFixed(1)} marks ahead of your last ${res.examShort} test (${prev.score.toFixed(1)}).`;
    else if (diff < 0) ghostMsg = `${Math.abs(diff).toFixed(1)} marks behind your last ${res.examShort} test (${prev.score.toFixed(1)}).`;
    else ghostMsg = `Tied with your last ${res.examShort} test (${prev.score.toFixed(1)}).`;
  }

  const nowMs = Date.now();
  const revAll = state.revision || [];
  const d1Count = revAll.filter(x => x.due1 <= nowMs + 86400000).length;
  const d3Count = revAll.filter(x => x.due3 <= nowMs + 3 * 86400000).length;
  const d7Count = revAll.filter(x => x.due7 <= nowMs + 7 * 86400000).length;
  const revHtml = `
    <div style="display:flex;gap:8px;margin-bottom:8px;flex-wrap:wrap">
      <div style="flex:1;min-width:80px;background:#eef0ff;border-radius:10px;padding:8px;text-align:center"><b style="font-size:18px;color:var(--indigo)">${d1Count}</b><div style="font-size:11px">Day 1</div></div>
      <div style="flex:1;min-width:80px;background:#eef0ff;border-radius:10px;padding:8px;text-align:center"><b style="font-size:18px;color:var(--teal)">${d3Count}</b><div style="font-size:11px">Day 3</div></div>
      <div style="flex:1;min-width:80px;background:#eef0ff;border-radius:10px;padding:8px;text-align:center"><b style="font-size:18px;color:var(--magenta)">${d7Count}</b><div style="font-size:11px">Day 7</div></div>
    </div>
    <div>Wrong &amp; skipped questions return in 1, 3 and 7 days for spaced revision.</div>
    <button class="choice-chip" style="margin-top:8px" onclick="state.revision=[];localStorage.setItem('alpha_revision','[]');openDashboard();showToast('Revision queue cleared');">Mark all reviewed</button>
  `;

  const m = state.mistakes || { unknown: 0, guess: 0, silly: 0 };
  const mistakeHtml = `
    <div>Wrong: <b>${res.wrong}</b>, Skipped: <b>${res.skipped}</b>. Tag your mistakes to track weak spots:</div>
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">
      <button class="choice-chip" onclick="tagMistake('unknown')">Did not know (${m.unknown})</button>
      <button class="choice-chip" onclick="tagMistake('guess')">Guessed (${m.guess})</button>
      <button class="choice-chip" onclick="tagMistake('silly')">Silly mistake (${m.silly})</button>
    </div>
  `;

  const dashAcc = (res.correct + res.wrong) ? Math.round((res.correct / (res.correct + res.wrong)) * 100) : 0;
  const dashTotTime = (res.qDetails || []).reduce((s, q) => s + (q.time || 0), 0);
  const guessHtml = `Accuracy: <b>${dashAcc}%</b> • Correct: <b>+${res.correct}</b> • Negative: <b>-${(res.correct - res.score).toFixed(1)}</b> • Total time: <b>${fmtTime(dashTotTime)}</b>`;

  const tObj = state.target;
  let tStatus = "Set your exam date and target score below to track daily pace.";
  if (tObj && tObj.date) {
    const daysLeft = Math.max(0, Math.ceil((new Date(tObj.date) - new Date()) / 86400000));
    const setsDone = state.history.filter(h => h.examKey === tObj.exam).length;
    tStatus = `<b>${EXAM_META[tObj.exam].short}</b> • Target <b>${tObj.score}/100</b> • <b>${daysLeft} days left</b> • ${setsDone} mock(s) done`;
  }
  const targetHtml = `
    <div style="margin-bottom:8px">${tStatus}</div>
    <div style="display:flex;flex-direction:column;gap:6px">
      <select id="t-exam" class="field-input" style="height:40px;font-size:14px">
        <option value="groupd" ${tObj&&tObj.exam==='groupd'?'selected':''}>RRB Group D</option>
        <option value="ntpc" ${tObj&&tObj.exam==='ntpc'?'selected':''}>RRB NTPC (UG)</option>
        <option value="clerkship" ${tObj&&tObj.exam==='clerkship'?'selected':''}>WBPSC Clerkship</option>
      </select>
      <div style="display:flex;gap:6px">
        <input id="t-date" type="date" class="field-input" style="height:40px;font-size:14px;flex:1" value="${tObj&&tObj.date?tObj.date:''}">
        <input id="t-score" type="number" min="1" max="100" class="field-input" style="height:40px;font-size:14px;width:90px" placeholder="Target" value="${tObj&&tObj.score?tObj.score:80}">
      </div>
      <button class="choice-chip active" onclick="saveTarget()">Save Target</button>
    </div>
  `;

  const acc = [
    ["Mistake reasons", mistakeHtml],
    ["Guess meter", guessHtml],
    ["Time trap: top 5 slowest", slowest || "No timed questions recorded yet."],
    ["Time trap: top 5 fastest", fastest || "No timed questions recorded yet."],
    ["Ghost race", ghostMsg],
    ["Memory revision (1 / 3 / 7 days)", revHtml],
    ["Target countdown", targetHtml]
  ];

  document.getElementById("dash-accordions").innerHTML = acc.map(([title, body]) =>
    `<div class="accordion-item">
      <button class="accordion-head" onclick="this.parentElement.classList.toggle('open')">▶ ${title}</button>
      <div class="accordion-body">${body}</div>
    </div>`
  ).join("");

  const letters = ["A", "B", "C", "D"];
  document.getElementById("dash-qtime-list").innerHTML = res.qDetails.slice(0, 30).map(q => {
    const cls = q.isCorrect ? "correct" : "wrong";
    const status = q.isCorrect ? "Correct" : (q.skipped ? "Skipped" : "Wrong");
    const extra = q.isCorrect ? "" : `<br>Correct answer: ${letters[q.correctAns] || "A"}`;
    return `<div class="qtime-card ${cls}">Q${q.num}. ${status}, time ${fmtTime(q.time)}${extra}</div>`;
  }).join("");

  showScreen("screen-dashboard");
}

/* Study Materials (Study.pdf) */
function openStudy(tab) {
  renderStudy(tab);
  showScreen("screen-study");
}

function renderStudy(tab) {
  document.querySelectorAll(".study-tab").forEach(b => b.classList.toggle("active", b.dataset.tab === tab));
  const items = Array.isArray(window.ALPHA_STUDY_MATERIALS) ? window.ALPHA_STUDY_MATERIALS : [];
  const filtered = items.filter(item => {
    const ex = String(item.exam || "").toLowerCase();
    if (tab === "clerkship") return ex.includes("wbpsc") || ex.includes("clerk");
    if (tab === "ntpc") return ex.includes("ntpc") || ex.includes("all");
    return ex.includes("group") || ex.includes("rrb") || ex.includes("all");
  });
  const list = filtered.length ? filtered : items;
  const badgeColors = ["#0b7a75", "#c2410c", "#7c3aed", "#c0175d"];

  document.getElementById("study-list").innerHTML = list.map((m, i) => `
    <div class="pdf-card">
      <div class="pdf-badge" style="background:${badgeColors[i % badgeColors.length]}">PDF</div>
      <div class="pdf-info">
        <div class="pdf-title">${m.title}</div>
        <div class="pdf-desc">${m.subject || ""} ${m.pages ? "• " + m.pages + " pages" : ""} ${m.sizeMB ? "• " + m.sizeMB : ""}</div>
      </div>
      <button class="pdf-dl" onclick="downloadPdf('${m.url}', '${(m.downloadName || m.file || 'notes.pdf').replace(/'/g, '')}')">↓</button>
    </div>
  `).join("");
}

function tagMistake(type) {
  state.mistakes = state.mistakes || { unknown: 0, guess: 0, silly: 0 };
  state.mistakes[type] = (state.mistakes[type] || 0) + 1;
  localStorage.setItem("alpha_mistakes", JSON.stringify(state.mistakes));
  openDashboard();
  showToast("Mistake tagged");
}

function saveTarget() {
  const exam = document.getElementById("t-exam").value;
  const date = document.getElementById("t-date").value;
  const score = parseInt(document.getElementById("t-score").value || "80", 10);
  if (!date) { showToast("Select an exam date"); return; }
  state.target = { exam, date, score };
  localStorage.setItem("alpha_target", JSON.stringify(state.target));
  openDashboard();
  showToast("Target countdown saved!");
}

function downloadPdf(relUrl, fileName) {
  if (window.AlphaAndroid && typeof window.AlphaAndroid.savePdf === "function") {
    window.AlphaAndroid.savePdf(relUrl, fileName);
  } else {
    const a = document.createElement("a");
    a.href = relUrl;
    a.download = fileName;
    a.click();
    showToast("Downloading " + fileName);
  }
}
