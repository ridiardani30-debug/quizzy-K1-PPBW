// ===================================================
//  student.js — Sisi Siswa: login, dashboard, mengerjakan kuis, hasil
// ===================================================

let student = null;   // { name, nim } — dibekukan setelah login
let run = null;       // kuis yang sedang dikerjakan
let timerId = null;

function loadStudentSession() {
  try {
    const saved = JSON.parse(sessionStorage.getItem("quizzy_student"));
    if (saved && saved.name && saved.nim) student = Object.freeze(saved);
  } catch {
    student = null;
  }
}

// ===== Event listener sisi siswa =====
function bindStudentEvents() {
  $("#student-login-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = $("#student-name").value.trim().replace(/\s+/g, " ");
    const nim = $("#student-nim").value.trim();
    const error = $("#student-login-error");

    if (!name || !nim) {
      error.textContent = "Nama dan NIM wajib diisi.";
      return;
    }
    if (name.length < 3) {
      error.textContent = "Nama minimal 3 huruf.";
      return;
    }
    if (!/^\d{5,20}$/.test(nim)) {
      error.textContent = "NIM harus berupa angka (minimal 5 digit).";
      return;
    }

    error.textContent = "";
    student = Object.freeze({ name, nim });
    sessionStorage.setItem("quizzy_student", JSON.stringify(student));
    afterStudentLogin();
  });

  $("#available-list").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-join]");
    if (btn) joinQuiz(btn.dataset.join);
  });

  $("#history-list").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-attempt]");
    if (btn) renderResult(btn.dataset.attempt);
  });

  // Navigasi kuis
  $("#prev-btn").addEventListener("click", () => goToQuestion(run.current - 1));
  $("#next-btn").addEventListener("click", nextQuestion);
  $("#flag-btn").addEventListener("click", toggleFlag);
  $("#submit-btn").addEventListener("click", requestSubmit);
  $("#q-grid").addEventListener("click", (e) => {
    const dot = e.target.closest("[data-goto-q]");
    if (dot) goToQuestion(Number(dot.dataset.gotoQ));
  });

  // Tombol di halaman hasil
  $("#result-content").addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    if (btn.id === "review-btn") {
      const list = $("#review-list");
      list.classList.toggle("hidden");
      btn.textContent = list.classList.contains("hidden") ? "Review Jawaban" : "Sembunyikan Review";
      if (!list.classList.contains("hidden")) list.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    if (btn.id === "retry-btn") joinQuiz(btn.dataset.quizId);
    if (btn.id === "home-btn") {
      pendingQuizId = btn.dataset.quizId || null;
      const currentStudent = student || { name: "", nim: "" };
      $("#student-name").value = currentStudent.name;
      $("#student-nim").value = currentStudent.nim;
      showView("view-student-login");
    }
  });
}

async function afterStudentLogin() {
  if (pendingQuizId !== null) {
    const quizId = pendingQuizId;
    if (await joinQuiz(quizId)) {
      pendingQuizId = null;
      history.replaceState(null, "", location.pathname);
    }
    return;
  }

  // Lanjutkan kuis yang belum selesai (misal setelah halaman di-refresh)
  const active = Store.getActive();
  if (active && active.student && active.student.nim === student.nim) {
    resumeRun(active);
    return;
  }

  renderStudentDash();
  showView("view-student-dash");

}

// ===== Dashboard siswa =====
function renderStudentDash() {
  $("#student-greeting").textContent = `Halo, ${student.name}`;

  const myAttempts = Store.attemptsByNim(student.nim);
  const quizzes = Store.quizzes().filter((q) => q.active && q.settings.showInList && q.questions.length);

  $("#available-list").innerHTML = quizzes.length
    ? quizzes.map((q) => {
        const done = myAttempts.filter((a) => a.quizId === q.id).length;
        const locked = done > 0 && !q.settings.allowRetry;
        return `
          <article class="quiz-card">
            <h4>${esc(q.title)}</h4>
            <p class="desc">${esc(q.description)}</p>
            <div class="meta-row">
              <span>${q.questions.length} soal</span>
              <span>${timeLabel(q.settings)}</span>
              ${done ? `<span>Dikerjakan ${done}x</span>` : ""}
            </div>
            <button class="btn btn-primary btn-sm" data-join="${esc(q.id)}" ${locked ? "disabled" : ""} type="button">
              ${locked ? "Sudah dikerjakan" : done ? "Kerjakan Lagi" : "Kerjakan"}
            </button>
          </article>`;
      }).join("")
    : `<div class="empty">Belum ada kuis yang tersedia untuk dikerjakan.</div>`;

  const history = [...myAttempts].sort((a, b) => b.finishedAt - a.finishedAt);
  $("#history-list").innerHTML = history.length
    ? history.map((a) => {
        const released = isReleased(Store.getQuiz(a.quizId), a);
        const scoreHtml = released
          ? `<span class="history-score">${percentOf(a)}</span>`
          : `<span class="tag tag-warn">${a.status === "pending" ? "Menunggu penilaian" : "Nilai ditahan guru"}</span>`;
        return `
          <div class="history-item">
            <div class="grow">
              <h4>${esc(a.quizTitle)}</h4>
              <p class="small muted">${formatDate(a.finishedAt)} · ${formatDuration(a.durationSec)}</p>
            </div>
            ${scoreHtml}
            <button class="btn btn-ghost btn-sm" data-attempt="${a.id}" type="button">Lihat</button>
          </div>`;
      }).join("")
    : `<div class="empty">Kamu belum pernah mengerjakan kuis.</div>`;
}

// ===== Bergabung ke kuis =====
async function joinQuiz(quizId) {
  quizId = String(quizId).trim();
  const quiz = Store.getQuiz(quizId) || Store.getQuizByPin(quizId);
  if (!quiz) {
    toast("Kuis tidak ditemukan. Periksa kembali tautan yang diberikan.", "error");
    return false;
  }
  if (!quiz.active) {
    toast("Kuis ini sedang ditutup oleh guru.", "error");
    return false;
  }
  if (!quiz.questions.length) {
    toast("Kuis ini belum memiliki soal.", "error");
    return false;
  }
  const alreadyDone = Store.attemptsByNim(student.nim).some((a) => a.quizId === quiz.id);
  if (alreadyDone && !quiz.settings.allowRetry) {
    toast("Kamu sudah mengerjakan kuis ini dan tidak bisa mengulang.", "error");
    return false;
  }

  const typeCounts = quiz.questions.reduce((counts, question) => {
    counts[TYPE_LABEL[question.type]] = (counts[TYPE_LABEL[question.type]] || 0) + 1;
    return counts;
  }, {});
  const typeSummary = Object.entries(typeCounts)
    .map(([type, count]) => `${esc(type)} (${count})`)
    .join(", ");
  const confirmed = await openModal({
    title: "Konfirmasi sebelum mulai",
    html: `
      <p>Kuis <strong>${esc(quiz.title)}</strong> berisi <strong>${quiz.questions.length} soal</strong>.</p>
      <p class="small"><strong>Tipe soal:</strong> ${typeSummary}</p>
      <p class="small"><strong>Waktu pengerjaan:</strong> ${esc(timeLabel(quiz.settings))}</p>
      <p class="small muted">Pastikan kamu siap sebelum mulai. Waktu akan berjalan setelah konfirmasi.</p>`,
    confirmText: "Mulai mengerjakan",
    cancelText: "Kembali"
  });
  if (!confirmed) return false;

  startRun(quiz);
  return true;
}

// ===== Mulai / lanjutkan kuis =====
function startRun(quiz) {
  const ids = quiz.questions.map((q) => q.id);
  const now = Date.now();
  const s = quiz.settings;

  run = {
    quiz: clone(quiz), // salinan: perubahan guru di tengah jalan tidak mengganggu siswa
    student: { ...student },
    order: s.shuffleQuestions ? shuffle(ids) : ids,
    current: 0,
    answers: {},   // { idSoal: jawaban }
    flags: {},     // { idSoal: true } untuk Mark for Review
    locked: {},    // { idSoal: true } jawaban yang sudah dikunci
    startedAt: now,
    deadline: s.timeMode === "total" ? now + s.totalMinutes * 60000 : null,
    qDeadline: s.timeMode === "perQuestion" ? now + s.perQuestionSeconds * 1000 : null
  };

  saveRun();
  openQuizView();
}

function resumeRun(active) {
  run = active;
  toast("Melanjutkan kuis yang belum selesai.", "info");
  openQuizView();
}

function saveRun() {
  Store.setActive(run);
}

function openQuizView() {
  showView("view-quiz");
  history.pushState({ quiz: true }, "", location.pathname);
  renderQuestion();
  startTimer();
}

function currentQuestion() {
  const id = run.order[run.current];
  return run.quiz.questions.find((q) => q.id === id);
}

function isAnswered(id) {
  return !isEmptyAnswer(run.answers[id]);
}

function isPerQuestionMode() {
  return run.quiz.settings.timeMode === "perQuestion";
}

// ===== Menampilkan soal =====
function renderQuestion() {
  const q = currentQuestion();
  const total = run.order.length;
  const locked = !!run.locked[q.id];
  const value = run.answers[q.id];

  $("#quiz-title").textContent = run.quiz.title;
  $("#q-number").textContent = `Soal ${run.current + 1} dari ${total}`;
  $("#q-type").textContent = TYPE_LABEL[q.type];
  $("#q-points").textContent = `${q.points} poin`;
  $("#q-text").textContent = q.text;
  $("#quiz-progress").style.width = `${((run.current + 1) / total) * 100}%`;

  const box = $("#q-answer");
  if (q.type === "short") {
    box.innerHTML = `<textarea id="short-input" class="short-input" maxlength="300" placeholder="Tulis jawabanmu di sini..." ${locked ? "disabled" : ""}></textarea>`;
    const input = $("#short-input");
    input.value = value || "";
    input.addEventListener("input", () => {
      run.answers[q.id] = input.value;
      saveRun();
      renderGrid();
    });
  } else {
    box.innerHTML = `
      <div class="choices" role="radiogroup">
        ${q.options.map((opt, i) => `
          <label class="choice">
            <input type="radio" name="choice" value="${i}" ${value === i ? "checked" : ""} ${locked ? "disabled" : ""}>
            <span class="choice-key">${String.fromCharCode(65 + i)}</span>
            <span class="choice-text">${esc(opt)}</span>
          </label>`).join("")}
      </div>`;
    box.querySelectorAll('input[name="choice"]').forEach((input) => {
      input.addEventListener("change", () => selectChoice(q, Number(input.value)));
    });
  }

  renderFeedback(q);

  const flagged = !!run.flags[q.id];
  $("#flag-btn").classList.toggle("active", flagged);
  $("#flag-btn").textContent = flagged ? "⚑ Ditandai" : "⚑ Tandai";

  $("#prev-btn").disabled = run.current === 0 || isPerQuestionMode();
  $("#next-btn").textContent = run.current === total - 1 ? "Selesai & Kumpulkan" : "Berikutnya →";

  renderGrid();
}

function selectChoice(q, index) {
  if (run.locked[q.id]) return;
  run.answers[q.id] = index;
  // Mode umpan balik instan: jawaban langsung dikunci
  if (run.quiz.settings.instantFeedback) run.locked[q.id] = true;
  saveRun();
  renderQuestion();
}

function renderFeedback(q) {
  const fb = $("#q-feedback");
  fb.className = "q-feedback";
  fb.innerHTML = "";

  if (!run.quiz.settings.instantFeedback) return;

  if (q.type === "short") {
    fb.innerHTML = `<p class="small muted">Jawaban singkat akan dinilai oleh guru.</p>`;
    return;
  }
  if (!run.locked[q.id]) return;

  const chosen = run.answers[q.id];
  const labels = document.querySelectorAll("#q-answer .choice");
  labels[q.answer]?.classList.add("is-correct");

  if (chosen === q.answer) {
    fb.classList.add("ok");
    fb.innerHTML = `<strong>Benar!</strong> ${esc(q.explanation || "")}`;
  } else {
    if (chosen !== undefined) labels[chosen]?.classList.add("is-wrong");
    fb.classList.add("bad");
    fb.innerHTML = `<strong>${chosen === undefined ? "Waktu habis." : "Salah."}</strong>
      Jawaban benar: ${esc(q.options[q.answer])}. ${esc(q.explanation || "")}`;
  }
}

function renderGrid() {
  const perQ = isPerQuestionMode();
  $("#q-grid").innerHTML = run.order.map((id, i) => {
    const classes = ["q-dot"];
    if (i === run.current) classes.push("current");
    if (isAnswered(id)) classes.push("answered");
    if (run.flags[id]) classes.push("flagged");
    const disabled = perQ && i !== run.current;
    return `<button class="${classes.join(" ")}" data-goto-q="${i}" ${disabled ? "disabled" : ""} type="button" aria-label="Soal ${i + 1}">${i + 1}</button>`;
  }).join("");
}

// ===== Navigasi =====
function goToQuestion(index) {
  if (!run || isPerQuestionMode()) return;
  if (index < 0 || index >= run.order.length) return;
  run.current = index;
  saveRun();
  renderQuestion();
}

function nextQuestion() {
  if (!run) return;
  if (run.current === run.order.length - 1) {
    requestSubmit();
    return;
  }
  if (isPerQuestionMode()) {
    run.locked[currentQuestion().id] = true; // soal yang dilewati tidak bisa dibuka lagi
    run.qDeadline = Date.now() + run.quiz.settings.perQuestionSeconds * 1000;
  }
  run.current++;
  saveRun();
  renderQuestion();
}

function toggleFlag() {
  const q = currentQuestion();
  run.flags[q.id] = !run.flags[q.id];
  saveRun();
  renderQuestion();
}

// ===== Timer countdown =====
function startTimer() {
  stopTimer();
  const mode = run.quiz.settings.timeMode;
  const timerEl = $("#timer");

  if (mode === "none") {
    timerEl.classList.add("hidden");
    return;
  }
  timerEl.classList.remove("hidden");
  $("#timer-label").textContent = mode === "total" ? "Sisa waktu" : "Waktu soal ini";
  tick();
  timerId = setInterval(tick, 250);
}

function stopTimer() {
  clearInterval(timerId);
  timerId = null;
}

function tick() {
  if (!run) {
    stopTimer();
    return;
  }
  const s = run.quiz.settings;
  const end = s.timeMode === "total" ? run.deadline : run.qDeadline;
  const remaining = Math.max(0, Math.ceil((end - Date.now()) / 1000));

  $("#timer-value").textContent = formatClock(remaining);
  $("#timer").classList.toggle("warning", remaining <= (s.timeMode === "total" ? 60 : 5));

  if (remaining > 0) return;

  if (s.timeMode === "total") {
    toast("Waktu habis! Jawaban dikumpulkan otomatis.", "error");
    finishRun();
    return;
  }

  // Mode per soal: kunci soal ini lalu pindah ke soal berikutnya
  run.locked[currentQuestion().id] = true;
  if (run.current < run.order.length - 1) {
    run.current++;
    run.qDeadline = Date.now() + s.perQuestionSeconds * 1000;
    saveRun();
    toast("Waktu soal habis, lanjut ke soal berikutnya.", "info");
    renderQuestion();
  } else {
    toast("Waktu habis! Jawaban dikumpulkan otomatis.", "error");
    finishRun();
  }
}

// ===== Mengumpulkan jawaban =====
async function requestSubmit() {
  if (!run) return;
  const unanswered = run.order.filter((id) => !isAnswered(id)).length;
  const flagged = run.order.filter((id) => run.flags[id]).length;

  const warnings = [];
  if (unanswered) warnings.push(`<li><strong>${unanswered}</strong> soal belum dijawab</li>`);
  if (flagged) warnings.push(`<li><strong>${flagged}</strong> soal masih ditandai untuk dicek ulang</li>`);

  const ok = await openModal({
    title: "Yakin ingin mengumpulkan?",
    html: `
      ${warnings.length ? `<ul class="info-list">${warnings.join("")}</ul>` : "<p>Semua soal sudah dijawab.</p>"}
      <p class="small muted">Setelah dikumpulkan, jawaban tidak bisa diubah lagi.</p>`,
    confirmText: "Ya, Kumpulkan",
    cancelText: "Periksa Lagi"
  });

  if (ok && run) finishRun();
}

function finishRun() {
  if (!run) return;
  stopTimer();
  closeModal(false);

  const quiz = run.quiz;
  const questions = run.order.map((id) => quiz.questions.find((q) => q.id === id));
  const graded = gradeAnswers(questions, run.answers);
  const now = Date.now();

  const attempt = {
    id: uid("att"),
    quizId: quiz.id,
    quizTitle: quiz.title,
    studentName: run.student.name,
    nim: run.student.nim,
    questions, // salinan soal untuk review & penilaian
    ...graded,
    startedAt: run.startedAt,
    finishedAt: now,
    durationSec: Math.round((now - run.startedAt) / 1000)
  };

  Store.addAttempt(attempt);
  Store.clearActive();
  run = null;
  renderResult(attempt.id);
}

// ===== Halaman hasil =====
function renderResult(attemptId) {
  const a = Store.getAttempt(attemptId);
  if (!a) {
    showView("view-student-login");
    return;
  }

  const quiz = Store.getQuiz(a.quizId);
  const released = isReleased(quiz, a);
  const canRetry = quiz && quiz.active && quiz.settings.allowRetry;
  let html;

  if (released) {
    const pct = percentOf(a);
    const correct = a.results.filter((r) => r.correct === true).length;
    const wrong = a.results.filter((r) => r.correct === false).length;
    html = `
      <p class="eyebrow">Hasil Kuis</p>
      <h2>${esc(a.quizTitle)}</h2>
      <div class="score-ring" style="--pct:${pct}"><span>${pct}</span><small>nilai</small></div>
      <p class="result-msg">${resultMessage(pct)}</p>
      <div class="result-stats">
        <div><strong>${a.score}/${a.maxScore}</strong><span>Poin</span></div>
        <div class="ok"><strong>${correct}</strong><span>Benar</span></div>
        <div class="bad"><strong>${wrong}</strong><span>Salah</span></div>
        <div><strong>${formatDuration(a.durationSec)}</strong><span>Waktu</span></div>
      </div>`;
  } else {
    const reason = a.status === "pending"
      ? "Ada jawaban singkat yang sedang dinilai oleh guru."
      : "Guru menahan nilai sampai semua jawaban selesai ditinjau.";
    html = `
      <p class="eyebrow">Hasil Kuis</p>
      <h2>${esc(a.quizTitle)}</h2>
      <div class="waiting-icon">⏳</div>
      <h3>Jawaban terkirim!</h3>
      <p class="muted">${reason} Cek lagi nanti di riwayat dashboard.</p>`;
  }

  html += `
    <p class="small muted">${esc(a.studentName)} · ${esc(a.nim)} · ${formatDate(a.finishedAt)}</p>
    <div class="result-actions">
      ${released ? `<button id="review-btn" class="btn btn-ghost" type="button">Review Jawaban</button>` : ""}
      ${canRetry ? `<button id="retry-btn" class="btn btn-ghost" data-quiz-id="${esc(quiz.id)}" type="button">Coba Lagi</button>` : ""}
      <button id="home-btn" class="btn btn-primary" data-quiz-id="${esc(quiz ? quiz.id : "")}" type="button">Kembali ke Halaman Kuis</button>
    </div>`;

  $("#result-content").innerHTML = html;
  const review = $("#review-list");
  review.classList.add("hidden");
  review.innerHTML = released ? renderReview(a) : "";
  showView("view-result");
}

// Accordion review jawaban
function renderReview(a) {
  return `<h3 class="section-title">Review Jawaban</h3>` + a.questions.map((q, i) => {
    const r = a.results.find((x) => x.questionId === q.id);
    let status = r.correct ? "ok" : "bad";
    if (q.type === "short" && r.points > 0 && r.points < q.points) status = "partial";

    const yours = q.type === "short"
      ? (r.value || "(kosong)")
      : (r.value === null || r.value === undefined ? "(tidak dijawab)" : q.options[r.value]);
    const key = q.type === "short" ? (q.answer || "-") : q.options[q.answer];

    return `
      <details class="acc ${status}">
        <summary>
          <span class="acc-num">${i + 1}</span>
          <span class="acc-q">${esc(q.text)}</span>
          <span class="acc-badge">${r.points}/${q.points}</span>
        </summary>
        <div class="acc-body">
          <p><span class="muted">Jawabanmu:</span> ${esc(yours)}</p>
          <p><span class="muted">${q.type === "short" ? "Contoh jawaban" : "Jawaban benar"}:</span> ${esc(key)}</p>
          ${q.explanation ? `<p class="explain">${esc(q.explanation)}</p>` : ""}
        </div>
      </details>`;
  }).join("");
}