// ===================================================
//  teacher.js — Sisi Guru: dashboard, quiz builder, impor soal,
//  penilaian manual, rilis nilai, analitik & ekspor CSV
// ===================================================

const TEACHER_ACCOUNTS_KEY = "quizzy_teacher_accounts_v1";
const TEACHER_SESSION_KEY = "quizzy_teacher";
const savedTeacherSession = sessionStorage.getItem(TEACHER_SESSION_KEY);
let teacherLogged = !!savedTeacherSession && savedTeacherSession !== "1";
let draft = null;            // kuis yang sedang dibuat/diedit
let analyticsQuizId = null;  // kuis yang sedang dilihat hasilnya

const DEFAULT_POINTS = { mc: 10, tf: 5, short: 15 };

const CSV_TEMPLATE = [
  "tipe,pertanyaan,opsi1,opsi2,opsi3,opsi4,jawaban,poin,pembahasan",
  "pg,Tag HTML untuk membuat paragraf adalah?,<p>,<para>,<pg>,<text>,1,10,Tag <p> digunakan untuk paragraf.",
  "bs,CSS adalah singkatan dari Cascading Style Sheets.,,,,,benar,5,",
  "singkat,Sebutkan method untuk mencetak ke console!,,,,,console.log(),15,"
].join("\n");

function readTeacherAccounts() {
  const raw = localStorage.getItem(TEACHER_ACCOUNTS_KEY);
  if (!raw) return [];
  const accounts = JSON.parse(raw);
  if (!Array.isArray(accounts)) throw new Error("Data akun guru tidak valid.");
  return accounts;
}

function createSalt() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function hashTeacherPassword(password, salt) {
  if (!crypto.subtle) throw new Error("Browser ini tidak mendukung keamanan akun.");
  const bytes = new TextEncoder().encode(`${salt}:${password}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function openTeacherDashboard(username) {
  teacherLogged = true;
  sessionStorage.setItem(TEACHER_SESSION_KEY, username);
  renderTeacherDash();
  showView("view-teacher-dash");
  toast(`Selamat datang, ${username}!`, "success");
}

// ===== Event listener sisi guru =====
function bindTeacherEvents() {
  document.querySelectorAll("[data-auth-tab]").forEach((tab) => {
    tab.addEventListener("click", () => {
      const selected = tab.dataset.authTab;
      document.querySelectorAll("[data-auth-tab]").forEach((item) => {
        const active = item === tab;
        item.classList.toggle("active", active);
        item.setAttribute("aria-selected", String(active));
      });
      document.querySelectorAll("[data-auth-panel]").forEach((panel) => {
        panel.classList.toggle("hidden", panel.dataset.authPanel !== selected);
      });
      $("#teacher-login-error").textContent = "";
      $("#teacher-register-error").textContent = "";
      $(`#teacher-${selected}-username`).focus();
    });
  });

  $("#teacher-login-form").addEventListener("submit", (e) => {
    e.preventDefault();
    loginTeacher();
  });

  $("#teacher-register-form").addEventListener("submit", (e) => {
    e.preventDefault();
    registerTeacher();
  });

  $("#new-quiz-btn").addEventListener("click", () => openBuilder(null));

  const list = $("#teacher-quiz-list");
  list.addEventListener("change", (e) => {
    const toggle = e.target.closest("[data-toggle]");
    if (!toggle) return;
    const quiz = Store.getQuiz(toggle.dataset.toggle);
    quiz.active = toggle.checked;
    Store.saveQuiz(quiz);
    toast(quiz.active ? `"${quiz.title}" dipublikasikan untuk siswa.` : `"${quiz.title}" ditarik dari publikasi.`, "info");
    renderTeacherDash();
  });
  list.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-act]");
    if (!btn) return;
    const id = btn.dataset.id;
    if (btn.dataset.act === "results") openAnalytics(id);
    if (btn.dataset.act === "edit") openBuilder(id);
    if (btn.dataset.act === "link") copyJoinLink(id);
    if (btn.dataset.act === "delete") deleteQuizFlow(id);
  });

  // Builder: info kuis
  $("#b-title").addEventListener("input", (e) => (draft.title = e.target.value));
  $("#b-desc").addEventListener("input", (e) => (draft.description = e.target.value));
  $("#b-category").addEventListener("change", (e) => (draft.category = e.target.value));

  // Builder: pengaturan
  $("#s-timeMode").addEventListener("change", (e) => {
    draft.settings.timeMode = e.target.value;
    syncTimeFields();
  });
  $("#s-totalMinutes").addEventListener("input", (e) => (draft.settings.totalMinutes = Number(e.target.value)));
  $("#s-perQuestionSeconds").addEventListener("input", (e) => (draft.settings.perQuestionSeconds = Number(e.target.value)));
  document.querySelectorAll('input[name="s-release"]').forEach((radio) => {
    radio.addEventListener("change", () => (draft.settings.releaseMode = radio.value));
  });
  ["instantFeedback", "shuffleQuestions", "allowRetry", "showInList"].forEach((key) => {
    $(`#s-${key}`).addEventListener("change", (e) => (draft.settings[key] = e.target.checked));
  });

  // Builder: soal
  const qWrap = $("#b-questions");
  qWrap.addEventListener("input", onQuestionInput);
  qWrap.addEventListener("change", onQuestionChange);
  qWrap.addEventListener("click", onQuestionClick);
  document.querySelectorAll("[data-add]").forEach((btn) => {
    btn.addEventListener("click", () => addQuestion(btn.dataset.add));
  });
  $("#save-quiz-btn").addEventListener("click", saveDraft);
  $("#builder-back").addEventListener("click", leaveBuilder);
  $("#import-btn").addEventListener("click", openImport);

  // Analitik
  $("#analytics-back").addEventListener("click", () => {
    renderTeacherDash();
    showView("view-teacher-dash");
  });
  $("#release-btn").addEventListener("click", toggleRelease);
  $("#export-btn").addEventListener("click", exportResults);
  $("#an-table").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-grade]");
    if (btn) openGrading(btn.dataset.grade);
  });
}

async function loginTeacher() {
  const username = $("#teacher-login-username").value.trim().toLowerCase();
  const password = $("#teacher-login-password").value;
  const error = $("#teacher-login-error");
  if (!username || !password) {
    error.textContent = "Username dan kata sandi wajib diisi.";
    return;
  }

  try {
    const account = readTeacherAccounts().find((item) => item.username === username);
    if (!account || await hashTeacherPassword(password, account.salt) !== account.passwordHash) {
      error.textContent = "Username atau kata sandi salah.";
      return;
    }
    $("#teacher-login-form").reset();
    error.textContent = "";
    openTeacherDashboard(account.username);
  } catch (err) {
    console.error("Gagal memverifikasi akun guru.", err);
    error.textContent = err.message || "Akun tidak dapat diverifikasi.";
  }
}

async function registerTeacher() {
  const username = $("#teacher-register-username").value.trim().toLowerCase();
  const password = $("#teacher-register-password").value;
  const error = $("#teacher-register-error");

  if (!/^[a-z0-9._-]{3,30}$/.test(username)) {
    error.textContent = "Username harus 3–30 karakter dan hanya boleh memakai huruf, angka, titik, garis bawah, atau tanda hubung.";
    return;
  }
  if (password.length < 6) {
    error.textContent = "Kata sandi minimal 6 karakter.";
    return;
  }

  try {
    const accounts = readTeacherAccounts();
    if (accounts.some((account) => account.username === username)) {
      error.textContent = "Username sudah digunakan.";
      return;
    }

    const salt = createSalt();
    const passwordHash = await hashTeacherPassword(password, salt);
    accounts.push({ username, salt, passwordHash });
    localStorage.setItem(TEACHER_ACCOUNTS_KEY, JSON.stringify(accounts));
    $("#teacher-register-form").reset();
    error.textContent = "";
    openTeacherDashboard(username);
  } catch (err) {
    console.error("Gagal menyimpan akun guru.", err);
    error.textContent = err.message || "Akun gagal disimpan di browser ini.";
  }
}

// ===== Dashboard guru =====
function renderTeacherDash() {
  const quizzes = Store.quizzes();
  const attempts = Store.attempts();
  const graded = attempts.filter((a) => a.status === "graded");
  const pending = attempts.length - graded.length;
  const avg = graded.length ? Math.round(graded.reduce((sum, a) => sum + percentOf(a), 0) / graded.length) : "–";

  const stats = [
    ["Total Kuis", quizzes.length],
    ["Kuis Aktif", quizzes.filter((q) => q.active).length],
    ["Total Pengerjaan", attempts.length],
    ["Rata-rata Nilai", avg],
    ["Perlu Dinilai", pending, pending > 0]
  ];
  $("#teacher-stats").innerHTML = stats.map(([label, value, highlight]) =>
    `<div class="stat ${highlight ? "highlight" : ""}"><strong>${value}</strong><span>${label}</span></div>`
  ).join("");

  $("#teacher-quiz-list").innerHTML = quizzes.length
    ? quizzes.map((q) => {
        const qAttempts = attempts.filter((a) => a.quizId === q.id);
        const qPending = qAttempts.filter((a) => a.status === "pending").length;
        return `
          <article class="t-quiz">
            <div>
              <div class="t-quiz-title">
                <h4>${esc(q.title)}</h4>
                <span class="tag">${esc(q.category)}</span>
                ${qPending ? `<span class="tag tag-warn">${qPending} perlu dinilai</span>` : ""}
              </div>
              <p class="small muted">${q.questions.length} soal · ${timeLabel(q.settings)} · ${qAttempts.length} pengerjaan</p>
            </div>
            <div class="pin-box"><span class="small muted">PIN</span><strong>${esc(q.pin)}</strong></div>
            <label class="switch">
              <input type="checkbox" data-toggle="${q.id}" ${q.active ? "checked" : ""}>
              <span class="switch-track"></span>
              <span>${q.active ? "Dipublikasikan" : "Draft"}</span>
            </label>
            <div class="t-quiz-actions">
              <button class="btn btn-primary btn-sm" data-act="results" data-id="${q.id}" type="button">Hasil &amp; Analitik</button>
              <button class="btn btn-ghost btn-sm" data-act="edit" data-id="${q.id}" type="button">Edit</button>
              <button class="btn btn-ghost btn-sm" data-act="link" data-id="${q.id}" ${q.active ? "" : "disabled"} type="button">${q.active ? "Bagikan Link" : "Publikasikan dulu"}</button>
              <button class="btn btn-ghost btn-sm btn-danger-ghost" data-act="delete" data-id="${q.id}" type="button">Hapus</button>
            </div>
          </article>`;
      }).join("")
    : `<div class="empty">Belum ada kuis. Klik "+ Buat Kuis" untuk memulai.</div>`;
}

async function copyJoinLink(id) {
  const quiz = Store.getQuiz(id);
  if (!quiz || !quiz.active) {
    toast("Publikasikan kuis terlebih dahulu sebelum membagikan link.", "error");
    return;
  }
  const link = `${location.href.split(/[?#]/)[0]}?pin=${quiz.pin}`;
  try {
    await navigator.clipboard.writeText(link);
    toast("Link undangan disalin!", "success");
  } catch {
    openModal({
      title: "Link Undangan",
      html: `<p class="small muted">Salin link berikut lalu bagikan ke siswa:</p>
             <input type="text" readonly value="${esc(link)}" onclick="this.select()">`,
      confirmText: "Tutup",
      cancelText: null
    });
  }
}

async function deleteQuizFlow(id) {
  const quiz = Store.getQuiz(id);
  const count = Store.attemptsByQuiz(id).length;
  const ok = await openModal({
    title: "Hapus kuis?",
    html: `<p>Kuis <strong>${esc(quiz.title)}</strong> beserta <strong>${count}</strong> data pengerjaan siswa akan dihapus permanen.</p>`,
    confirmText: "Hapus",
    cancelText: "Batal",
    danger: true
  });
  if (!ok) return;
  Store.deleteQuiz(id);
  toast("Kuis dihapus.", "info");
  renderTeacherDash();
}

// ===== Quiz builder =====
function openBuilder(quizId) {
  if (quizId) {
    draft = clone(Store.getQuiz(quizId));
    $("#builder-heading").textContent = "Edit Kuis";
  } else {
    draft = {
      id: uid("quiz"),
      title: "",
      description: "",
      category: "Campuran",
      pin: Store.newPin(),
      active: false,
      resultsReleased: false,
      createdAt: Date.now(),
      settings: defaultSettings(),
      questions: []
    };
    $("#builder-heading").textContent = "Buat Kuis Baru";
  }

  $("#b-title").value = draft.title;
  $("#b-desc").value = draft.description;
  $("#b-category").value = draft.category;

  const s = draft.settings;
  $("#s-timeMode").value = s.timeMode;
  $("#s-totalMinutes").value = s.totalMinutes;
  $("#s-perQuestionSeconds").value = s.perQuestionSeconds;
  document.querySelectorAll('input[name="s-release"]').forEach((r) => (r.checked = r.value === s.releaseMode));
  ["instantFeedback", "shuffleQuestions", "allowRetry", "showInList"].forEach((key) => {
    $(`#s-${key}`).checked = !!s[key];
  });

  const attemptCount = quizId ? Store.attemptsByQuiz(quizId).length : 0;
  $("#b-pin-info").innerHTML = `PIN kuis: <strong>${draft.pin}</strong>` +
    (attemptCount ? `<br><span class="muted">Sudah ada ${attemptCount} pengerjaan. Mengubah soal tidak memengaruhi nilai yang sudah ada.</span>` : "");

  syncTimeFields();
  renderBuilderQuestions();
  showView("view-builder");
}

function syncTimeFields() {
  $("#s-total-wrap").classList.toggle("hidden", draft.settings.timeMode !== "total");
  $("#s-per-wrap").classList.toggle("hidden", draft.settings.timeMode !== "perQuestion");
}

function newQuestion(type) {
  const q = { id: uid("q"), type, text: "", options: [], answer: null, points: DEFAULT_POINTS[type], explanation: "" };
  return applyType(q, type);
}

// Menyesuaikan struktur soal saat tipenya diganti
function applyType(q, type) {
  q.type = type;
  if (type === "mc") {
    q.options = q.options.length >= 2 && !(q.options[0] === "Benar" && q.options[1] === "Salah")
      ? q.options
      : ["", "", "", ""];
    q.answer = Number.isInteger(q.answer) && q.answer < q.options.length ? q.answer : 0;
  } else if (type === "tf") {
    q.options = ["Benar", "Salah"];
    q.answer = q.answer === 1 ? 1 : 0;
  } else {
    q.options = [];
    q.answer = typeof q.answer === "string" ? q.answer : "";
  }
  return q;
}

function renderBuilderQuestions() {
  const wrap = $("#b-questions");
  wrap.innerHTML = draft.questions.length
    ? draft.questions.map((q, i) => questionEditor(q, i)).join("")
    : `<div class="empty">Belum ada soal. Tambahkan dengan tombol di bawah atau impor dari CSV/JSON.</div>`;
  $("#b-count").textContent = draft.questions.length;
  updateTotalPoints();
}

function updateTotalPoints() {
  const total = draft.questions.reduce((sum, q) => sum + (Number(q.points) || 0), 0);
  $("#b-total-points").textContent = `Total ${total} poin`;
}

function questionEditor(q, i) {
  const last = i === draft.questions.length - 1;
  let answerPart = "";

  if (q.type === "mc") {
    answerPart = `
      <div class="answer-block">
        <div class="opt-list">
          ${q.options.map((opt, oi) => `
            <div class="opt-row">
              <label class="opt-correct" title="Tandai sebagai jawaban benar">
                <input type="radio" name="ans-${q.id}" data-qid="${q.id}" data-field="answer" value="${oi}" ${q.answer === oi ? "checked" : ""}>
                <span>${String.fromCharCode(65 + oi)}</span>
              </label>
              <input type="text" data-qid="${q.id}" data-field="option" data-index="${oi}" value="${esc(opt)}" placeholder="Pilihan ${String.fromCharCode(65 + oi)}">
            </div>`).join("")}
        </div>
        <p class="hint">Klik huruf untuk menandai jawaban yang benar (berwarna hijau).</p>
      </div>`;
  } else if (q.type === "tf") {
    answerPart = `
      <div class="answer-block">
        <div class="tf-row">
          ${["Benar", "Salah"].map((label, oi) => `
            <label class="opt-correct">
              <input type="radio" name="ans-${q.id}" data-qid="${q.id}" data-field="answer" value="${oi}" ${q.answer === oi ? "checked" : ""}>
              <span>${label}</span>
            </label>`).join("")}
        </div>
        <p class="hint">Pilih kunci jawaban yang benar.</p>
      </div>`;
  } else {
    answerPart = `
      <label class="field">
        <span>Kunci / contoh jawaban (acuan saat menilai)</span>
        <input type="text" data-qid="${q.id}" data-field="answer" value="${esc(q.answer)}" placeholder="Contoh: console.log()">
      </label>`;
  }

  return `
    <article class="q-editor" data-qid="${q.id}">
      <div class="q-editor-head">
        <span class="q-editor-num">${i + 1}</span>
        <select data-qid="${q.id}" data-field="type" aria-label="Tipe soal">
          ${Object.entries(TYPE_LABEL).map(([value, label]) =>
            `<option value="${value}" ${q.type === value ? "selected" : ""}>${label}</option>`).join("")}
        </select>
        <label class="points-field">Poin
          <input type="number" min="1" max="100" data-qid="${q.id}" data-field="points" value="${q.points}">
        </label>
        <div class="q-editor-tools">
          <button class="icon-btn" data-move="-1" data-qid="${q.id}" ${i === 0 ? "disabled" : ""} type="button" aria-label="Naikkan">↑</button>
          <button class="icon-btn" data-move="1" data-qid="${q.id}" ${last ? "disabled" : ""} type="button" aria-label="Turunkan">↓</button>
          <button class="icon-btn danger" data-remove="${q.id}" type="button" aria-label="Hapus soal">✕</button>
        </div>
      </div>
      <label class="field">
        <span>Pertanyaan</span>
        <textarea rows="2" data-qid="${q.id}" data-field="text" placeholder="Tulis pertanyaan...">${esc(q.text)}</textarea>
      </label>
      ${answerPart}
      <label class="field">
        <span>Pembahasan (opsional)</span>
        <input type="text" data-qid="${q.id}" data-field="explanation" value="${esc(q.explanation || "")}" placeholder="Ditampilkan saat siswa me-review jawaban">
      </label>
    </article>`;
}

function findDraftQuestion(id) {
  return draft.questions.find((q) => q.id === id);
}

function onQuestionInput(e) {
  const el = e.target;
  const q = findDraftQuestion(el.dataset.qid);
  if (!q) return;
  switch (el.dataset.field) {
    case "text": q.text = el.value; break;
    case "explanation": q.explanation = el.value; break;
    case "option": q.options[Number(el.dataset.index)] = el.value; break;
    case "points": q.points = Number(el.value); updateTotalPoints(); break;
    case "answer": if (q.type === "short") q.answer = el.value; break;
  }
}

function onQuestionChange(e) {
  const el = e.target;
  const q = findDraftQuestion(el.dataset.qid);
  if (!q) return;
  if (el.dataset.field === "type") {
    applyType(q, el.value);
    q.points = DEFAULT_POINTS[el.value];
    renderBuilderQuestions();
  }
  if (el.dataset.field === "answer" && q.type !== "short") {
    q.answer = Number(el.value);
  }
}

async function onQuestionClick(e) {
  const removeBtn = e.target.closest("[data-remove]");
  if (removeBtn) {
    const index = draft.questions.findIndex((q) => q.id === removeBtn.dataset.remove);
    const ok = await openModal({ title: "Hapus soal?", text: `Soal nomor ${index + 1} akan dihapus.`, confirmText: "Hapus", danger: true });
    if (!ok) return;
    draft.questions.splice(index, 1);
    renderBuilderQuestions();
    return;
  }

  const moveBtn = e.target.closest("[data-move]");
  if (moveBtn) {
    const index = draft.questions.findIndex((q) => q.id === moveBtn.dataset.qid);
    const target = index + Number(moveBtn.dataset.move);
    if (target < 0 || target >= draft.questions.length) return;
    [draft.questions[index], draft.questions[target]] = [draft.questions[target], draft.questions[index]];
    renderBuilderQuestions();
  }
}

function addQuestion(type) {
  const q = newQuestion(type);
  draft.questions.push(q);
  renderBuilderQuestions();
  const el = document.querySelector(`.q-editor[data-qid="${q.id}"]`);
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  el.querySelector("textarea").focus({ preventScroll: true });
}

function validateDraft() {
  if (!draft.title.trim()) return "Judul kuis wajib diisi.";
  if (!draft.questions.length) return "Tambahkan minimal satu soal.";

  for (let i = 0; i < draft.questions.length; i++) {
    const q = draft.questions[i];
    const label = `Soal ${i + 1}`;
    if (!q.text.trim()) return `${label}: pertanyaan masih kosong.`;
    if (!Number.isInteger(q.points) || q.points < 1 || q.points > 100) return `${label}: poin harus angka bulat 1–100.`;
    if (q.type === "mc" && q.options.some((opt) => !String(opt).trim())) return `${label}: semua pilihan jawaban wajib diisi.`;
  }

  const s = draft.settings;
  if (s.timeMode === "total" && (!Number.isInteger(s.totalMinutes) || s.totalMinutes < 1 || s.totalMinutes > 180)) {
    return "Total waktu harus 1–180 menit.";
  }
  if (s.timeMode === "perQuestion" && (!Number.isInteger(s.perQuestionSeconds) || s.perQuestionSeconds < 5 || s.perQuestionSeconds > 600)) {
    return "Waktu per soal harus 5–600 detik.";
  }
  return null;
}

function saveDraft() {
  const error = validateDraft();
  if (error) {
    toast(error, "error");
    return;
  }

  draft.title = draft.title.trim();
  draft.description = draft.description.trim();
  draft.questions.forEach((q) => {
    q.text = q.text.trim();
    q.explanation = (q.explanation || "").trim();
    if (q.type === "mc") q.options = q.options.map((opt) => String(opt).trim());
    if (q.type === "short") q.answer = String(q.answer).trim();
  });

  Store.saveQuiz(clone(draft));
  toast(`Kuis berhasil disimpan! PIN: ${draft.pin}`, "success");
  draft = null;
  renderTeacherDash();
  showView("view-teacher-dash");
}

async function leaveBuilder() {
  const ok = await openModal({
    title: "Tinggalkan halaman ini?",
    text: "Perubahan yang belum disimpan akan hilang.",
    confirmText: "Tinggalkan",
    cancelText: "Tetap di sini"
  });
  if (!ok) return;
  draft = null;
  renderTeacherDash();
  showView("view-teacher-dash");
}

// ===== Impor soal (bulk upload CSV / JSON) =====
async function openImport() {
  let imported = null;

  const modalPromise = openModal({
    title: "Impor Soal",
    wide: true,
    html: `
      <p class="small">Tempel data <strong>CSV</strong> atau <strong>JSON</strong> di bawah, atau pilih file.</p>
      <input type="file" id="import-file" accept=".csv,.json,.txt">
      <textarea id="import-text" class="mono" rows="8" placeholder="tipe,pertanyaan,opsi1,opsi2,opsi3,opsi4,jawaban,poin,pembahasan"></textarea>
      <details class="format-help">
        <summary>Lihat format CSV</summary>
        <pre>${esc(CSV_TEMPLATE)}</pre>
        <p class="small muted">Tipe: <strong>pg</strong> (pilihan ganda), <strong>bs</strong> (benar/salah), <strong>singkat</strong>.
        Jawaban pg: nomor 1–4 atau huruf A–D. Jawaban bs: benar/salah. Jawaban singkat: teks kunci.
        Pemisah boleh koma (,) atau titik koma (;).</p>
      </details>
      <details class="format-help">
        <summary>Lihat format JSON</summary>
        <pre>[{"type":"mc","text":"Tag untuk paragraf?","options":["&lt;p&gt;","&lt;br&gt;","&lt;hr&gt;","&lt;b&gt;"],"answer":0,"points":10}]</pre>
        <p class="small muted">Untuk JSON, answer pilihan ganda memakai indeks mulai dari 0.</p>
      </details>
      <div><button type="button" id="template-btn" class="btn btn-ghost btn-sm">Unduh Template CSV</button></div>`,
    confirmText: "Impor",
    cancelText: "Batal",
    onConfirm: (body) => {
      try {
        const questions = parseImport(body.querySelector("#import-text").value);
        if (!questions.length) throw new Error("Tidak ada soal yang terbaca.");
        imported = questions;
      } catch (err) {
        setModalError(err.message);
        return false;
      }
    }
  });

  $("#import-file").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => ($("#import-text").value = reader.result);
    reader.readAsText(file);
  });
  $("#template-btn").addEventListener("click", () => {
    downloadText("template-soal-quizzy.csv", "\ufeff" + CSV_TEMPLATE, "text/csv;charset=utf-8");
  });

  const ok = await modalPromise;
  if (ok && imported) {
    draft.questions.push(...imported);
    renderBuilderQuestions();
    toast(`${imported.length} soal berhasil diimpor.`, "success");
  }
}

function parseImport(text) {
  const trimmed = text.trim().replace(/^\ufeff/, "");
  if (!trimmed) throw new Error("Data masih kosong.");
  return trimmed.startsWith("[") || trimmed.startsWith("{")
    ? parseJsonQuestions(trimmed)
    : parseCsvQuestions(trimmed);
}

function normalizeType(type) {
  const t = normalizeText(type);
  if (["mc", "pg", "pilihan ganda", "pilihan_ganda", "multiple choice"].includes(t)) return "mc";
  if (["tf", "bs", "benar/salah", "benar salah", "benar_salah", "true/false"].includes(t)) return "tf";
  if (["short", "singkat", "jawaban singkat", "isian", "esai"].includes(t)) return "short";
  return null;
}

function parseTrueFalse(value) {
  if (value === true || value === 0) return 0;
  if (value === false || value === 1) return 1;
  const v = normalizeText(value);
  if (["benar", "b", "true", "t", "ya"].includes(v)) return 0;
  if (["salah", "s", "false", "f", "tidak"].includes(v)) return 1;
  return null;
}

function makeQuestion({ type, text, options, answer, points, explanation }, label) {
  const t = normalizeType(type);
  if (!t) throw new Error(`${label}: tipe soal "${type}" tidak dikenal.`);

  const questionText = String(text ?? "").trim();
  if (!questionText) throw new Error(`${label}: pertanyaan kosong.`);

  const pts = points === undefined || points === null || String(points).trim() === "" ? DEFAULT_POINTS[t] : Number(points);
  if (!Number.isInteger(pts) || pts < 1 || pts > 100) throw new Error(`${label}: poin harus angka bulat 1–100.`);

  const q = { id: uid("q"), type: t, text: questionText, options: [], answer: null, points: pts, explanation: String(explanation ?? "").trim() };

  if (t === "mc") {
    q.options = (options || []).map((o) => String(o).trim()).filter(Boolean);
    if (q.options.length < 2) throw new Error(`${label}: pilihan ganda minimal 2 opsi.`);
    if (!Number.isInteger(answer) || answer < 0 || answer >= q.options.length) throw new Error(`${label}: kunci jawaban tidak valid.`);
    q.answer = answer;
  } else if (t === "tf") {
    q.options = ["Benar", "Salah"];
    if (answer !== 0 && answer !== 1) throw new Error(`${label}: jawaban benar/salah harus "benar" atau "salah".`);
    q.answer = answer;
  } else {
    q.answer = String(answer ?? "").trim();
  }
  return q;
}

function parseJsonQuestions(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("Format JSON tidak valid.");
  }
  if (!Array.isArray(data)) data = data.questions;
  if (!Array.isArray(data)) throw new Error("JSON harus berupa array soal.");

  return data.map((item, i) => {
    const type = normalizeType(item.type);
    let answer = item.answer;
    if (type === "tf") answer = parseTrueFalse(item.answer);
    return makeQuestion({
      type: item.type,
      text: item.text ?? item.question,
      options: item.options,
      answer,
      points: item.points,
      explanation: item.explanation
    }, `Soal ${i + 1}`);
  });
}

function parseCsvQuestions(text) {
  const rows = parseCsv(text);
  if (rows.length && ["tipe", "type"].includes(normalizeText(rows[0][0]))) rows.shift();

  return rows.map((cells, i) => {
    const [type, question, o1, o2, o3, o4, jawaban, poin, pembahasan] = cells.map((c) => (c ?? "").trim());
    const t = normalizeType(type);
    let answer = jawaban;

    if (t === "mc") {
      if (/^[a-d]$/i.test(jawaban)) answer = jawaban.toUpperCase().charCodeAt(0) - 65;
      else answer = Number.parseInt(jawaban, 10) - 1;
    } else if (t === "tf") {
      answer = parseTrueFalse(jawaban);
    }

    return makeQuestion({
      type,
      text: question,
      options: [o1, o2, o3, o4],
      answer,
      points: poin,
      explanation: pembahasan
    }, `Baris ${i + 1}`);
  });
}

// Pembaca CSV sederhana yang mendukung tanda kutip dan pemisah , atau ;
function parseCsv(text) {
  const firstLine = text.split(/\r?\n/)[0];
  const delimiter = firstLine.split(";").length > firstLine.split(",").length ? ";" : ",";
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === delimiter) {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += c;
    }
  }
  if (field !== "" || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => cell.trim() !== ""));
}

// ===== Hasil & analitik =====
function openAnalytics(quizId) {
  analyticsQuizId = quizId;
  renderAnalytics();
  showView("view-analytics");
}

function renderAnalytics() {
  const quiz = Store.getQuiz(analyticsQuizId);
  if (!quiz) {
    renderTeacherDash();
    showView("view-teacher-dash");
    return;
  }

  const attempts = Store.attemptsByQuiz(quiz.id).sort((a, b) => b.finishedAt - a.finishedAt);
  const graded = attempts.filter((a) => a.status === "graded");
  const percents = graded.map(percentOf);
  const pending = attempts.length - graded.length;

  $("#an-title").textContent = quiz.title;

  // Kontrol rilis nilai
  const releaseBtn = $("#release-btn");
  if (quiz.settings.releaseMode === "manual") {
    releaseBtn.classList.remove("hidden");
    releaseBtn.textContent = quiz.resultsReleased ? "Tahan Nilai Lagi" : "Rilis Nilai";
    $("#an-release-status").textContent = quiz.resultsReleased
      ? "Status: nilai sudah dirilis. Siswa bisa melihat nilai yang sudah selesai dinilai."
      : "Status: nilai ditahan. Siswa belum bisa melihat nilai.";
  } else {
    releaseBtn.classList.add("hidden");
    $("#an-release-status").textContent = "Mode rilis: nilai langsung tampil setelah selesai dinilai.";
  }

  const stats = [
    ["Peserta", new Set(attempts.map((a) => a.nim)).size],
    ["Pengerjaan", attempts.length],
    ["Rata-rata", percents.length ? Math.round(percents.reduce((s, p) => s + p, 0) / percents.length) : "–"],
    ["Tertinggi", percents.length ? Math.max(...percents) : "–"],
    ["Terendah", percents.length ? Math.min(...percents) : "–"],
    ["Perlu Dinilai", pending, pending > 0]
  ];
  $("#an-stats").innerHTML = stats.map(([label, value, highlight]) =>
    `<div class="stat ${highlight ? "highlight" : ""}"><strong>${value}</strong><span>${label}</span></div>`
  ).join("");

  $("#an-table").innerHTML = attempts.length
    ? attempts.map((a) => {
        const isPending = a.status === "pending";
        let badge;
        if (isPending) badge = `<span class="tag tag-warn">Perlu dinilai</span>`;
        else if (isReleased(quiz, a)) badge = `<span class="tag tag-ok">Dirilis</span>`;
        else badge = `<span class="tag">Ditahan</span>`;
        return `
          <tr>
            <td>${esc(a.studentName)}</td>
            <td>${esc(a.nim)}</td>
            <td>${a.score}${isPending ? "+" : ""}/${a.maxScore}</td>
            <td><strong>${isPending ? "–" : percentOf(a)}</strong></td>
            <td>${formatDuration(a.durationSec)}</td>
            <td>${formatDate(a.finishedAt)}</td>
            <td>${badge}</td>
            <td><button class="btn btn-sm ${isPending ? "btn-primary" : "btn-ghost"}" data-grade="${a.id}" type="button">${isPending ? "Nilai" : "Detail"}</button></td>
          </tr>`;
      }).join("")
    : `<tr><td colspan="8" class="muted">Belum ada siswa yang mengerjakan kuis ini.</td></tr>`;

  // Analisis per soal (% siswa yang benar)
  $("#an-questions").innerHTML = quiz.questions.map((q, i) => {
    const results = attempts
      .map((a) => a.results.find((r) => r.questionId === q.id))
      .filter((r) => r && r.correct !== null);
    if (!results.length) {
      return `<div class="bar-row"><span class="q-label">${i + 1}. ${esc(q.text)}</span><span class="small muted">belum ada data</span><span></span></div>`;
    }
    const pct = Math.round((results.filter((r) => r.correct).length / results.length) * 100);
    const level = pct < 40 ? "low" : pct < 70 ? "mid" : "";
    return `
      <div class="bar-row">
        <span class="q-label" title="${esc(q.text)}">${i + 1}. ${esc(q.text)}</span>
        <div class="bar ${level}"><div style="width:${pct}%"></div></div>
        <strong>${pct}%</strong>
      </div>`;
  }).join("") || `<p class="muted">Kuis ini belum memiliki soal.</p>`;
}

async function toggleRelease() {
  const quiz = Store.getQuiz(analyticsQuizId);
  quiz.resultsReleased = !quiz.resultsReleased;
  Store.saveQuiz(quiz);
  const pending = Store.attemptsByQuiz(quiz.id).filter((a) => a.status === "pending").length;
  if (quiz.resultsReleased) {
    toast(pending ? `Nilai dirilis. ${pending} jawaban masih perlu dinilai.` : "Nilai dirilis ke siswa.", "success");
  } else {
    toast("Nilai ditahan kembali.", "info");
  }
  renderAnalytics();
}

// ===== Penilaian manual =====
async function openGrading(attemptId) {
  const a = Store.getAttempt(attemptId);
  if (!a) return;
  let updates = null;

  const hasShort = a.questions.some((q) => {
    const r = a.results.find((x) => x.questionId === q.id);
    return q.type === "short" && r.value;
  });

  const items = a.questions.map((q, i) => {
    const r = a.results.find((x) => x.questionId === q.id);

    if (q.type === "short") {
      const matches = r.value && q.answer && normalizeText(r.value) === normalizeText(q.answer);
      return `
        <div class="grade-item ${r.correct === null ? "pending" : ""}">
          <p class="grade-q">${i + 1}. ${esc(q.text)} <span class="tag">Jawaban Singkat</span></p>
          <p><span class="muted">Jawaban siswa:</span> ${esc(r.value || "(kosong)")}</p>
          <p><span class="muted">Kunci:</span> ${esc(q.answer || "-")} ${matches ? `<span class="tag tag-ok">Sama dengan kunci</span>` : ""}</p>
          <label class="points-field">Poin
            <input type="number" min="0" max="${q.points}" step="1" data-grade-q="${q.id}"
              value="${r.points ?? ""}" ${r.value ? "" : "disabled"} placeholder="0–${q.points}">
            <span class="muted">/ ${q.points}</span>
          </label>
        </div>`;
    }

    const yours = r.value === null ? "(tidak dijawab)" : q.options[r.value];
    return `
      <div class="grade-item">
        <p class="grade-q">${i + 1}. ${esc(q.text)}</p>
        <p><span class="muted">Jawaban:</span> ${esc(yours)}
          <span class="tag ${r.correct ? "tag-ok" : "tag-bad"}">${r.correct ? "Benar" : "Salah"}</span></p>
        <p class="small muted">Dinilai otomatis: ${r.points}/${q.points} poin</p>
      </div>`;
  }).join("");

  const ok = await openModal({
    title: "Penilaian Jawaban",
    wide: true,
    html: `
      <p class="small muted">${esc(a.studentName)} · ${esc(a.nim)} · ${formatDate(a.finishedAt)} · Skor saat ini ${a.score}/${a.maxScore}</p>
      <div class="grade-list">${items}</div>`,
    confirmText: hasShort ? "Simpan Nilai" : "Tutup",
    cancelText: hasShort ? "Batal" : null,
    onConfirm: (body) => {
      if (!hasShort) return;
      const result = {};
      for (const input of body.querySelectorAll("[data-grade-q]:not(:disabled)")) {
        const q = a.questions.find((x) => x.id === input.dataset.gradeQ);
        const raw = input.value.trim();
        if (raw === "") {
          result[q.id] = null; // belum dinilai
          continue;
        }
        const value = Number(raw);
        if (!Number.isInteger(value) || value < 0 || value > q.points) {
          setModalError(`Poin untuk "${q.text.slice(0, 40)}" harus angka bulat 0–${q.points}.`);
          return false;
        }
        result[q.id] = value;
      }
      updates = result;
    }
  });

  if (!ok || !updates) return;

  a.results.forEach((r) => {
    if (r.questionId in updates) {
      const value = updates[r.questionId];
      r.points = value;
      r.correct = value === null ? null : value > 0;
    }
  });
  Object.assign(a, summarize(a.questions, a.results));
  Store.updateAttempt(a);
  toast(a.status === "graded" ? "Nilai berhasil disimpan." : "Tersimpan. Masih ada soal yang belum dinilai.", "success");
  renderAnalytics();
}

// ===== Ekspor CSV =====
function csvCell(value) {
  const s = String(value ?? "");
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function exportResults() {
  const quiz = Store.getQuiz(analyticsQuizId);
  const attempts = Store.attemptsByQuiz(quiz.id).sort((a, b) => a.finishedAt - b.finishedAt);
  if (!attempts.length) {
    toast("Belum ada data untuk diekspor.", "error");
    return;
  }

  const header = ["Nama", "NIM", "Skor", "Skor Maksimal", "Nilai", "Benar", "Salah", "Status", "Durasi (detik)", "Mulai", "Selesai"];
  const rows = attempts.map((a) => [
    a.studentName,
    a.nim,
    a.score,
    a.maxScore,
    a.status === "graded" ? percentOf(a) : "",
    a.results.filter((r) => r.correct === true).length,
    a.results.filter((r) => r.correct === false).length,
    a.status === "graded" ? "Sudah dinilai" : "Perlu dinilai",
    a.durationSec,
    formatDate(a.startedAt),
    formatDate(a.finishedAt)
  ]);

  const csv = [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
  downloadText(`hasil-${slugify(quiz.title)}.csv`, "\ufeff" + csv, "text/csv;charset=utf-8");
  toast("File CSV berhasil diunduh.", "success");
}