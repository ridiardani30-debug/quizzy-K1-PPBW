// ===================================================
//  ui.js — Utilitas tampilan bersama
// ===================================================

let currentView = "";
let pendingPin = null;
let modalResolver = null;

const TYPE_LABEL = {
  mc: "Pilihan Ganda",
  tf: "Benar/Salah",
  short: "Jawaban Singkat"
};

const $ = (selector, root = document) => root.querySelector(selector);

function showView(id) {
  const view = document.getElementById(id);
  if (!view) throw new Error(`Halaman "${id}" tidak ditemukan.`);

  document.querySelectorAll(".view").forEach((item) => item.classList.add("hidden"));
  view.classList.remove("hidden");
  currentView = id;
  updateTopbar();
  window.scrollTo(0, 0);
}

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function timeLabel(settings) {
  if (settings.timeMode === "total") return `${settings.totalMinutes} menit`;
  if (settings.timeMode === "perQuestion") return `${settings.perQuestionSeconds} detik/soal`;
  return "Tanpa batas waktu";
}

function formatClock(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
}

function formatDuration(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return minutes ? `${minutes}m ${remainder}s` : `${remainder}s`;
}

function formatDate(timestamp) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(timestamp));
}

function resultMessage(percent) {
  if (percent === 100) return "Sempurna! Kamu sudah menguasai dasar pemrograman web.";
  if (percent >= 80) return "Hebat! Pemahamanmu sudah sangat baik.";
  if (percent >= 60) return "Cukup bagus, tapi masih ada yang perlu dipelajari lagi.";
  return "Jangan menyerah! Pelajari lagi materinya lalu coba kembali.";
}

function downloadText(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function slugify(value) {
  return String(value).toLowerCase().trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "kuis";
}

function bindModal() {
  $("#modal-confirm").addEventListener("click", async () => {
    if (!modalResolver) return;
    const onConfirm = $("#modal").onConfirm;
    if (onConfirm && await onConfirm($("#modal-body")) === false) return;
    closeModal(true);
  });
  $("#modal-cancel").addEventListener("click", () => closeModal(false));
  $("#modal").addEventListener("click", (event) => {
    if (event.target === $("#modal")) closeModal(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !$("#modal").classList.contains("hidden")) closeModal(false);
  });
}

function openModal(options = {}) {
  $("#modal-title").textContent = options.title || "";
  $("#modal-body").innerHTML = options.html || (options.text ? `<p>${esc(options.text)}</p>` : "");
  $("#modal-error").textContent = "";
  $("#modal-confirm").textContent = options.confirmText || "Ya";
  $("#modal-confirm").classList.toggle("btn-danger", !!options.danger);
  $("#modal-box").classList.toggle("wide", !!options.wide);

  const cancel = $("#modal-cancel");
  cancel.textContent = options.cancelText || "Batal";
  cancel.classList.toggle("hidden", options.cancelText === null);
  $("#modal").onConfirm = options.onConfirm || null;
  $("#modal").classList.remove("hidden");

  return new Promise((resolve) => {
    modalResolver = resolve;
  });
}

function closeModal(result = false) {
  if ($("#modal").classList.contains("hidden")) return;
  $("#modal").classList.add("hidden");
  $("#modal").onConfirm = null;
  if (modalResolver) {
    const resolve = modalResolver;
    modalResolver = null;
    resolve(result);
  }
}

function setModalError(message) {
  $("#modal-error").textContent = message;
}

function toast(message, type = "info") {
  const item = document.createElement("div");
  item.className = `toast ${type}`;
  item.textContent = message;
  $("#toast-container").appendChild(item);
  window.setTimeout(() => item.remove(), 3500);
}
