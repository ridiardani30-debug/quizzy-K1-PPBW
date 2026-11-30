// ===================================================
//  data.js — Penyimpanan data (localStorage), data awal, dan penilaian
// ===================================================

const STORAGE_KEY = "quizzy_data_v1";          // semua kuis + hasil pengerjaan
const ACTIVE_KEY = "quizzy_active_attempt";    // kuis yang sedang dikerjakan siswa

let uidCounter = 0;
function uid(prefix) {
  uidCounter++;
  return `${prefix}_${Date.now().toString(36)}${uidCounter.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function generatePin(usedPins) {
  let pin;
  do {
    pin = String(Math.floor(100000 + Math.random() * 900000));
  } while (usedPins.includes(pin));
  return pin;
}

function defaultSettings() {
  return {
    timeMode: "total",        // "none" | "total" | "perQuestion"
    totalMinutes: 10,
    perQuestionSeconds: 30,
    instantFeedback: false,
    shuffleQuestions: true,
    allowRetry: true,
    releaseMode: "instant",   // "instant" | "manual"
    showInList: true
  };
}

// ----- Pembuat soal -----
function mc(text, options, answer, explanation = "", points = 10) {
  return { id: uid("q"), type: "mc", text, options, answer, points, explanation };
}
function tf(text, isTrue, explanation = "", points = 5) {
  return { id: uid("q"), type: "tf", text, options: ["Benar", "Salah"], answer: isTrue ? 0 : 1, points, explanation };
}
function short(text, answer, explanation = "", points = 15) {
  return { id: uid("q"), type: "short", text, options: [], answer, points, explanation };
}

// ----- Data contoh saat pertama kali dibuka -----
function seedData() {
  const now = Date.now();

  const quiz1 = {
    id: uid("quiz"),
    title: "Dasar Pemrograman Web",
    description: "Uji pemahaman dasar HTML, CSS, dan JavaScript: tag, selector, variabel, hingga event listener.",
    category: "Campuran",
    pin: "123456",
    active: true,
    resultsReleased: false,
    createdAt: now,
    settings: { ...defaultSettings(), timeMode: "total", totalMinutes: 15 },
    questions: [
      mc("Apa kepanjangan dari HTML?",
        ["Hyper Transfer Markup Language", "HyperText Markup Language", "High Text Machine Language", "HyperText Making Language"], 1,
        "HTML adalah bahasa markup untuk menyusun struktur halaman web."),
      mc("Tag HTML untuk membuat link adalah?", ["<link>", "<a>", "<href>", "<url>"], 1,
        "Tag <a> (anchor) dengan atribut href digunakan untuk membuat tautan."),
      mc("Tag HTML untuk menampilkan gambar adalah?", ["<image>", "<pic>", "<img>", "<src>"], 2,
        "Tag <img> menampilkan gambar melalui atribut src."),
      mc("Tag heading dengan ukuran paling besar adalah?", ["<h6>", "<head>", "<heading>", "<h1>"], 3,
        "<h1> adalah heading tingkat tertinggi, <h6> yang terkecil."),
      mc("Tag untuk menghubungkan file CSS eksternal adalah?", ["<style>", "<link>", "<css>", "<script>"], 1,
        "<link rel=\"stylesheet\" href=\"...\"> menghubungkan file CSS eksternal."),
      mc("Properti CSS untuk mengubah warna teks adalah?", ["font-color", "text-color", "color", "background"], 2,
        "Properti color mengatur warna teks."),
      mc("Simbol untuk memilih elemen berdasarkan id di CSS adalah?", [".", "#", "*", "@"], 1,
        "Simbol # untuk id, sedangkan titik (.) untuk class."),
      mc("Jarak antara isi elemen dan border-nya disebut?", ["margin", "padding", "spacing", "gap"], 1,
        "Padding berada di dalam border, margin di luar border."),
      mc("Nilai display yang digunakan untuk Flexbox adalah?", ["display: block", "display: grid", "display: flex", "display: inline"], 2,
        "display: flex mengaktifkan Flexbox pada elemen induk."),
      mc("Keyword untuk membuat variabel yang nilainya tidak bisa diubah?", ["var", "let", "const", "static"], 2,
        "Variabel const tidak bisa diberi nilai baru setelah dibuat."),
      mc("Apa hasil dari typeof true?", ["\"string\"", "\"boolean\"", "\"number\"", "\"object\""], 1,
        "true dan false bertipe boolean."),
      mc("Indeks elemen pertama pada array JavaScript adalah?", ["0", "1", "-1", "first"], 0,
        "Indeks array di JavaScript dimulai dari 0."),
      mc("Apa hasil dari 3 + \"3\" di JavaScript?", ["6", "\"33\"", "NaN", "Error"], 1,
        "Jika salah satu operand string, operator + menggabungkan teks."),
      mc("Operator yang membandingkan nilai sekaligus tipe datanya adalah?", ["=", "==", "===", "!="], 2,
        "=== (strict equality) memeriksa nilai dan tipe data."),
      mc("Method untuk merespons klik pengguna pada sebuah elemen adalah?",
        ["onClickEvent()", "addEventListener()", "getElementById()", "querySelector()"], 1,
        "addEventListener(\"click\", fungsi) menjalankan fungsi saat elemen diklik."),
      tf("Atribut alt pada <img> berfungsi sebagai teks alternatif jika gambar gagal dimuat.", true,
        "Atribut alt juga dibacakan oleh pembaca layar untuk aksesibilitas."),
      tf("Variabel yang dibuat dengan let dan const memiliki block scope.", true,
        "let dan const hanya berlaku di dalam blok { } tempat mereka dibuat."),
      tf("Properti CSS margin mengatur jarak di dalam border elemen.", false,
        "Itu padding. Margin mengatur jarak di luar border."),
      short("Tuliskan perintah JavaScript untuk menampilkan teks Halo di console browser!", "console.log(\"Halo\")",
        "console.log() mencetak nilai ke tab Console di DevTools."),
      short("Sebutkan satu method JavaScript untuk mengambil elemen HTML berdasarkan id-nya!", "document.getElementById()",
        "Alternatif lain: document.querySelector(\"#id\").")
    ]
  };

  const quiz2 = {
    id: uid("quiz"),
    title: "Kilat JavaScript",
    description: "5 soal cepat: 20 detik per soal dengan umpan balik langsung.",
    category: "JavaScript",
    pin: "654321",
    active: true,
    resultsReleased: false,
    createdAt: now - 1000,
    settings: { ...defaultSettings(), timeMode: "perQuestion", perQuestionSeconds: 20, instantFeedback: true },
    questions: [
      mc("Apa hasil dari 10 % 3?", ["3", "1", "0", "3.33"], 1, "% adalah operator sisa bagi (modulus)."),
      mc("Method untuk menambahkan elemen ke akhir array adalah?", ["push()", "pop()", "shift()", "add()"], 0,
        "pop() menghapus elemen terakhir, shift() menghapus elemen pertama."),
      tf("null === undefined bernilai true.", false,
        "Dengan === hasilnya false karena tipenya berbeda. null == undefined barulah true."),
      mc("Apa hasil typeof [] (array kosong)?", ["\"array\"", "\"object\"", "\"list\"", "\"undefined\""], 1,
        "Array adalah object. Gunakan Array.isArray() untuk memastikan sebuah nilai adalah array."),
      tf("JSON.stringify() mengubah object menjadi string.", true, "Kebalikannya adalah JSON.parse().")
    ]
  };

  return { quizzes: [quiz1, quiz2], attempts: [] };
}

// ----- Akses data -----
// Data selalu dibaca ulang dari localStorage agar tab guru & siswa tetap sinkron.
const Store = {
  read() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const data = JSON.parse(raw);
        if (data && Array.isArray(data.quizzes) && Array.isArray(data.attempts)) return data;
      }
    } catch (err) {
      console.warn("Data rusak, memuat ulang data contoh.", err);
    }
    const data = seedData();
    this.write(data);
    return data;
  },

  write(data) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  },

  // Kuis
  quizzes() {
    return this.read().quizzes;
  },
  getQuiz(id) {
    return this.quizzes().find((q) => q.id === id) || null;
  },
  getQuizByPin(pin) {
    return this.quizzes().find((q) => q.pin === pin) || null;
  },
  saveQuiz(quiz) {
    const data = this.read();
    const index = data.quizzes.findIndex((q) => q.id === quiz.id);
    if (index >= 0) data.quizzes[index] = quiz;
    else data.quizzes.unshift(quiz);
    this.write(data);
  },
  deleteQuiz(id) {
    const data = this.read();
    data.quizzes = data.quizzes.filter((q) => q.id !== id);
    data.attempts = data.attempts.filter((a) => a.quizId !== id);
    this.write(data);
  },
  newPin() {
    return generatePin(this.quizzes().map((q) => q.pin));
  },

  // Hasil pengerjaan
  attempts() {
    return this.read().attempts;
  },
  getAttempt(id) {
    return this.attempts().find((a) => a.id === id) || null;
  },
  attemptsByQuiz(quizId) {
    return this.attempts().filter((a) => a.quizId === quizId);
  },
  attemptsByNim(nim) {
    return this.attempts().filter((a) => a.nim === nim);
  },
  addAttempt(attempt) {
    const data = this.read();
    data.attempts.push(attempt);
    this.write(data);
  },
  updateAttempt(attempt) {
    const data = this.read();
    const index = data.attempts.findIndex((a) => a.id === attempt.id);
    if (index >= 0) {
      data.attempts[index] = attempt;
      this.write(data);
    }
  },

  // Kuis yang sedang dikerjakan (supaya refresh tidak mengulang timer)
  getActive() {
    try {
      return JSON.parse(localStorage.getItem(ACTIVE_KEY));
    } catch {
      return null;
    }
  },
  setActive(run) {
    localStorage.setItem(ACTIVE_KEY, JSON.stringify(run));
  },
  clearActive() {
    localStorage.removeItem(ACTIVE_KEY);
  }
};

// ----- Penilaian -----
function normalizeText(value) {
  return String(value ?? "").trim().toLowerCase().replace(/\s+/g, " ");
}

function isEmptyAnswer(value) {
  return value === undefined || value === null || (typeof value === "string" && value.trim() === "");
}

// Auto-grading: pilihan ganda & benar/salah langsung dinilai,
// jawaban singkat menunggu penilaian manual guru (correct = null).
function gradeAnswers(questions, answers) {
  const results = questions.map((q) => {
    const value = answers[q.id];
    const empty = isEmptyAnswer(value);

    if (q.type === "short") {
      if (empty) return { questionId: q.id, value: "", correct: false, points: 0 };
      return { questionId: q.id, value: String(value).trim(), correct: null, points: null };
    }

    const correct = !empty && Number(value) === q.answer;
    return { questionId: q.id, value: empty ? null : Number(value), correct, points: correct ? q.points : 0 };
  });

  return summarize(questions, results);
}

function summarize(questions, results) {
  const maxScore = questions.reduce((sum, q) => sum + q.points, 0);
  const score = results.reduce((sum, r) => sum + (r.points || 0), 0);
  const pending = results.some((r) => r.correct === null);
  return { results, score, maxScore, status: pending ? "pending" : "graded" };
}

function percentOf(attempt) {
  return attempt.maxScore ? Math.round((attempt.score / attempt.maxScore) * 100) : 0;
}

// Nilai boleh dilihat siswa jika sudah dinilai semua
// dan (mode rilis otomatis ATAU guru sudah menekan "Rilis Nilai").
function isReleased(quiz, attempt) {
  if (attempt.status !== "graded") return false;
  if (!quiz) return true;
  return quiz.settings.releaseMode === "instant" || quiz.resultsReleased === true;
}