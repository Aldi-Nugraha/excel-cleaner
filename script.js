// ===== MODE GELAP / TERANG =====
if (localStorage.getItem('temaExcelCleaner') === 'terang')
  document.body.classList.add('terang');

function sesuaikanTombolTema(){
  document.getElementById('tombolTema').textContent =
    document.body.classList.contains('terang') ? '🌙 Mode Gelap' : '☀️ Mode Terang';
}
sesuaikanTombolTema();

document.getElementById('tombolTema').addEventListener('click', () => {
  document.body.classList.toggle('terang');
  localStorage.setItem('temaExcelCleaner',
    document.body.classList.contains('terang') ? 'terang' : 'gelap');
  sesuaikanTombolTema();
});

// ===== NOTIF TOAST =====
let timerToast;
function notif(pesan){
  const toast = document.getElementById('toast');
  toast.textContent = pesan;
  toast.classList.add('muncul');
  clearTimeout(timerToast);
  timerToast = setTimeout(() => toast.classList.remove('muncul'), 3000);
}

// ===== DATA =====
let dataBersih = [], urutan = [], aktif = [], namaBaru = [];
let sortirKolom = -1, sortirArah = 'naik';

function bersihinSel(v){
  if (v instanceof Date) return v.toISOString().slice(0,10);
  if (typeof v === 'string') return v.trim().replace(/\s+/g,' ');
  return v ?? '';
}

function banding(a, b){
  if (a === '' && b === '') return 0;
  if (a === '') return 1;
  if (b === '') return -1;
  const angkaA = Number(a), angkaB = Number(b);
  if (!isNaN(angkaA) && !isNaN(angkaB)) return angkaA - angkaB;
  return String(a).localeCompare(String(b), 'id', {numeric:true});
}

function dataHasil(){
  if (dataBersih.length === 0) return [];
  let isi = dataBersih.slice(1);
  if (sortirKolom !== -1)
    isi = [...isi].sort((a,b) =>
      banding(a[sortirKolom], b[sortirKolom]) * (sortirArah === 'naik' ? 1 : -1));
  return [dataBersih[0], ...isi].map((r, barisKe) =>
    urutan.filter(i => aktif[i]).map(i => barisKe === 0 ? namaBaru[i] : r[i]));
}

function tampilPreview(){
  const hasil = dataHasil();
  document.getElementById('preview').innerHTML =
    '<table>' + hasil.slice(0,20).map((r,i) =>
      '<tr>' + r.map(c => i===0 ? `<th>${c}</th>` : `<td>${c}</td>`).join('') + '</tr>'
    ).join('') + '</table>';
}

function tampilKolom(){
  const header = dataBersih[0] || [];
  document.getElementById('aturKolom').innerHTML = `
    <b>Sortir baris berdasarkan:</b><br>
    <select onchange="sortirKolom=Number(this.value); simpanTemplate(); tampilPreview()">
      <option value="-1" ${sortirKolom===-1 ? 'selected' : ''}>Gak disortir</option>
      ${urutan.map(i => `<option value="${i}" ${sortirKolom===i ? 'selected' : ''}>${namaBaru[i] || header[i]}</option>`).join('')}
    </select>
    <select onchange="sortirArah=this.value; simpanTemplate(); tampilPreview()">
      <option value="naik" ${sortirArah==='naik' ? 'selected' : ''}>A-Z / Kecil-Besar</option>
      <option value="turun" ${sortirArah==='turun' ? 'selected' : ''}>Z-A / Besar-Kecil</option>
    </select>
    <br><b>Atur kolom, seret ☰ buat mindahin:</b>` +
    urutan.map((kolom, posisi) => `
      <div class="baris-kolom" data-kolom="${kolom}">
        <span class="gagang" onpointerdown="mulaiSeret(event)">☰</span>
        <label><input type="checkbox" ${aktif[kolom] ? 'checked' : ''}
          onchange="aktif[${kolom}]=this.checked; simpanTemplate(); tampilPreview()"></label>
        <input type="text" value="${namaBaru[kolom]}" placeholder="${header[kolom] || ''}"
          onchange="namaBaru[${kolom}]=this.value.trim() || '${header[kolom] || ''}'; simpanTemplate(); tampilKolom(); tampilPreview()">
        <button onclick="geser(${posisi},-1)">⬆</button>
        <button onclick="geser(${posisi},1)">⬇</button>
      </div>`).join('');
}

function geser(posisi, arah){
  const tujuan = posisi + arah;
  if (tujuan < 0 || tujuan >= urutan.length) return;
  [urutan[posisi], urutan[tujuan]] = [urutan[tujuan], urutan[posisi]];
  tampilKolom(); tampilPreview(); simpanTemplate();
}

// Drag and drop kolom: tahan gagang ☰, seret, lepas di posisi tujuan
function mulaiSeret(e){
  e.preventDefault();
  const baris = e.currentTarget.closest('.baris-kolom');
  baris.classList.add('lagi-diseret');

  function gerak(ev){
    const target = document.elementFromPoint(ev.clientX, ev.clientY)
      ?.closest('.baris-kolom');
    if (!target || target === baris) return;
    const kotak = target.getBoundingClientRect();
    const tengah = kotak.top + kotak.height / 2;
    target.parentNode.insertBefore(baris, ev.clientY < tengah ? target : target.nextSibling);
  }

  function lepas(){
    document.removeEventListener('pointermove', gerak);
    document.removeEventListener('pointerup', lepas);
    urutan = [...document.querySelectorAll('.baris-kolom')]
      .map(el => Number(el.dataset.kolom));
    tampilKolom(); tampilPreview(); simpanTemplate();
    notif('↕ Urutan kolom diubah');
  }

  document.addEventListener('pointermove', gerak);
  document.addEventListener('pointerup', lepas);
}

function simpanTemplate(){
  const header = dataBersih[0] || [];
  localStorage.setItem('templateExcelCleaner', JSON.stringify({
    kolom: urutan.map(i => ({ nama: header[i], namaBaru: namaBaru[i], aktif: aktif[i] })),
    sortir: { nama: sortirKolom === -1 ? null : header[sortirKolom], arah: sortirArah }
  }));
}

function muatTemplate(){
  const header = dataBersih[0] || [];
  const simpenan = JSON.parse(localStorage.getItem('templateExcelCleaner') || 'null');
  if (!simpenan) return false;
  const daftarKolom = Array.isArray(simpenan) ? simpenan : simpenan.kolom;
  if (!daftarKolom) return false;

  const urutanBaru = [], aktifBaru = [], namaBaruHasil = [...header];
  daftarKolom.forEach(t => {
    const i = header.indexOf(t.nama);
    if (i !== -1){
      urutanBaru.push(i); aktifBaru[i] = t.aktif;
      namaBaruHasil[i] = t.namaBaru || t.nama;
    }
  });
  header.forEach((_, i) => {
    if (!urutanBaru.includes(i)){ urutanBaru.push(i); aktifBaru[i] = true; }
  });
  if (urutanBaru.length === 0) return false;

  urutan = urutanBaru; aktif = aktifBaru; namaBaru = namaBaruHasil;
  if (!Array.isArray(simpenan) && simpenan.sortir){
    sortirKolom = simpenan.sortir.nama ? header.indexOf(simpenan.sortir.nama) : -1;
    sortirArah = simpenan.sortir.arah || 'naik';
  }
  return true;
}

document.getElementById('resetTemplate').addEventListener('click', () => {
  localStorage.removeItem('templateExcelCleaner');
  if (dataBersih.length > 0){
    const header = dataBersih[0] || [];
    urutan = header.map((_, i) => i);
    aktif = urutan.map(() => true);
    namaBaru = [...header];
    sortirKolom = -1; sortirArah = 'naik';
    tampilKolom(); tampilPreview();
  }
  notif('🗑 Template dihapus dan tampilan direset');
});

document.getElementById('file').addEventListener('change', async e => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const wb = XLSX.read(await file.arrayBuffer(), {cellDates:true});
    const sheet = wb.Sheets[wb.SheetNames[0]];
    let baris = XLSX.utils.sheet_to_json(sheet, {header:1, defval:''});

    const awal = baris.length;
    baris = baris.map(r => r.map(bersihinSel));
    if (document.getElementById('kosong').checked)
      baris = baris.filter(r => r.some(c => c !== ''));
    if (document.getElementById('dobel').checked){
      const terlihat = new Set();
      baris = baris.filter(r => {
        const kunci = JSON.stringify(r);
        if (terlihat.has(kunci)) return false;
        terlihat.add(kunci); return true;
      });
    }

    dataBersih = baris;
    urutan = (baris[0] || []).map((_, i) => i);
    aktif = urutan.map(() => true);
    namaBaru = [...(baris[0] || [])];
    sortirKolom = -1; sortirArah = 'naik';

    document.getElementById('info').textContent =
      `Awal ${awal} baris, hasil ${baris.length} baris, dibuang ${awal - baris.length} baris.`;
    if (muatTemplate())
      document.getElementById('info').textContent += ' Template kesimpen kepake.';

    document.getElementById('download').disabled = false;
    tampilKolom(); tampilPreview();
    notif('✅ File kebaca, tinggal atur kolomnya');
  } catch {
    notif('❌ File-nya gak kebaca, pastiin formatnya Excel/CSV ya');
  }
});

document.getElementById('download').addEventListener('click', () => {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(dataHasil()), 'Rapi');
  XLSX.writeFile(wb, 'hasil-rapi.xlsx');
  notif('⬇ Hasil rapi lagi di-download');
});