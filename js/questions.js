// Data soal kuis
// answer = indeks pilihan yang benar (dimulai dari 0)

const questions = [
  {
    question: "Apa kepanjangan dari HTML?",
    options: [
      "Hyper Transfer Markup Language",
      "HyperText Markup Language",
      "High Text Machine Language",
      "HyperText Making Language"
    ],
    answer: 1,
    category: "HTML"
  },
  {
    question: "Tag HTML untuk membuat link adalah?",
    options: ["<link>", "<a>", "<href>", "<url>"],
    answer: 1,
    category: "HTML"
  },
  {
    question: "Tag HTML untuk menampilkan gambar adalah?",
    options: ["<image>", "<pic>", "<img>", "<src>"],
    answer: 2,
    category: "HTML"
  },
  {
    question: "Tag heading dengan ukuran paling besar adalah?",
    options: ["<h6>", "<head>", "<heading>", "<h1>"],
    answer: 3,
    category: "HTML"
  },
  {
    question: "Tag untuk menghubungkan file CSS eksternal adalah?",
    options: ["<style>", "<link>", "<css>", "<script>"],
    answer: 1,
    category: "HTML"
  },
  {
    question: "Properti CSS untuk mengubah warna teks adalah?",
    options: ["font-color", "text-color", "color", "background"],
    answer: 2,
    category: "CSS"
  },
  {
    question: "Simbol untuk memilih elemen berdasarkan id di CSS adalah?",
    options: [".", "#", "*", "@"],
    answer: 1,
    category: "CSS"
  },
  {
    question: "Jarak antara isi elemen dan border-nya disebut?",
    options: ["margin", "padding", "spacing", "gap"],
    answer: 1,
    category: "CSS"
  },
  {
    question: "Nilai display yang digunakan untuk Flexbox adalah?",
    options: ["display: block", "display: grid", "display: flex", "display: inline"],
    answer: 2,
    category: "CSS"
  },
  {
    question: "Keyword untuk membuat variabel yang nilainya tidak bisa diubah?",
    options: ["var", "let", "const", "static"],
    answer: 2,
    category: "JavaScript"
  },
  {
    question: "Apa hasil dari typeof true?",
    options: ["\"string\"", "\"boolean\"", "\"number\"", "\"object\""],
    answer: 1,
    category: "JavaScript"
  },
  {
    question: "Indeks elemen pertama pada array JavaScript adalah?",
    options: ["0", "1", "-1", "first"],
    answer: 0,
    category: "JavaScript"
  },
  {
    question: "Apa hasil dari 3 + \"3\" di JavaScript?",
    options: ["6", "\"33\"", "NaN", "Error"],
    answer: 1,
    category: "JavaScript"
  },
  {
    question: "Operator yang membandingkan nilai sekaligus tipe datanya adalah?",
    options: ["=", "==", "===", "!="],
    answer: 2,
    category: "JavaScript"
  },
  {
    question: "Method untuk merespons klik pengguna pada sebuah elemen adalah?",
    options: ["onClickEvent()", "addEventListener()", "getElementById()", "querySelector()"],
    answer: 1,
    category: "JavaScript"
  }
];