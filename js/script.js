// ===================================================
//  QUIZZY - Logika Kuis
// ===================================================

// ===== 1. Ambil elemen dari HTML =====
const startScreen = document.getElementById("start-screen");
const quizScreen = document.getElementById("quiz-screen");
const resultScreen = document.getElementById("result-screen");

const startForm = document.getElementById("start-form");
const nameInput = document.getElementById("name-input");
const nimInput = document.getElementById("nim-input");
const errorMsg = document.getElementById("error-msg");

const playerInfo = document.getElementById("player-info");
const scoreEl = document.getElementById("score");
const progressBar = document.getElementById("progress-bar");
const questionNumber = document.getElementById("question-number");
const categoryEl = document.getElementById("category");
const questionText = document.getElementById("question-text");
const optionsEl = document.getElementById("options");
const feedbackEl = document.getElementById("feedback");
const nextBtn = document.getElementById("next-btn");

const resultPlayer = document.getElementById("result-player");
const finalScore = document.getElementById("final-score");
const totalQuestions = document.getElementById("total-questions");
const resultPercent = document.getElementById("result-percent");
const resultMessage = document.getElementById("result-message");
const restartBtn = document.getElementById("restart-btn");

// ===== 2. Variabel status kuis =====
let player = null;          // data pemain (dikunci setelah mulai)
let quizQuestions = [];     // soal yang sudah diacak
let currentIndex = 0;       // nomor soal sekarang
let score = 0;              // skor pemain
let hasAnswered = false;    // mencegah jawaban diganti
let quizStarted = false;    // dipakai untuk peringatan tombol Back

// ===== 3. Fungsi bantu =====

// Mengacak urutan array (algoritma Fisher-Yates)
function shuffle(array) {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Menampilkan satu section dan menyembunyikan yang lain
function showScreen(screen) {
  [startScreen, quizScreen, resultScreen].forEach((s) => s.classList.add("hidden"));
  screen.classList.remove("hidden");
}

// ===== 4. Halaman awal: validasi & kunci data pemain =====
startForm.addEventListener("submit", (e) => {
  e.preventDefault();

  const name = nameInput.value.trim();
  const nim = nimInput.value.trim();

  if (name === "" || nim === "") {
    errorMsg.textContent = "Nama dan NIM wajib diisi.";
    return;
  }

  if (!/^\d+$/.test(nim)) {
    errorMsg.textContent = "NIM hanya boleh berisi angka.";
    return;
  }

  errorMsg.textContent = "";

  // Data pemain dibekukan, tidak bisa diubah selama kuis
  player = Object.freeze({ name: name, nim: nim });
  nameInput.disabled = true;
  nimInput.disabled = true;

  startQuiz();
});

// ===== 5. Memulai kuis =====
function startQuiz() {
  quizQuestions = shuffle(questions);
  currentIndex = 0;
  score = 0;
  scoreEl.textContent = score;
  playerInfo.textContent = `${player.name} (${player.nim})`;

  // Tambah 1 riwayat agar tombol Back bisa ditahan
  quizStarted = true;
  history.pushState(null, "", location.href);

  showScreen(quizScreen);
  showQuestion();
}

// ===== 6. Menampilkan soal =====
function showQuestion() {
  hasAnswered = false;
  const q = quizQuestions[currentIndex];

  questionNumber.textContent = `Soal ${currentIndex + 1} dari ${quizQuestions.length}`;
  categoryEl.textContent = q.category;
  questionText.textContent = q.question;
  progressBar.style.width = `${(currentIndex / quizQuestions.length) * 100}%`;

  feedbackEl.textContent = "";
  feedbackEl.className = "feedback";
  nextBtn.classList.add("hidden");

  // Buat tombol pilihan jawaban
  optionsEl.innerHTML = "";
  q.options.forEach((option, index) => {
    const btn = document.createElement("button");
    btn.className = "option-btn";
    btn.textContent = option; // textContent agar tag seperti <a> tampil sebagai teks
    btn.addEventListener("click", () => checkAnswer(index));
    optionsEl.appendChild(btn);
  });
}

// ===== 7. Memeriksa jawaban =====
function checkAnswer(selectedIndex) {
  if (hasAnswered) return; // klik kedua diabaikan
  hasAnswered = true;

  const q = quizQuestions[currentIndex];
  const buttons = optionsEl.querySelectorAll(".option-btn");
  const isCorrect = selectedIndex === q.answer;

  // Kunci semua pilihan
  buttons.forEach((btn) => (btn.disabled = true));

  // Selalu tandai jawaban yang benar
  buttons[q.answer].classList.add("correct");

  if (isCorrect) {
    score++;
    scoreEl.textContent = score;
    feedbackEl.textContent = "Benar!";
    feedbackEl.classList.add("feedback-correct");
  } else {
    buttons[selectedIndex].classList.add("wrong");
    feedbackEl.textContent = `Salah. Jawaban yang benar: ${q.options[q.answer]}`;
    feedbackEl.classList.add("feedback-wrong");
  }

  const isLastQuestion = currentIndex === quizQuestions.length - 1;
  nextBtn.textContent = isLastQuestion ? "Lihat Hasil" : "Lanjut";
  nextBtn.classList.remove("hidden");
}

// ===== 8. Soal berikutnya =====
nextBtn.addEventListener("click", () => {
  currentIndex++;

  if (currentIndex < quizQuestions.length) {
    showQuestion();
  } else {
    showResult();
  }
});

// ===== 9. Menampilkan hasil =====
function showResult() {
  quizStarted = false;
  progressBar.style.width = "100%";

  const total = quizQuestions.length;
  const percent = Math.round((score / total) * 100);

  resultPlayer.textContent = `${player.name} (${player.nim})`;
  finalScore.textContent = score;
  totalQuestions.textContent = total;
  resultPercent.textContent = `Nilai: ${percent}`;

  let message;
  if (percent === 100) {
    message = "Sempurna! Kamu sudah menguasai dasar pemrograman web.";
  } else if (percent >= 80) {
    message = "Hebat! Pemahamanmu sudah sangat baik.";
  } else if (percent >= 60) {
    message = "Cukup bagus, tapi masih ada yang perlu dipelajari lagi.";
  } else {
    message = "Jangan menyerah! Pelajari lagi materinya lalu coba kembali.";
  }
  resultMessage.textContent = message;

  showScreen(resultScreen);
}

// ===== 10. Main lagi (data pemain tetap sama) =====
restartBtn.addEventListener("click", startQuiz);

// ===== 11. Peringatan tombol Back =====
window.addEventListener("popstate", () => {
  if (!quizStarted) return;

  const keluar = confirm("Kuis sedang berjalan. Yakin ingin keluar? Progres akan hilang.");
  if (keluar) {
    quizStarted = false;
    history.back();
  } else {
    history.pushState(null, "", location.href);
  }
});

// ===== 12. Peringatan saat refresh / tutup tab =====
window.addEventListener("beforeunload", (e) => {
  if (quizStarted) {
    e.preventDefault();
    e.returnValue = "";
  }
});