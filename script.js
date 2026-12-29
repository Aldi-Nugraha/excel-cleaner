const $ = id => document.getElementById(id);
let workbook = null, fileName = "", headers = [], rawRows = [], columns = [];

function toast(msg, isError = false) {
  const t = $("toast");
  t.textContent = msg;
  t.className = "show" + (isError ? " error" : "");
  setTimeout(() => t.className = "", 3200);
}

/* ---------- Mode gelap ---------- */
if (localStorage.getItem("ec-theme") === "dark") document.body.classList.add("dark");
function syncThemeBtn() { $("themeBtn").textContent = document.body.classList.contains("dark") ? "☀️ Terang" : "🌙 Gelap"; }
syncThemeBtn();
$("themeBtn").onclick = () => {
  document.body.classList.toggle("dark");
  localStorage.setItem("ec-theme", document.body.classList.contains("dark") ? "dark" : "light");
  syncThemeBtn();
};

/* ---------- Pilih file: klik + drag and drop ---------- */
const dropZone = $("dropZone"), fileInput = $("fileInput");
dropZone.onclick = () => fileInput.click();
fileInput.onchange = () => fileInput.files[0] && handleFile(fileInput.files[0]);
["dragenter", "dragover"].forEach(e => dropZone.addEventListener(e, ev => { ev.preventDefault(); dropZone.classList.add("drag"); }));
["dragleave", "drop"].forEach(e => dropZone.addEventListener(e, ev => { ev.preventDefault(); dropZone.classList.remove("drag"); }));
dropZone.addEventListener("drop", ev => {
  const f = ev.dataTransfer.files[0];
  if (f) handleFile(f);
});
// Cegah browser membuka file kalau user meleset nyeretnya
["dragover", "drop"].forEach(e => window.addEventListener(e, ev => ev.preventDefault()));

async function handleFile(file) {
  if (!/\.(xlsx|xls|csv)$/i.test(file.name)) {
    toast("File-nya harus Excel (.xlsx, .xls) atau .csv ya", true);
    return;
  }
  try {
    const buf = await file.arrayBuffer();
    workbook = XLSX.read(buf, { type: "array", cellDates: true });
    fileName = file.name;
    const sel = $("sheetSelect");
    sel.innerHTML = workbook.SheetNames.map(n => `<option>${escapeHtml(n)}</option>`).join("");
    $("sheetWrap").hidden = workbook.SheetNames.length < 2;
    if (workbook.SheetNames.length > 1)
      toast(`File ini punya ${workbook.SheetNames.length} sheet, pilih yang mau dibersihin di kiri ya`);
    loadSheet(workbook.SheetNames[0], file.size);
  } catch (err) {
    console.error(err);
    toast("File-nya gak bisa dibaca, mungkin rusak atau ke-password", true);
  }
}
$("sheetSelect").onchange = e => loadSheet(e.target.value);

function loadSheet(name, size) {
  const ws = workbook.Sheets[name];
  const data = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "", raw: true });
  if (!data.length) { toast("Sheet ini kosong met", true); return; }
  headers = data[0].map((h, i) => String(h).trim() || `Kolom ${i + 1}`);
  rawRows = data.slice(1).map(r => headers.map((_, i) => r[i] ?? ""));
  columns = headers.map((h, i) => ({ idx: i, name: h, hidden: false }));
  applyTemplate();
  const kb = size ? ` • ${(size / 1024).toFixed(1)} KB` : "";
  $("fileInfo").hidden = false;
  $("fileInfo").innerHTML = `📄 <strong>${escapeHtml(fileName)}</strong>${kb}<br>Sheet: ${escapeHtml(name)} • ${rawRows.length} baris • ${headers.length} kolom`;
  ["cleanSection", "columnSection", "sortSection", "downloadSection"].forEach(id => $(id).hidden = false);
  $("resetBtn").hidden = false;
  renderColumns(); renderSortOptions(); render();
  toast("File kebuka, tinggal atur terus download");
}

$("resetBtn").onclick = () => location.reload();

/* ---------- Contoh file ---------- */
$("sampleBtn").onclick = () => {
  const rows = [
    [" nama ", "No HP", "Tanggal", "Nominal", "Kota"],
    ["  Budi Santoso ", "081234567890", "12/01/2026", "Rp1.500.000", "Bandung"],
    ["andi wijaya", "081298765432", "2026-01-03", "2,750,000", "Jakarta"],
    ["", "", "", "", ""],
    ["Citra Lestari", "081355501122", "5 Jan 2026", "750000,-", "Surabaya"],
    ["  Budi Santoso ", "081234567890", "12/01/2026", "Rp1.500.000", "Bandung"],
    ["Dewi Anggraini", "081377788899", "28-02-2026", "Rp3.250.500", "Bandung"]
  ];
  const ws = XLSX.utils.aoa_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Data Berantakan");
  XLSX.writeFile(wb, "contoh-berantakan.xlsx");
  toast("Contoh file kedownload, upload balik ke sini buat nyoba");
};

/* ---------- Atur kolom ---------- */
function renderColumns() {
  const ul = $("columnList");
  ul.innerHTML = "";
  columns.forEach((col, pos) => {
    const li = document.createElement("li");
    li.draggable = true;
    li.className = col.hidden ? "hidden-col" : "";
    li.innerHTML = `<span>⠿</span><span class="name" title="Klik buat ganti nama">${escapeHtml(col.name)}</span>
      <button title="Geser naik">↑</button><button title="Geser turun">↓</button>
      <button title="Sembunyiin/tampilin">${col.hidden ? "🙈" : "👁"}</button>`;
    const [up, down, eye] = li.querySelectorAll("button");
    up.onclick = () => moveColumn(pos, -1);
    down.onclick = () => moveColumn(pos, 1);
    eye.onclick = () => { col.hidden = !col.hidden; update(); };
    li.querySelector(".name").onclick = () => {
      const baru = prompt("Nama header baru:", col.name);
      if (baru && baru.trim()) { col.name = baru.trim(); update(); }
    };
    li.ondragstart = () => { li.classList.add("dragging"); li.dataset.pos = pos; };
    li.ondragend = () => li.classList.remove("dragging");
    li.ondragover = ev => ev.preventDefault();
    li.ondrop = ev => {
      ev.preventDefault();
      const from = +document.querySelector(".dragging").dataset.pos;
      const [moved] = columns.splice(from, 1);
      columns.splice(pos, 0, moved);
      update();
    };
    ul.appendChild(li);
  });
}
function moveColumn(pos, dir) {
  const target = pos + dir;
  if (target < 0 || target >= columns.length) return;
  [columns[pos], columns[target]] = [columns[target], columns[pos]];
  update();
}
function renderSortOptions() {
  const sel = $("sortColumn"), current = sel.value;
  sel.innerHTML = `<option value="">— gak usah disortir —</option>` +
    columns.filter(c => !c.hidden).map(c => `<option value="${c.idx}">${escapeHtml(c.name)}</option>`).join("");
  sel.value = current;
}
function update() { renderColumns(); renderSortOptions(); render(); saveTemplate(); }

/* ---------- Cleaning ---------- */
function cleanNumber(v) {
  if (typeof v !== "string") return v;
  const s = v.trim();
  if (!/^(rp\.?\s*)?[\d.,]+(,-)?$/i.test(s) || !/\d/.test(s)) return v;
  let n = s.replace(/rp\.?\s*/i, "").replace(/,-$/, "");
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(n)) n = n.replace(/\./g, "").replace(",", ".");       // 1.500.000
  else if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(n)) n = n.replace(/,/g, "");                     // 1,500,000
  else if (/^\d+,\d+$/.test(n)) n = n.replace(",", ".");                                       // 1500,50
  const num = Number(n);
  return isNaN(num) ? v : num;
}
const BULAN = { jan:0,feb:1,mar:2,apr:3,mei:4,may:4,jun:5,jul:6,agu:7,aug:7,sep:8,okt:9,oct:9,nov:10,des:11,dec:11 };
function cleanDate(v) {
  let d = null;
  if (v instanceof Date && !isNaN(v)) d = v;
  else if (typeof v === "string") {
    const s = v.trim();
    let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (m) d = new Date(+m[1], +m[2] - 1, +m[3]);
    else if (m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/)) d = new Date(+m[3], +m[2] - 1, +m[1]);
    else if (m = s.match(/^(\d{1,2})\s+([A-Za-z]{3,})\s+(\d{4})/)) {
      const b = BULAN[m[2].slice(0, 3).toLowerCase()];
      if (b !== undefined) d = new Date(+m[3], b, +m[1]);
    }
  }
  if (!d || isNaN(d)) return v;
  const p = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
function process() {
  let rows = rawRows.map(r => [...r]);
  if ($("optTrim").checked)
    rows = rows.map(r => r.map(v => typeof v === "string" ? v.trim().replace(/\s+/g, " ") : v));
  if ($("optDate").checked) rows = rows.map(r => r.map(cleanDate));
  if ($("optNumber").checked) rows = rows.map(r => r.map(cleanNumber));
  if ($("optEmpty").checked)
    rows = rows.filter(r => r.some(v => v !== "" && v !== null && v !== undefined));
  if ($("optDupe").checked) {
    const seen = new Set();
    rows = rows.filter(r => {
      const key = JSON.stringify(r);
      if (seen.has(key)) return false;
      seen.add(key); return true;
    });
  }
  const sortIdx = $("sortColumn").value;
  if (sortIdx !== "") {
    const dir = $("sortDir").value === "desc" ? -1 : 1;
    rows.sort((a, b) => {
      const x = a[+sortIdx], y = b[+sortIdx];
      if (typeof x === "number" && typeof y === "number") return (x - y) * dir;
      return String(x).localeCompare(String(y), "id", { numeric: true }) * dir;
    });
  }
  const visible = columns.filter(c => !c.hidden);
  return {
    head: visible.map(c => c.name),
    body: rows.map(r => visible.map(c => r[c.idx])),
    total: rows.length
  };
}

/* ---------- Preview ---------- */
function render() {
  if (!headers.length) return;
  const { head, body, total } = process();
  $("emptyState").hidden = true;
  $("tableWrap").hidden = false;
  const shown = body.slice(0, 100);
  $("previewNote").textContent = total > 100
    ? `Preview 100 baris pertama dari ${total} baris. Download tetap semua baris.`
    : `${total} baris hasil bersih.`;
  $("previewTable").innerHTML =
    `<tr>${head.map(h => `<th>${escapeHtml(h)}</th>`).join("")}</tr>` +
    shown.map(r => `<tr>${r.map(v => `<td>${escapeHtml(formatCell(v))}</td>`).join("")}</tr>`).join("");
  $("stats").textContent = `Dari ${rawRows.length} baris mentah jadi ${total} baris bersih, ${head.length} kolom.`;
}
function formatCell(v) {
  if (v instanceof Date) return cleanDate(v);
  return v ?? "";
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
}
["optTrim","optEmpty","optDupe","optDate","optNumber","sortColumn","sortDir"]
  .forEach(id => $(id).addEventListener("change", () => { render(); saveTemplate(); }));

/* ---------- Template tersimpan ---------- */
function templateKey() { return "ec-template-" + headers.join("|").toLowerCase(); }
function saveTemplate() {
  if (!headers.length) return;
  localStorage.setItem(templateKey(), JSON.stringify({
    columns,
    opts: ["optTrim","optEmpty","optDupe","optDate","optNumber"].map(id => $(id).checked),
    sortColumn: $("sortColumn").value, sortDir: $("sortDir").value
  }));
}
function applyTemplate() {
  try {
    const t = JSON.parse(localStorage.getItem(templateKey()));
    if (!t) return;
    if (t.columns?.length === columns.length) columns = t.columns;
    ["optTrim","optEmpty","optDupe","optDate","optNumber"].forEach((id, i) => $(id).checked = t.opts[i]);
    setTimeout(() => { $("sortColumn").value = t.sortColumn || ""; $("sortDir").value = t.sortDir || "asc"; render(); }, 0);
    toast("Template lama kepake otomatis");
  } catch {}
}

/* ---------- Download ---------- */
$("downloadBtn").onclick = () => {
  const { head, body } = process();
  if (!body.length) { toast("Gak ada data buat didownload", true); return; }
  const ws = XLSX.utils.aoa_to_sheet([head, ...body]);
  ws["!cols"] = head.map((h, i) => ({
    wch: Math.min(40, Math.max(h.length, ...body.slice(0, 200).map(r => String(r[i] ?? "").length)) + 2)
  }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Hasil Bersih");
  XLSX.writeFile(wb, fileName.replace(/\.(xlsx|xls|csv)$/i, "") + "-bersih.xlsx");
  toast("Kedownload, cek folder Downloads lu");
};