// ===================================================
//  app.js — Titik awal aplikasi: navigasi, top bar, sesi
// ===================================================

const TEACHER_VIEWS = ["view-teacher-dash", "view-builder", "view-analytics"];
const PUBLIC_VIEWS = ["view-student-login", "view-teacher-login"];

function isTeacherView() {
  return TEACHER_VIEWS.includes(currentView);
}

function updateTopbar() {
  const onPublic = PUBLIC_VIEWS.includes(currentView);
  $("#topbar").classList.toggle("hidden", onPublic);
  if (onPublic) return;

  if (isTeacherView()) {
    $("#topbar-user").innerHTML = `<span class="role-pill teacher">Guru</span>`;
  } else if (student) {
    $("#topbar-user").textContent = `${student.name} · ${student.nim}`;
  }

  // Tidak bisa keluar di tengah kuis
  $("#logout-btn").classList.toggle("hidden", currentView === "view-quiz" || !isTeacherView());
}

function goHomeForCurrentRole() {
  if (currentView === "view-quiz") return;
  if (isTeacherView()) {
    renderTeacherDash();
    showView("view-teacher-dash");
  } else if (student) {
    const quiz = run && run.quiz;
    const resultButton = $("#home-btn");
    if (quiz) pendingQuizId = quiz.id;
    else if (resultButton) pendingQuizId = resultButton.dataset.quizId || null;
    $("#student-name").value = student.name;
    $("#student-nim").value = student.nim;
    showView("view-student-login");
  } else {
    showView("view-teacher-login");
  }
}

async function logout() {
  const teacher = isTeacherView();
  const ok = await openModal({
    title: "Keluar?",
    text: teacher ? "Kamu akan keluar dari mode guru." : "Kamu akan keluar dari akun siswa ini.",
    confirmText: "Keluar",
    cancelText: "Batal"
  });
  if (!ok) return;

  if (teacher) {
    teacherLogged = false;
    sessionStorage.removeItem(TEACHER_SESSION_KEY);
  } else {
    student = null;
    sessionStorage.removeItem("quizzy_student");
  }
  showView("view-teacher-login");
  if (teacher) document.querySelector('[data-auth-tab="login"]').click();
}

function init() {
  bindModal();
  bindStudentEvents();
  bindTeacherEvents();

  $("#brand-btn").addEventListener("click", goHomeForCurrentRole);
  $("#logout-btn").addEventListener("click", logout);

  // Tombol Back browser/HP saat kuis berjalan: tetap di halaman kuis
  window.addEventListener("popstate", () => {
    if (currentView === "view-quiz" && run) {
      history.pushState({ quiz: true }, "", location.pathname);
      toast("Kuis sedang berjalan. Tekan Kumpulkan untuk menyelesaikan.", "info");
    }
  });

  // Sinkron otomatis jika guru dan siswa dibuka di dua tab berbeda
  window.addEventListener("storage", (e) => {
    if (e.key !== STORAGE_KEY) return;
    if (currentView === "view-teacher-dash") renderTeacherDash();
    if (currentView === "view-analytics") renderAnalytics();
    if (currentView === "view-student-dash" && student) renderStudentDash();
  });

  Store.read(); // memastikan data contoh tersedia
  loadStudentSession();

  // Tautan kuis baru memakai ID; tautan PIN lama tetap didukung.
  const params = new URLSearchParams(location.search);
  const quizId = params.get("quiz");
  const legacyPin = params.get("pin");
  if (quizId !== null || legacyPin !== null) {
    pendingQuizId = quizId || legacyPin;
    if (student) {
      $("#student-name").value = student.name;
      $("#student-nim").value = student.nim;
    }
    showView("view-student-login");
    if (quizId !== null && !Store.getQuiz(quizId)) toast("Tautan kuis tidak valid.", "error");
    if (legacyPin !== null && !/^\d{6}$/.test(legacyPin)) toast("Tautan kuis tidak valid.", "error");
    return;
  }

  // Lanjutkan kuis yang belum selesai (misal setelah refresh)
  const active = Store.getActive();
  if (student && active && active.student && active.student.nim === student.nim) {
    afterStudentLogin();
    return;
  }

  if (teacherLogged) {
    renderTeacherDash();
    showView("view-teacher-dash");
  } else {
    showView("view-teacher-login");
    $("#teacher-login-username").focus();
  }
}

init();