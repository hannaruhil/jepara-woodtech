"use strict";
/* JEPARA WOODTECH — aplikasi utama (TypeScript)
   ==============================================
   File ini DITERJEMAHKAN menjadi aplikasi/app.js dengan perintah:  npm run build
   (Jangan ubah aplikasi/app.js langsung — perubahan akan tertimpa.)

   Fase 2: Beranda + Modul A (Perpustakaan Motif) + simpan offline.
   Modul B, C, D menyusul (Fase 3–5).

   Alur singkat:
   1. Ambil data/motif.json (dibuat oleh build.py dari CSV).
   2. Tampilkan layar sesuai alamat (#/ , #/motif , #/motif/M01 , ...).
   3. Simpan semua foto ke "lemari" HP (Cache Storage) supaya bisa dibuka tanpa internet.

   Aplikasi TIDAK punya akun, iklan, atau pembayaran, dan tidak mengirim data apa pun. */
/* ------------------------------------------------------------------ PENGATURAN PROYEK
   Semua tulisan yang "khas Jepara" dikumpulkan di sini. Sekolah/daerah lain yang meniru
   proyek ini cukup mengubah bagian ini (lihat panduan replikasi).
   JANGAN tulis nama lengkap siswa tanpa izin tertulis orang tua. */
const TIM = 'Tim Siswa SNT 14 JEPARA'; // nama tim yang tampil di web
const DAERAH = 'JEPARA'; // dipakai di sapaan beranda
const LOKASI = 'Desa Mulyoharjo, JEPARA'; // tempat wawancara perajin
const KEGIATAN = 'penelitian ISPO 2026 (bidang Komputer)';
/* Hiasan gerbang & galeri "Jejak motif di batu" = foto ukiran BATU yang dipotret tim.
   LOKASI_BATU: isi nama tempat pemotretan kalau sudah pasti (kosong = tidak ditampilkan).
   Nama di GALERI_BATU = sebutan sementara dari tim, BUKAN nama motif dari perajin. */
const TANGGAL_FOTO_BATU = '23 November 2026';
const LOKASI_BATU = '';
const GALERI_BATU = [
    ['batu-medalion-jalinan', 'Medalion jalinan', true],
    ['batu-panel-paviliun', 'Panel paviliun', false],
    ['batu-medalion-sulur', 'Medalion sulur', true],
    ['batu-panel-bunga-renda', 'Panel bunga renda', false],
    ['batu-medalion-bunga', 'Medalion bunga', true],
    ['batu-panel-bunga-matahari', 'Panel bunga matahari', false],
];
/* ------------------------------------------------------------------ pengaturan teknis */
const ALAMAT_DATA = 'data/motif.json';
const LEMARI_DATA = 'woodtech-data'; // nama simpanan foto & data di HP (sama dengan sw.ts)
const NAMA_SUDUT = { depan: 'Depan', samping: 'Samping', detail: 'Detail' };
const URUTAN_SUDUT = ['depan', 'samping', 'detail'];
let DATA = { dibuat: '', jumlah: 0, entri: [] };
let dataSiap = false;
const saring = { cari: '', teknik: '', kayu: '' }; // pilihan pencarian di Perpustakaan
let fokusCari = false; // true = langsung fokus ke kotak cari saat Perpustakaan dibuka
let gulirPerpustakaan = 0; // posisi gulir daftar, dikembalikan saat kembali
let sudahPindahLayar = false; // untuk tombol ← (pakai riwayat browser bila ada)
/* ------------------------------------------------------------------ alat bantu */
/** Ambil satu elemen halaman. Kalau tidak ada → error jelas (bukan diam-diam rusak). */
function $(pilih) {
    const el = document.querySelector(pilih);
    if (!el)
        throw new Error('Elemen tidak ditemukan: ' + pilih);
    return el;
}
/** Sama seperti $, tetapi boleh tidak ada (hasilnya null). */
function $mungkin(pilih) {
    return document.querySelector(pilih);
}
function semua(pilih, induk = document) {
    return Array.from(induk.querySelectorAll(pilih));
}
const isi = $('#isi');
/** Cegah teks data dibaca sebagai kode HTML (keamanan). */
function aman(t) {
    const ganti = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return String(t ?? '').replace(/[&<>"']/g, c => ganti[c]);
}
/** Huruf kecil + buang tanda aksen, supaya pencarian "Jati" = "jati". */
function normal(t) {
    return String(t ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
}
function hurufBesarAwal(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
/** Nama Indonesia ditampilkan hanya kalau berbeda dari nama lokal. */
function namaIndonesia(e) {
    const ind = (e.nama_indonesia || '').trim();
    if (!ind || normal(ind) === 'sama' || normal(ind) === normal(e.nama_lokal))
        return '';
    return ind;
}
function judul(e) { return e.nama_lokal || e.nama_indonesia || e.kode; }
function daftarUnik(kunci) {
    const set = new Set();
    DATA.entri.forEach(e => (e[kunci] || []).forEach(v => { if (v)
        set.add(v); }));
    return [...set].sort((a, b) => a.localeCompare(b, 'id'));
}
function jumlahPerajin() {
    const set = new Set();
    DATA.entri.forEach(e => {
        const k = normal(e.perajin?.nama || e.perajin?.bengkel);
        if (k)
            set.add(k);
    });
    return set.size;
}
function adaContoh() { return DATA.entri.some(e => e.contoh); }
const lencanaContoh = '<span class="lencana-contoh">CONTOH</span>';
/** Ikon garis dari index.html (#i-buku, #i-bintang, #i-toko, #i-mik, ...). */
const ikon = (nama) => `<svg aria-hidden="true"><use href="#i-${nama}"/></svg>`;
function fotoUtama(e) { return e.foto?.depan || e.foto?.detail || e.foto?.samping; }
function jumlahFoto() {
    return DATA.entri.reduce((n, e) => n + Object.values(e.foto || {}).filter(Boolean).length, 0);
}
/** Motif pilihan di beranda: berganti setiap hari, hanya dari motif yang punya foto. */
function motifPilihan() {
    const berfoto = DATA.entri.filter(e => fotoUtama(e));
    if (!berfoto.length)
        return undefined;
    const hari = Math.floor(Date.now() / 86400000);
    return berfoto[hari % berfoto.length];
}
/** Perajin menjawab "tidak mengetahui" → bukan kutipan makna, tetapi catatan. */
function maknaTidakDiketahui(t) {
    return /^perajin (tidak|belum) (mengetahui|tahu)/.test(normal(t));
}
function angkaAngka(kelas = '') {
    const p = jumlahPerajin();
    return `<div class="angka-angka ${kelas}">
      <div><b>${DATA.entri.length}</b><small>Motif</small></div>
      <div><b>${p}</b><small>Perajin</small></div>
      <div><b>${jumlahFoto()}</b><small>Foto</small></div>
    </div>`;
}
/** Satu kartu motif (dipakai di Perpustakaan & beranda). */
function kartuMotif(e) {
    const foto = fotoUtama(e);
    const ind = namaIndonesia(e);
    return `
      <a class="kartu-motif" href="#/motif/${encodeURIComponent(e.kode)}">
        <span class="gambar">${foto
        ? `<img src="${aman(foto)}" alt="" loading="lazy" decoding="async">`
        : '<span class="tanpa-foto">Foto belum tersedia</span>'}
          ${e.contoh ? lencanaContoh : ''}</span>
        <span class="teks">
          <span class="kode">${aman(e.kode)}</span>
          <b>${aman(judul(e))}</b>
          ${ind ? `<small>${aman(ind)}</small>` : ''}
          <span class="tag">${[...(e.teknik || []), ...(e.kayu || [])].map(t => `<i>${aman(t)}</i>`).join('')}</span>
        </span>
      </a>`;
}
/** Satu kartu kecil untuk deretan "Koleksi terbaru" (bisa digeser) di beranda. */
function kartuGeser(e) {
    const foto = fotoUtama(e);
    const info = [...(e.teknik || []).slice(0, 1), ...(e.kayu || []).slice(0, 1)].map(hurufBesarAwal).join(' · ');
    return `
      <a class="kartu kartu-geser" href="#/motif/${encodeURIComponent(e.kode)}">
        <span class="foto">${foto ? `<img src="${aman(foto)}" alt="" loading="lazy" decoding="async">` : '<span class="tanpa-foto">Foto belum tersedia</span>'}</span>
        <b>${aman(judul(e))}</b>${e.contoh ? lencanaContoh : ''}
        <small>${aman(info)}</small>
      </a>`;
}
const LANGKAH = [
    ['Wawancara', 'Bertanya langsung kepada perajin di bengkelnya.'],
    ['Foto 3 sudut', 'Depan, samping, dan detail dengan cara yang sama.'],
    ['Catat makna', 'Makna ditulis dengan kata-kata perajin sendiri.'],
    ['Periksa & terbit', 'Dicek kelengkapan dan izinnya, lalu masuk aplikasi.'],
];
/* ------------------------------------------------------------------ data */
async function muatData() {
    const res = await fetch(ALAMAT_DATA, { cache: 'no-cache' });
    if (!res.ok)
        throw new Error('Gagal memuat data (' + res.status + ')');
    const d = (await res.json());
    d.entri = (Array.isArray(d.entri) ? d.entri : [])
        .filter(e => e && typeof e.kode === 'string' && KODE_SAH.test(e.kode))
        .map(e => ({ ...e, foto: saringFoto(e.foto) }))
        .sort((a, b) => a.kode.localeCompare(b.kode));
    return d;
}
/* KEAMANAN: data hanya boleh menunjuk foto di folder foto/ milik aplikasi sendiri.
   Alamat lain (mis. "javascript:", situs luar) dibuang, walau datanya pernah salah ketik/diubah orang. */
const KODE_SAH = /^M\d{2,3}$/;
const FOTO_SAH = /^foto\/[A-Za-z0-9_-]+\.webp(\?v=[0-9a-f]{1,16})?$/;
function saringFoto(foto) {
    const hasil = {};
    for (const [sudut, src] of Object.entries(foto || {})) {
        if (typeof src === 'string' && FOTO_SAH.test(src))
            hasil[sudut] = src;
    }
    return hasil;
}
/* ------------------------------------------------------------------ pengatur layar (router)
   Alamat setelah tanda # menentukan layar:
     #/            Beranda
     #/motif       Perpustakaan Motif (daftar)
     #/motif/M01   Detail satu motif
     #/b #/c #/d   Modul yang sedang dibuat
     #/tentang     Tentang aplikasi
     #/karya       Di Balik Layar (karya tim siswa)                    */
function bagianAlamat() { return location.hash.replace(/^#\/?/, '').split('/').filter(Boolean); }
function tampilkan() {
    tutupPenampil();
    const [layar, kode] = bagianAlamat();
    if (isi.dataset.layar === 'perpustakaan')
        gulirPerpustakaan = window.scrollY;
    let judulKecil = '';
    if (!layar || layar === 'beranda')
        layarBeranda();
    else if (layar === 'motif' && kode)
        judulKecil = layarDetail(decodeURIComponent(kode));
    else if (layar === 'motif') {
        layarPerpustakaan();
        judulKecil = 'Perpustakaan Motif';
    }
    else if (layar === 'c')
        judulKecil = layarGame(kode);
    else if (layar === 'b' || layar === 'd')
        judulKecil = layarSegera(layar);
    else if (layar === 'tentang') {
        layarTentang();
        judulKecil = 'Tentang aplikasi';
    }
    else if (layar === 'karya') {
        layarKarya();
        judulKecil = 'Di Balik Layar';
    }
    else {
        location.replace('#/beranda');
        return;
    }
    $('#judul-layar').textContent = judulKecil;
    $('#tombol-kembali').hidden = !layar || layar === 'beranda';
    if (!layar)
        tampilkanGerbang();
    else
        sembunyikanGerbang(); // #/ = gerbang pembuka
    document.title = (judulKecil ? judulKecil + ' · ' : '') + 'JEPARA WOODTECH';
    // Kembali ke Perpustakaan → posisi gulir dikembalikan; layar lain mulai dari atas
    const keGulir = isi.dataset.layar === 'perpustakaan' ? gulirPerpustakaan : 0;
    requestAnimationFrame(() => window.scrollTo(0, keGulir));
}
function kembali() {
    const [layar, kode] = bagianAlamat();
    if (sudahPindahLayar)
        history.back();
    else
        location.replace(layar === 'motif' && kode ? '#/motif' : layar === 'c' && kode ? '#/c' : '#/beranda');
}
/* ------------------------------------------------------------------ BERANDA */
function layarBeranda() {
    isi.dataset.layar = 'beranda';
    const pilih = motifPilihan();
    const fotoPilih = pilih ? fotoUtama(pilih) : undefined;
    const terbaru = DATA.entri.slice().reverse().slice(0, 6);
    const p = jumlahPerajin();
    const gembok = `<span class="gembok">${ikon('gembok')}Desember</span>`;
    // Ringkasan pendek untuk "Motif hari ini": awal makna dari perajin, atau nama Indonesia
    const ringkas = (e) => {
        const m = e.makna_cerita;
        if (m && !maknaTidakDiketahui(m))
            return m.length > 110 ? m.slice(0, 107).trimEnd() + '…' : m;
        return namaIndonesia(e);
    };
    const meta = (e) => [e.kode, ...(e.teknik || []).slice(0, 1), ...(e.kayu || []).slice(0, 1)].map(hurufBesarAwal).join(' · ');
    isi.innerHTML = `
    <section class="sambut berhias">
      <h1>Kenali motif ukir <span>${aman(DAERAH)}</span> langsung dari perajinnya</h1>
      <p>Foto, makna, dan cerita setiap motif dari bengkel di ${aman(LOKASI)}.</p>
      <a class="cari-pintas" href="#/motif" id="cari-pintas">${ikon('cari')}Cari motif, kayu, atau teknik…</a>
    </section>

    ${adaContoh() ? `<p class="kotak-info">Data yang tampil sekarang masih <b>CONTOH</b>, bukan data asli dari perajin.</p>` : ''}

    ${pilih ? `
    <section>
      <h2 class="judul-bagian">Motif hari ini</h2>
      <a class="kartu pilihan" href="#/motif/${encodeURIComponent(pilih.kode)}">
        <span class="bingkai">${fotoPilih
        ? `<img src="${aman(fotoPilih)}" alt="" decoding="async" fetchpriority="high">`
        : '<span class="tanpa-foto">Foto belum tersedia</span>'}</span>
        <span class="teks">
          <span class="meta">${aman(meta(pilih))}</span>
          <b>${aman(judul(pilih))} ${pilih.contoh ? lencanaContoh : ''}</b>
          ${ringkas(pilih) ? `<span class="ringkas">${aman(ringkas(pilih))}</span>` : ''}
          <span class="lanjut">Lihat motif ›</span>
        </span>
      </a>
    </section>` : ''}

    <section>
      <h2 class="judul-bagian">Jelajahi</h2>
      <nav class="menu" aria-label="Menu utama">
        <a class="kartu" href="#/motif"><span class="ikon-bulat">${ikon('buku')}</span><b>Perpustakaan Motif</b><small>${DATA.entri.length} motif tersimpan</small></a>
        <a class="kartu" href="#/c"><span class="ikon-bulat">${ikon('bintang')}</span><b>Game Tebak Motif</b><small>Tebak dan susun motif</small></a>
        <a class="kartu dikunci" href="#/b">${gembok}<span class="ikon-bulat">${ikon('toko')}</span><b>Katalog Perajin</b><small>${p ? p + ' perajin' : 'Kenali perajin & karyanya'}</small></a>
        <a class="kartu dikunci" href="#/d">${gembok}<span class="ikon-bulat">${ikon('mik')}</span><b>Misi Wawancara</b><small>Bertanya ke perajin</small></a>
      </nav>
    </section>

    <section>
      <h2 class="judul-bagian">Jejak motif di batu</h2>
      <p class="pengantar-bagian">Ukiran batu yang dipotret tim. Kami sedang bertanya kepada perajin:
         apakah motif seperti ini juga hidup di ukiran kayu ${aman(DAERAH)}?</p>
      <div class="geser-batu">${GALERI_BATU.map(([berkas, nama, bundar], n) => `
        <button type="button" class="kartu kartu-batu${bundar ? ' bundar' : ''}" data-n="${n}">
          <span class="foto"><img src="gerbang/${berkas}.webp" alt="" loading="lazy" decoding="async"></span>
          <b>${nama}</b><small>Ukiran batu</small>
        </button>`).join('')}</div>
      <p class="catatan-kecil">Nama di atas adalah sebutan sementara dari tim. <a href="#/karya">Cerita selengkapnya ›</a></p>
    </section>

    ${terbaru.length ? `
    <section>
      <h2 class="judul-bagian">Koleksi terbaru <a href="#/motif">Lihat semua ›</a></h2>
      <div class="geser-koleksi">${terbaru.map(kartuGeser).join('')}</div>
    </section>` : ''}

    <section class="kotak-tentang">
      <h2>Di balik ensiklopedia ini</h2>
      <p>Setiap motif didokumentasikan langsung di bengkel: perajin diwawancarai, ukiran difoto dari tiga sudut,
         dan maknanya ditulis sesuai penuturan perajin.</p>
      <a href="#/karya">Cara kami mencatat motif ›</a>
    </section>

    <footer class="kaki">
      Karya <b>${aman(TIM)}</b><br>bersama para perajin ukir ${aman(LOKASI)}<br>
      <a href="#/karya">Di balik layar</a> · <a href="#/tentang">Tentang</a> · data ${aman(DATA.dibuat || '-')}<br>
      <span class="en" lang="en">Digital Encyclopedia of ${aman(DAERAH)} Wood Carving Motifs</span>
    </footer>`;
    // Ketuk kotak cari di beranda → buka Perpustakaan dengan kotak cari siap diketik
    $mungkin('#cari-pintas')?.addEventListener('click', () => { fokusCari = true; });
    // Ketuk foto ukiran batu → perbesar
    semua('.kartu-batu', isi).forEach(b => b.addEventListener('click', () => {
        const [berkas, nama] = GALERI_BATU[Number(b.dataset.n)];
        bukaPenampil(`gerbang/${berkas}.webp`, `${nama} — ukiran batu, difoto tim ${TANGGAL_FOTO_BATU}`);
    }));
}
/* ------------------------------------------------------------------ MODUL A: PERPUSTAKAAN */
function layarPerpustakaan() {
    isi.dataset.layar = 'perpustakaan';
    const chip = (grup, nilai, label) => `<button type="button" class="chip" data-grup="${grup}" data-nilai="${aman(nilai)}"
       aria-pressed="${saring[grup] === nilai}">${aman(label)}</button>`;
    const grupChip = (grup, judulGrup, nilai) => nilai.length ? `
      <div class="grup-chip" role="group" aria-label="${judulGrup}">
        <span class="label-grup">${judulGrup}</span>
        <div class="chips">${chip(grup, '', 'Semua')}${nilai.map(v => chip(grup, v, hurufBesarAwal(v))).join('')}</div>
      </div>` : '';
    isi.innerHTML = `
    <header class="kepala-layar">
      <h1>Perpustakaan Motif</h1>
      <p>Koleksi motif ukir hasil dokumentasi tim siswa bersama perajin ${LOKASI}.</p>
    </header>
    <div class="kotak-cari">
      ${ikon('cari')}
      <input type="search" id="cari" placeholder="Cari nama motif, ciri, makna…"
             value="${aman(saring.cari)}" autocomplete="off" enterkeyhint="search" aria-label="Cari motif">
    </div>
    ${grupChip('teknik', 'Teknik', daftarUnik('teknik'))}
    ${grupChip('kayu', 'Kayu', daftarUnik('kayu'))}
    <p class="hasil-jumlah" id="hasil-jumlah" aria-live="polite"></p>
    <div class="kisi-motif" id="kisi-motif"></div>`;
    $('#cari').addEventListener('input', ev => {
        saring.cari = ev.target.value;
        isiDaftar();
    });
    semua('.chip', isi).forEach(b => b.addEventListener('click', () => {
        const grup = b.dataset.grup;
        saring[grup] = b.dataset.nilai ?? '';
        semua(`.chip[data-grup="${grup}"]`, isi)
            .forEach(x => x.setAttribute('aria-pressed', String(x === b)));
        isiDaftar();
    }));
    isiDaftar();
    if (fokusCari) {
        fokusCari = false;
        $('#cari').focus();
    }
}
/** Apakah entri cocok dengan pencarian + filter? Semua kata yang diketik harus ditemukan. */
function cocok(e) {
    if (saring.teknik && !(e.teknik || []).includes(saring.teknik))
        return false;
    if (saring.kayu && !(e.kayu || []).includes(saring.kayu))
        return false;
    const kata = normal(saring.cari).split(/\s+/).filter(Boolean);
    if (!kata.length)
        return true;
    const teks = normal([e.kode, e.nama_lokal, e.nama_indonesia, e.varian, e.makna_cerita,
        ...(e.ciri || []), ...(e.teknik || []), ...(e.kayu || []), ...(e.alat || []),
        e.perajin?.nama, e.perajin?.bengkel].join(' '));
    return kata.every(k => teks.includes(k));
}
function isiDaftar() {
    const hasil = DATA.entri.filter(cocok);
    const disaring = saring.cari || saring.teknik || saring.kayu;
    $('#hasil-jumlah').innerHTML = disaring
        ? `${hasil.length} dari ${DATA.entri.length} motif · <button type="button" class="tautan" id="hapus-saring">hapus filter</button>`
        : `${hasil.length} motif`;
    $mungkin('#hapus-saring')?.addEventListener('click', () => {
        saring.cari = saring.teknik = saring.kayu = '';
        layarPerpustakaan();
    });
    $('#kisi-motif').innerHTML = hasil.length ? hasil.map(kartuMotif).join('') : `<p class="kosong">Tidak ada motif yang cocok.<br>Coba kata lain atau hapus filter.</p>`;
}
function layarDetail(kode) {
    isi.dataset.layar = 'detail';
    const i = DATA.entri.findIndex(e => e.kode === kode);
    if (i < 0) {
        isi.innerHTML = `<p class="kosong">Motif <b>${aman(kode)}</b> tidak ditemukan.</p>
      <p class="tengah"><a class="tombol" href="#/motif">Ke Perpustakaan Motif</a></p>`;
        return 'Perpustakaan Motif';
    }
    const e = DATA.entri[i];
    const sebelum = DATA.entri[i - 1];
    const sesudah = DATA.entri[i + 1];
    const foto = URUTAN_SUDUT
        .filter(s => e.foto?.[s])
        .map(s => ({ sudut: s, src: e.foto[s] }));
    const ind = namaIndonesia(e);
    const p = e.perajin || {};
    const bagian = (judulBagian, html) => `<section class="bagian"><h2>${judulBagian}</h2>${html}</section>`;
    const redup = (t) => `<p class="redup">${t}</p>`;
    const chipLink = (grup, nilai) => `<a class="chip kecil" href="#/motif" data-grup="${grup}" data-nilai="${aman(nilai)}">${aman(hurufBesarAwal(nilai))}</a>`;
    isi.innerHTML = `
    ${e.contoh ? `<p class="kotak-info">${lencanaContoh} Entri ini <b>contoh</b>, bukan data asli dari perajin.</p>` : ''}
    <div class="galeri">
      ${foto.length ? `
        <div class="geser" id="geser">
          ${foto.map((f, n) => `
            <figure data-n="${n}">
              <button type="button" class="buka-foto" data-n="${n}" aria-label="Perbesar foto ${NAMA_SUDUT[f.sudut]}">
                <img src="${aman(f.src)}" alt="${aman(judul(e))} — tampak ${NAMA_SUDUT[f.sudut].toLowerCase()}" decoding="async">
              </button>
              <figcaption>${NAMA_SUDUT[f.sudut]}</figcaption>
            </figure>`).join('')}
        </div>
        ${foto.length > 1 ? `<div class="titik" id="titik">${foto.map((f, n) => `<button type="button" data-n="${n}" aria-label="Foto ${NAMA_SUDUT[f.sudut]}" aria-current="${n === 0}">${NAMA_SUDUT[f.sudut]}</button>`).join('')}</div>` : ''}`
        : '<div class="tanpa-foto besar">Foto belum tersedia</div>'}
    </div>

    <header class="judul-motif">
      <p class="label-kecil">Motif ${aman(e.kode)}</p>
      <h1>${aman(judul(e))}</h1>
      ${ind ? `<p>${aman(ind)}</p>` : ''}
    </header>

    ${e.makna_cerita && !maknaTidakDiketahui(e.makna_cerita) ? `
      <figure class="kutipan">
        ${ikon('kutip')}
        <p class="label-kecil">Makna & cerita</p>
        <blockquote>${aman(e.makna_cerita)}</blockquote>
        <figcaption>— dituturkan oleh ${p.nama ? aman(p.nama) : 'perajin'}${p.bengkel ? `, ${aman(p.bengkel)}` : ''}</figcaption>
      </figure>` : `
      <figure class="kutipan kosong-makna">
        <p class="label-kecil">Makna & cerita</p>
        <blockquote>${e.makna_cerita
        ? 'Perajin yang diwawancarai belum mengetahui makna motif ini. Kalau kamu tahu ceritanya, tanyakan ke perajin lain!'
        : 'Belum ada cerita yang tercatat dari perajin.'}</blockquote>
      </figure>`}

    ${bagian('Ciri visual', (e.ciri || []).length
        ? `<ul>${e.ciri.map(c => `<li>${aman(c)}</li>`).join('')}</ul>` : redup('Belum tercatat.'))}

    ${e.varian ? bagian('Varian', `<p>${aman(hurufBesarAwal(e.varian))}</p>`) : ''}

    ${bagian('Teknik & alat', `
      <div class="chips">${(e.teknik || []).map(t => chipLink('teknik', t)).join('') || '<span class="redup">-</span>'}</div>
      ${(e.alat || []).length ? `<p class="alat"><b>Alat:</b> ${e.alat.map(aman).join(', ')}</p>` : ''}`)}

    ${bagian('Jenis kayu', `<div class="chips">${(e.kayu || []).map(k => chipLink('kayu', k)).join('') || '<span class="redup">-</span>'}</div>`)}

    ${bagian('Perajin', (p.nama || p.bengkel)
        ? `<p class="perajin">${p.nama ? `<b>${aman(p.nama)}</b>` : ''}${p.nama && p.bengkel ? '<br>' : ''}${p.bengkel ? aman(p.bengkel) : ''}</p>`
        : redup('Identitas perajin tidak ditampilkan (sesuai izin perajin).'))}

    <aside class="jejak">
      ${ikon('mik')}
      <div>
        <p class="label-kecil">Karya Tim Siswa</p>
        <p>Didokumentasikan oleh <b>${aman(TIM)}</b> melalui wawancara langsung${p.nama
        ? ` bersama <b>${aman(p.nama)}</b>` : ' bersama perajin'} di ${LOKASI}.</p>
        <a href="#/karya">Bagaimana motif ini dicatat? ›</a>
      </div>
    </aside>

    ${e.lisensi && foto.length ? `<p class="lisensi"><b>Lisensi foto: ${aman(e.lisensi)}.</b> ${e.lisensi === 'CC BY-NC 4.0'
        ? 'Boleh dibagikan untuk tujuan non-komersial dengan menyebut nama perajin.'
        : 'Hanya untuk aplikasi ini. Jangan disalin atau dipakai ulang tanpa izin perajin.'}</p>` : ''}

    <nav class="sebelum-sesudah" aria-label="Motif lain">
      ${sebelum ? `<a href="#/motif/${encodeURIComponent(sebelum.kode)}">‹ ${aman(judul(sebelum))}</a>` : '<span></span>'}
      ${sesudah ? `<a href="#/motif/${encodeURIComponent(sesudah.kode)}" class="kanan">${aman(judul(sesudah))} ›</a>` : '<span></span>'}
    </nav>`;
    // Ketuk chip teknik/kayu → buka Perpustakaan yang sudah tersaring
    semua('a.chip[data-grup]', isi).forEach(a => a.addEventListener('click', () => {
        saring.cari = '';
        saring.teknik = '';
        saring.kayu = '';
        saring[a.dataset.grup] = a.dataset.nilai ?? '';
        gulirPerpustakaan = 0;
    }));
    // Galeri: geser foto, tombol penanda, ketuk untuk perbesar
    const geser = $mungkin('#geser');
    if (geser) {
        const titik = semua('#titik button', isi);
        titik.forEach(b => b.addEventListener('click', () => geser.scrollTo({ left: geser.clientWidth * Number(b.dataset.n), behavior: 'smooth' })));
        geser.addEventListener('scroll', () => {
            const n = Math.round(geser.scrollLeft / geser.clientWidth);
            titik.forEach(b => b.setAttribute('aria-current', String(Number(b.dataset.n) === n)));
        }, { passive: true });
        semua('.buka-foto', isi).forEach(b => b.addEventListener('click', () => {
            const f = foto[Number(b.dataset.n)];
            bukaPenampil(f.src, `${judul(e)} — ${NAMA_SUDUT[f.sudut]}`);
        }));
    }
    return 'Perpustakaan Motif';
}
/* ------------------------------------------------------------------ penampil foto layar penuh */
function bukaPenampil(src, teks) {
    const gambar = $('#penampil-gambar');
    gambar.src = src;
    gambar.alt = teks;
    $('#penampil-teks').textContent = teks;
    $('#penampil').hidden = false;
    document.body.classList.add('terkunci');
}
function tutupPenampil() {
    $('#penampil').hidden = true;
    document.body.classList.remove('terkunci');
}
$('#penampil').addEventListener('click', tutupPenampil);
document.addEventListener('keydown', ev => { if (ev.key === 'Escape')
    tutupPenampil(); });
/* ------------------------------------------------------------------ MODUL C: GAME TEBAK & SUSUN MOTIF
   Dua permainan:
     - Tebak Motif : 10 soal. Foto → pilih nama, atau ciri → pilih foto.
     - Susun Motif : foto motif dipotong 3×3 dan diacak; tukar kepingan sampai utuh.
   Soal ADAPTIF (rumus proposal):  P(i) = w_i / Σ w_j ,  w_i = 1 + 2 × (1 − a_i)
     a_i = proporsi jawaban benar pada motif i dalam 5 percobaan terakhir (belum pernah = 0).
     → motif yang sering salah lebih sering muncul.
   Skor & lencana HANYA disimpan di HP ini (localStorage). Tidak ada yang dikirim. */
const KUNCI_GAME = 'woodtech-game-v1';
const JUMLAH_SOAL = 10;
const BATAS_RIWAYAT = 5;
const GAME_KOSONG = { riwayat: {}, lencana: [], terbaik: 0, ronde: 0, susun: 0, beruntun: 0, pernahBenar: [] };
function bacaGame() {
    try {
        const s = JSON.parse(localStorage.getItem(KUNCI_GAME) || 'null');
        return { ...GAME_KOSONG, ...(s || {}) };
    }
    catch {
        return { ...GAME_KOSONG, riwayat: {}, lencana: [], pernahBenar: [] };
    }
}
function simpanGame(g) {
    try {
        localStorage.setItem(KUNCI_GAME, JSON.stringify(g));
    }
    catch { /* mode penyamaran: skor tidak tersimpan */ }
}
const LENCANA = [
    ['pertama', 'Langkah Pertama', 'Jawab benar untuk pertama kali'],
    ['beruntun5', 'Mata Jeli', '5 jawaban benar berturut-turut'],
    ['sempurna', 'Sempurna', 'Skor 100 dalam satu ronde Tebak'],
    ['tekun', 'Rajin Berlatih', 'Selesaikan 5 ronde Tebak'],
    ['penyusun', 'Penyusun Ulung', 'Selesaikan 5 Susun Motif'],
    ['kenal', 'Kenal Semua', 'Pernah menjawab benar setiap motif'],
];
/** Motif yang bisa dimainkan = yang punya minimal satu foto. */
function motifGame() { return DATA.entri.filter(e => fotoUtama(e)); }
/** a_i: proporsi benar dalam 5 percobaan terakhir (belum pernah dicoba = 0). */
function akurasi(g, kode) {
    const r = g.riwayat[kode] || [];
    return r.length ? r.reduce((a, b) => a + b, 0) / r.length : 0;
}
/** Pilih motif secara acak berbobot: P(i) = w_i / Σ w_j, w_i = 1 + 2 × (1 − a_i). */
function pilihAdaptif(daftar, g, hindari) {
    const calon = daftar.length > 1 && hindari ? daftar.filter(e => e.kode !== hindari) : daftar;
    const bobot = calon.map(e => 1 + 2 * (1 - akurasi(g, e.kode)));
    let acak = Math.random() * bobot.reduce((a, b) => a + b, 0);
    for (let i = 0; i < calon.length; i++) {
        acak -= bobot[i];
        if (acak <= 0)
            return calon[i];
    }
    return calon[calon.length - 1];
}
function acakUrutan(a) {
    const b = a.slice();
    for (let i = b.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [b[i], b[j]] = [b[j], b[i]];
    }
    return b;
}
function fotoAcak(e) {
    const ada = URUTAN_SUDUT.map(s => e.foto?.[s]).filter((f) => !!f);
    return ada[Math.floor(Math.random() * ada.length)];
}
/** Catat satu jawaban; kembalikan lencana yang BARU didapat. */
function catatJawaban(g, kode, benar) {
    const r = (g.riwayat[kode] || []).concat(benar ? 1 : 0).slice(-BATAS_RIWAYAT);
    g.riwayat[kode] = r;
    g.beruntun = benar ? g.beruntun + 1 : 0;
    if (benar && !g.pernahBenar.includes(kode))
        g.pernahBenar.push(kode);
    return periksaLencana(g);
}
function periksaLencana(g, skorRonde) {
    const baru = [];
    const beri = (k, syarat) => { if (syarat && !g.lencana.includes(k)) {
        g.lencana.push(k);
        baru.push(k);
    } };
    const semuaKode = motifGame().map(e => e.kode);
    beri('pertama', g.pernahBenar.length > 0);
    beri('beruntun5', g.beruntun >= 5);
    beri('sempurna', skorRonde === 100);
    beri('tekun', g.ronde >= 5);
    beri('penyusun', g.susun >= 5);
    beri('kenal', semuaKode.length >= 3 && semuaKode.every(k => g.pernahBenar.includes(k)));
    return baru;
}
function namaLencana(k) { return LENCANA.find(l => l[0] === k)?.[1] ?? k; }
function kabarLencana(baru) {
    return baru.length ? `<p class="lencana-baru">${ikon('bintang')} Lencana baru: <b>${baru.map(namaLencana).map(aman).join(', ')}</b></p>` : '';
}
function layarGame(mode) {
    isi.dataset.layar = 'game';
    const daftar = motifGame();
    if (daftar.length < 2) {
        isi.innerHTML = `<section class="segera"><span class="ikon-besar">${ikon('bintang')}</span>
      <h1>Game Tebak & Susun Motif</h1>
      <p>Game butuh minimal 2 motif yang sudah berfoto. Sekarang baru ada ${daftar.length}.</p>
      <a class="tombol" href="#/motif">Buka Perpustakaan Motif</a></section>`;
        return 'Game Tebak & Susun';
    }
    if (mode === 'tebak') {
        mulaiTebak(daftar);
        return 'Tebak Motif';
    }
    if (mode === 'susun') {
        mulaiSusun(daftar);
        return 'Susun Motif';
    }
    const g = bacaGame();
    isi.innerHTML = `
    <section class="game-sambut">
      <span class="ikon-besar">${ikon('bintang')}</span>
      <h1>Game Tebak & Susun Motif</h1>
      <p>Soal menyesuaikan kemampuanmu: motif yang sering salah akan lebih sering muncul.</p>
    </section>
    <nav class="menu game-pilih" aria-label="Pilih permainan">
      <a class="kartu" href="#/c/tebak"><span class="ikon-bulat">${ikon('cari')}</span><b>Tebak Motif</b><small>10 soal · foto & ciri</small></a>
      <a class="kartu" href="#/c/susun"><span class="ikon-bulat">${ikon('bintang')}</span><b>Susun Motif</b><small>Susun kepingan jadi motif utuh</small></a>
    </nav>
    <section>
      <h2 class="judul-bagian">Catatanmu</h2>
      <div class="angka-angka">
        <div><b>${g.terbaik}</b><small>Skor terbaik</small></div>
        <div><b>${g.ronde}</b><small>Ronde tebak</small></div>
        <div><b>${g.susun}</b><small>Motif disusun</small></div>
      </div>
    </section>
    <section>
      <h2 class="judul-bagian">Lencana (${g.lencana.length}/${LENCANA.length})</h2>
      <ul class="daftar-lencana">${LENCANA.map(([k, nama, cara]) => `
        <li class="${g.lencana.includes(k) ? 'dapat' : ''}">
          <span class="ikon-bulat">${ikon(g.lencana.includes(k) ? 'bintang' : 'gembok')}</span>
          <span><b>${nama}</b><small>${cara}</small></span>
        </li>`).join('')}</ul>
    </section>
    <p class="catatan-kecil">Skor dan lencana hanya disimpan di HP ini. Tidak ada akun dan tidak ada data yang dikirim.</p>`;
    return 'Game Tebak & Susun';
}
function buatSoal(daftar, g, sebelumnya) {
    const motif = pilihAdaptif(daftar, g, sebelumnya);
    const pengecoh = acakUrutan(daftar.filter(e => e.kode !== motif.kode)).slice(0, 3);
    const pilihan = acakUrutan([motif, ...pengecoh]);
    // Soal "ciri → foto" hanya kalau motif punya ciri yang tercatat; selebihnya "foto → nama"
    const ciri = (motif.ciri || []).filter(Boolean);
    const jenis = ciri.length && Math.random() < 0.4 ? 'ciri' : 'foto';
    return { motif, jenis, pilihan, foto: fotoAcak(motif), petunjuk: jenis === 'ciri' ? ciri.join(' · ') : '' };
}
function mulaiTebak(daftar) {
    const g = bacaGame();
    let nomor = 0, benar = 0, sebelumnya;
    const lencanaBaru = [];
    const tampilSoal = () => {
        const s = buatSoal(daftar, g, sebelumnya);
        sebelumnya = s.motif.kode;
        isi.innerHTML = `
      <div class="game-kepala"><span>Soal ${nomor + 1}/${JUMLAH_SOAL}</span><span>Skor ${benar * 10}</span></div>
      <div class="game-jalur"><span id="jalur"></span></div>
      ${s.jenis === 'foto' ? `
        <figure class="soal-foto"><img src="${aman(s.foto)}" alt="Foto motif yang harus ditebak"></figure>
        <h1 class="soal-tanya">Motif apakah ini?</h1>
        <div class="jawab-teks">${s.pilihan.map(e => `<button type="button" class="jawab" data-kode="${aman(e.kode)}">${aman(judul(e))}</button>`).join('')}</div>`
            : `
        <h1 class="soal-tanya">Motif mana yang punya ciri ini?</h1>
        <p class="soal-petunjuk">${aman(s.petunjuk)}</p>
        <div class="jawab-foto">${s.pilihan.map(e => `<button type="button" class="jawab" data-kode="${aman(e.kode)}" aria-label="${aman(judul(e))}">
             <img src="${aman(fotoUtama(e) || '')}" alt=""></button>`).join('')}</div>`}
      <div id="umpan" class="umpan" aria-live="polite"></div>`;
        $('#jalur').style.width = `${(nomor / JUMLAH_SOAL) * 100}%`;
        semua('.jawab', isi).forEach(b => b.addEventListener('click', () => {
            const tepat = b.dataset.kode === s.motif.kode;
            if (tepat)
                benar++;
            lencanaBaru.push(...catatJawaban(g, s.motif.kode, tepat));
            simpanGame(g);
            semua('.jawab', isi).forEach(x => {
                x.disabled = true;
                if (x.dataset.kode === s.motif.kode)
                    x.classList.add('benar');
                else if (x === b)
                    x.classList.add('salah');
            });
            const ciri = (s.motif.ciri || []).slice(0, 2).join(' · ');
            $('#umpan').innerHTML = `
        <p class="${tepat ? 'kabar-benar' : 'kabar-salah'}">${tepat ? 'Benar! +10' : `Belum tepat. Jawabannya <b>${aman(judul(s.motif))}</b>.`}</p>
        ${!tepat && ciri ? `<p class="redup">Ciri: ${aman(ciri)}</p>` : ''}
        <button type="button" class="tombol" id="lanjut">${nomor + 1 < JUMLAH_SOAL ? 'Soal berikutnya' : 'Lihat hasil'}</button>`;
            $('#lanjut').addEventListener('click', () => { nomor++; if (nomor < JUMLAH_SOAL)
                tampilSoal();
            else
                selesai(); });
            $('#lanjut').focus();
        }));
    };
    const selesai = () => {
        const skor = benar * 10;
        g.ronde++;
        g.terbaik = Math.max(g.terbaik, skor);
        lencanaBaru.push(...periksaLencana(g, skor));
        simpanGame(g);
        const pesan = skor >= 80 ? 'Hebat! Kamu sudah mengenal motif-motif ini.'
            : skor >= 50 ? 'Bagus! Motif yang salah akan lebih sering muncul supaya kamu makin hafal.'
                : 'Tidak apa-apa. Lihat lagi Perpustakaan Motif, lalu coba lagi.';
        isi.innerHTML = `
      <section class="game-hasil">
        <p class="label-kecil">Hasil ronde</p>
        <p class="skor-besar">${skor}</p>
        <p>${benar} dari ${JUMLAH_SOAL} benar. ${pesan}</p>
        ${kabarLencana(lencanaBaru)}
        <div class="tombol-baris">
          <a class="tombol" href="#/c">Kembali ke Game</a>
          <button type="button" class="tombol kedua" id="ulang">Main lagi</button>
        </div>
        <a href="#/motif">Pelajari motif di Perpustakaan ›</a>
      </section>`;
        $('#ulang').addEventListener('click', () => mulaiTebak(daftar));
    };
    tampilSoal();
}
/* ---------- Susun Motif ---------- */
const SISI_KEPING = 3; // 3 × 3 kepingan
function mulaiSusun(daftar) {
    const g = bacaGame();
    const motif = pilihAdaptif(daftar, g);
    const foto = motif.foto?.depan || fotoUtama(motif) || '';
    const n = SISI_KEPING * SISI_KEPING;
    // urutan[i] = nomor kepingan asli yang sekarang berada di kotak i
    let urutan = acakUrutan([...Array(n).keys()]);
    while (urutan.every((v, i) => v === i))
        urutan = acakUrutan(urutan);
    let terpilih = null, langkah = 0, selesai = false;
    isi.innerHTML = `
    <div class="game-kepala"><span>Susun Motif</span><span id="langkah">0 tukar</span></div>
    <h1 class="soal-tanya">Susun kepingan sampai motifnya utuh</h1>
    <p class="redup tengah">Ketuk dua kepingan untuk menukar tempatnya.</p>
    <div class="papan-susun" id="papan" role="grid" aria-label="Papan susun motif"></div>
    <div id="umpan" class="umpan" aria-live="polite">
      <div class="tombol-baris">
        <button type="button" class="tombol kedua" id="lihat">Intip foto utuh</button>
        <button type="button" class="tombol kedua" id="menyerah">Menyerah</button>
      </div>
    </div>`;
    const papan = $('#papan');
    // Ukuran papan mengikuti perbandingan foto, supaya kepingan tidak gepeng
    const gambar = new Image();
    gambar.onload = () => { papan.style.aspectRatio = `${gambar.naturalWidth} / ${gambar.naturalHeight}`; };
    gambar.src = foto;
    const gambarPapan = () => {
        papan.replaceChildren(...urutan.map((asli, kotak) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'keping' + (terpilih === kotak ? ' dipilih' : '') + (selesai ? ' tuntas' : '');
            b.setAttribute('aria-label', `Kepingan ${kotak + 1}`);
            b.style.backgroundImage = `url("${foto}")`;
            const x = (asli % SISI_KEPING) / (SISI_KEPING - 1) * 100, y = Math.floor(asli / SISI_KEPING) / (SISI_KEPING - 1) * 100;
            b.style.backgroundPosition = `${x}% ${y}%`;
            b.disabled = selesai;
            b.addEventListener('click', () => ketuk(kotak));
            return b;
        }));
    };
    const akhiri = (berhasil) => {
        selesai = true;
        if (berhasil)
            g.susun++;
        const baru = catatJawaban(g, motif.kode, berhasil);
        simpanGame(g);
        if (!berhasil)
            urutan = [...Array(n).keys()];
        gambarPapan();
        $('#umpan').innerHTML = `
      <p class="${berhasil ? 'kabar-benar' : 'kabar-salah'}">${berhasil ? `Utuh! Selesai dalam ${langkah} tukar.` : 'Ini susunan yang benar.'}</p>
      <p>Motif ini: <b>${aman(judul(motif))}</b>${namaIndonesia(motif) ? ` (${aman(namaIndonesia(motif))})` : ''}</p>
      ${kabarLencana(baru)}
      <div class="tombol-baris">
        <button type="button" class="tombol" id="ulang">Susun motif lain</button>
        <a class="tombol kedua" href="#/motif/${encodeURIComponent(motif.kode)}">Lihat motif</a>
      </div>`;
        $('#ulang').addEventListener('click', () => mulaiSusun(daftar));
    };
    const ketuk = (kotak) => {
        if (selesai)
            return;
        if (terpilih === null) {
            terpilih = kotak;
            gambarPapan();
            return;
        }
        if (terpilih !== kotak) {
            [urutan[terpilih], urutan[kotak]] = [urutan[kotak], urutan[terpilih]];
            langkah++;
            $('#langkah').textContent = `${langkah} tukar`;
        }
        terpilih = null;
        gambarPapan();
        if (urutan.every((v, i) => v === i))
            akhiri(true);
    };
    gambarPapan();
    $('#lihat').addEventListener('click', () => bukaPenampil(foto, 'Bentuk utuh motif yang sedang disusun'));
    $('#menyerah').addEventListener('click', () => akhiri(false));
}
/* ------------------------------------------------------------------ modul berikutnya & tentang */
function layarSegera(huruf) {
    isi.dataset.layar = 'segera';
    const daftar = {
        b: ['toko', 'Katalog Titik Temu', 'Kartu perajin dan produknya, dengan tombol telepon/WhatsApp.'],
        c: ['bintang', 'Game Tebak & Susun Motif', 'Kuis foto motif dan menyusun unsur motif, dengan soal yang menyesuaikan kemampuanmu.'],
        d: ['mik', 'Misi Wawancara', 'Panduan langkah demi langkah untuk mewawancarai perajin.'],
    };
    const [namaIkon, namaModul, keterangan] = daftar[huruf];
    isi.innerHTML = `
    <section class="segera">
      <span class="ikon-besar">${ikon(namaIkon)}</span>
      <h1>${namaModul}</h1>
      <p>${keterangan}</p>
      <p class="redup">Modul ini sedang dibuat dan akan muncul di pembaruan berikutnya.</p>
      <a class="tombol" href="#/motif">Buka Perpustakaan Motif</a>
    </section>`;
    return namaModul;
}
function layarTentang() {
    isi.dataset.layar = 'tentang';
    isi.innerHTML = `
    <section class="teks-panjang">
      <h1>Tentang JEPARA WOODTECH</h1>
      <p>Ensiklopedia digital motif ukir JEPARA. Isinya dikumpulkan dari wawancara dengan perajin di
         ${LOKASI}, untuk ${KEGIATAN}.</p>
      <h2>Privasi</h2>
      <ul>
        <li>Tanpa akun, tanpa iklan, tanpa pembayaran.</li>
        <li>Nama, bengkel, dan foto perajin hanya ditampilkan bila perajin mengizinkan.</li>
        <li>Aplikasi tidak mengirim data pribadimu ke mana pun.</li>
      </ul>
      <h2>Tanpa internet</h2>
      <p>Setelah dibuka sekali dengan internet, semua halaman dan foto tersimpan di HP.
         Aplikasi tetap bisa dibuka walau HP dalam mode pesawat.</p>
      <p id="info-offline" class="redup"></p>
      <p class="redup">Data diperbarui: ${aman(DATA.dibuat || '-')} · ${DATA.entri.length} motif</p>
      <h2 lang="en">In English</h2>
      <p class="en-ringkas" lang="en">JEPARA WOODTECH is a digital encyclopedia of JEPARA wood carving motifs,
         built by junior high school students for ISPO 2026. Students interviewed carvers in ${LOKASI},
         photographed each motif from three angles, and recorded its meaning in the carvers' own words.
         The app works offline, needs no account, and shows no ads. Content is in Indonesian.</p>
      <p class="redup">Huruf: Plus Jakarta Sans, karya Tokotype (Indonesia), lisensi SIL Open Font License.</p>
    </section>`;
    perbaruiLencanaOffline();
}
/* ------------------------------------------------------------------ DI BALIK LAYAR (karya tim siswa) */
function layarKarya() {
    isi.dataset.layar = 'karya';
    const kayu = daftarUnik('kayu').length, teknik = daftarUnik('teknik').length;
    isi.innerHTML = `
    <section class="teks-panjang">
      <h1>Di Balik Layar</h1>
      <p class="pembuka">Ensiklopedia ini bukan disalin dari internet. Setiap motif dikumpulkan sendiri oleh
         siswa SMP yang datang ke bengkel perajin di ${LOKASI}.</p>
      ${angkaAngka()}
      <p class="redup">${kayu} jenis kayu · ${teknik} teknik ukir tercatat${adaContoh() ? ' · masih data CONTOH' : ''}</p>

      <h2>Empat langkah mencatat satu motif</h2>
      <ol class="langkah panjang">
        ${LANGKAH.map(([j, k], n) => `<li><span class="no">${n + 1}</span><span><b>${j}</b>${k}</span></li>`).join('')}
      </ol>

      <h2>Janji kami kepada perajin</h2>
      <ul>
        <li>Wawancara dan foto hanya dilakukan <b>setelah perajin mengizinkan</b>.</li>
        <li>Makna motif ditulis <b>dengan kata-kata perajin</b>, tidak dikarang atau diubah.</li>
        <li>Nama, bengkel, dan foto perajin hanya tampil kalau perajin setuju.</li>
        <li>Hal yang perajin minta dirahasiakan tidak pernah dimasukkan ke aplikasi.</li>
      </ul>

      <h2>Kualitas data</h2>
      <p>Setiap entri diperiksa dengan <b>10 bidang wajib</b> (nama, ciri, teknik, kayu, makna, perajin, foto,
         izin, dan lainnya). Motif baru diterbitkan setelah lengkap dan izinnya jelas.</p>

      <h2>Hiasan gerbang: jejak motif di batu</h2>
      <p>Pintu gerbang aplikasi ini dihias dengan foto ukiran batu yang dipotret tim pada ${TANGGAL_FOTO_BATU}${LOKASI_BATU ? ` di ${aman(LOKASI_BATU)}` : ''}. Medalion jalinan, sulur, bunga, dan paviliun di foto itu
         adalah bentuk-bentuk yang juga kami cari di ukiran kayu.</p>
      <p>Pertanyaan yang sedang kami bawa ke bengkel perajin: <b>apakah motif ini juga dipakai pada ukiran kayu,
         dan apa namanya?</b> Jawaban perajin akan kami tulis di sini. Sampai saat itu, nama di galeri hanyalah
         sebutan sementara dari tim.</p>
      <p><a class="tombol" href="#/beranda">Lihat galeri ukiran batu</a></p>

      <h2>Tim</h2>
      <p>${TIM}. Bagian dari ${KEGIATAN}, bersama para perajin ${LOKASI}.
         Terima kasih kepada semua perajin yang telah berbagi cerita.</p>
      <p class="tengah"><a class="tombol" href="#/motif">Lihat koleksi motif</a></p>
    </section>`;
}
/* ------------------------------------------------------------------ SIMPAN OFFLINE
   sw.ts menyimpan halaman & data. Di sini kita pastikan SEMUA foto ikut tersimpan
   (bukan hanya foto yang sudah pernah dilihat), lalu buang foto versi lama.        */
const statusOffline = {
    siap: false, tersimpan: 0, total: 0,
    didukung: 'serviceWorker' in navigator && 'caches' in window,
};
/* Dijaga supaya tidak berjalan dua kali bersamaan (hitungan bisa kacau, mis. "12/6"). */
let sedangMenyimpan = null;
let perluUlang = false;
function simpanSemuaFoto() {
    if (sedangMenyimpan) {
        perluUlang = true;
        return sedangMenyimpan;
    }
    sedangMenyimpan = simpanSemuaFotoSekali().finally(() => {
        sedangMenyimpan = null;
        if (perluUlang) {
            perluUlang = false;
            void simpanSemuaFoto();
        }
    });
    return sedangMenyimpan;
}
async function simpanSemuaFotoSekali() {
    if (!statusOffline.didukung) {
        perbaruiLencanaOffline();
        return;
    }
    const alamat = new Set();
    DATA.entri.forEach(e => Object.values(e.foto || {}).forEach(f => {
        if (f)
            alamat.add(new URL(f, location.href).href);
    }));
    statusOffline.total = alamat.size;
    statusOffline.tersimpan = 0;
    const lemari = await caches.open(LEMARI_DATA);
    for (const url of alamat) {
        if (!(await lemari.match(url))) {
            try {
                const res = await fetch(url);
                if (!res.ok)
                    continue;
                await lemari.put(url, res);
            }
            catch {
                continue; // sedang tidak ada internet → coba lagi lain kali
            }
        }
        statusOffline.tersimpan++;
        perbaruiLencanaOffline();
    }
    // Buang foto lama yang sudah tidak dipakai (mis. foto yang diganti)
    for (const req of await lemari.keys()) {
        if (req.url.includes('/foto/') && !alamat.has(req.url))
            await lemari.delete(req);
    }
    statusOffline.siap = statusOffline.tersimpan === statusOffline.total && !!navigator.serviceWorker.controller;
    perbaruiLencanaOffline();
}
let permintaanPasang = null;
const sudahTerpasang = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
addEventListener('beforeinstallprompt', ev => {
    ev.preventDefault(); // simpan dulu; dimunculkan saat tombol diketuk
    permintaanPasang = ev;
    perbaruiLencanaOffline();
});
addEventListener('appinstalled', () => { permintaanPasang = null; perbaruiLencanaOffline(); });
function perbaruiLencanaOffline() {
    const l = $('#lencana-offline');
    const s = statusOffline;
    // Tulisan di kepala aplikasi: [ikon, versi pendek (HP sempit), versi panjang]; teks = penjelasan lengkap
    let label, teks, keadaan;
    if (!s.didukung) {
        label = ['!', 'Gagal', 'Tidak bisa offline'];
        keadaan = 'gagal';
        teks = 'Browser ini tidak bisa menyimpan aplikasi untuk offline.';
    }
    else if (!navigator.onLine) {
        label = ['✈', 'Luring', 'Tanpa internet'];
        keadaan = 'luring';
        teks = 'Sedang tanpa internet — memakai simpanan di HP.';
    }
    else if (!sudahTerpasang()) {
        label = ['↓', 'Instal', 'Instal Aplikasi'];
        keadaan = 'pasang';
        teks = s.siap ? `Semua ${s.total} foto sudah tersimpan di HP ini.` : `Menyimpan foto untuk offline: ${s.tersimpan}/${s.total}.`;
    }
    else if (s.siap) {
        label = ['✓', 'Siap', 'Siap tanpa internet'];
        keadaan = 'siap';
        teks = `Siap tanpa internet: ${s.total} foto tersimpan di HP.`;
    }
    else {
        label = ['…', `${s.tersimpan}/${s.total}`, `Menyimpan ${s.tersimpan}/${s.total}`];
        keadaan = 'proses';
        teks = `Menyimpan untuk offline: ${s.tersimpan}/${s.total} foto.`;
    }
    l.replaceChildren(...label.map((t, n) => {
        const b = document.createElement('span');
        b.className = ['lo-ikon', 'lo-pendek', 'lo-panjang'][n];
        b.textContent = t;
        return b;
    }));
    l.title = teks;
    l.dataset.keadaan = keadaan;
    const info = $mungkin('#info-offline');
    if (info)
        info.textContent = teks;
    const st = $mungkin('#pasang-status');
    if (st)
        isiStatusPasang(st);
}
function isiStatusPasang(el) {
    const s = statusOffline;
    el.dataset.siap = String(s.siap);
    el.textContent = !s.didukung ? 'Browser ini tidak bisa menyimpan aplikasi untuk offline. Coba pakai Chrome.'
        : s.siap ? `✓ Semua ${s.total} foto sudah tersimpan di HP ini. Web bisa dibuka tanpa internet.`
            : `Sedang menyimpan foto: ${s.tersimpan} dari ${s.total}. Biarkan internet menyala sampai selesai.`;
}
async function ketukPasang() {
    if (permintaanPasang && !sudahTerpasang()) { // HP mendukung → jendela "Instal aplikasi" langsung
        const p = permintaanPasang;
        permintaanPasang = null;
        await p.prompt();
        await p.userChoice.catch(() => null);
        perbaruiLencanaOffline();
        return;
    }
    const d = $('#panduan-pasang'); // selain itu → panduan langkah demi langkah
    isiStatusPasang($('#pasang-status'));
    $('#pasang-judul').textContent = sudahTerpasang() ? 'Aplikasi JEPARA Woodtech sudah terinstal' : 'Instal aplikasi JEPARA Woodtech';
    $('#pasang-langkah').hidden = sudahTerpasang();
    d.showModal();
}
$('#lencana-offline').addEventListener('click', () => void ketukPasang());
$('#pasang-tutup').addEventListener('click', () => $('#panduan-pasang').close());
addEventListener('online', () => { perbaruiLencanaOffline(); if (dataSiap)
    void simpanSemuaFoto(); });
addEventListener('offline', perbaruiLencanaOffline);
/* ------------------------------------------------------------------ mulai */
$('#tombol-kembali').addEventListener('click', kembali);
// Garis tipis di bawah kepala hanya saat halaman sudah digulir (supaya bersih di atas)
addEventListener('scroll', () => $('#kepala').classList.toggle('bergaris', window.scrollY > 4), { passive: true });
addEventListener('hashchange', () => { sudahPindahLayar = true; tampilkan(); });
/* ------------------------------------------------------------------ GERBANG PEMBUKA
   Gebyok layar penuh di index.html (#gerbang). Alamat #/ (atau tanpa alamat) = gerbang;
   setelah kunci diputar dan pintu terbuka → #/beranda. Tombol kembali di HP atau ikon pintu
   di kepala aplikasi membawa kembali ke gerbang. Tautan langsung (mis. #/motif/M01) melewati gerbang. */
const PUTAR_KUNCI_MS = 550; // lama animasi kunci diputar (gaya.css: g-putar-kunci)
const LAMA_BUKA_MS = 1600; // lama pintu terbuka + memudar (gaya.css)
const gerbang = $('#gerbang');
let sedangMembuka = false;
/** Samakan lebar tulisan "JEPARA" dengan "Woodtech" supaya judul seimbang. */
function samakanLebarJudul() {
    const j1 = $mungkin('#g-j1'), j2 = $mungkin('#g-j2');
    if (!j1 || !j2 || gerbang.hidden)
        return;
    j1.style.fontSize = '';
    const ukuran = parseFloat(getComputedStyle(j1).fontSize);
    const w1 = j1.getBoundingClientRect().width, w2 = j2.getBoundingClientRect().width;
    if (w1 && w2)
        j1.style.fontSize = `${ukuran * w2 / w1}px`;
}
function tampilkanGerbang() {
    sedangMembuka = false;
    gerbang.classList.remove('buka', 'putar');
    gerbang.hidden = false;
    $('#kepala').inert = true; // selama gerbang tampil, isi di belakangnya tidak bisa disentuh/difokus
    isi.inert = true;
    document.body.classList.add('terkunci');
    samakanLebarJudul();
}
function sembunyikanGerbang() {
    gerbang.hidden = true;
    gerbang.classList.remove('buka', 'putar');
    $('#kepala').inert = false;
    isi.inert = false;
    document.body.classList.remove('terkunci');
}
function bukaGerbang() {
    if (sedangMembuka)
        return;
    sedangMembuka = true;
    const pelan = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const jedaKunci = pelan ? 0 : PUTAR_KUNCI_MS;
    gerbang.classList.add('putar'); // 1) kunci diputar
    setTimeout(() => gerbang.classList.add('buka'), jedaKunci); // 2) pintu terbuka
    setTimeout(() => {
        history.pushState(null, '', '#/beranda'); // pushState: tombol kembali HP → gerbang lagi
        sembunyikanGerbang();
        $('#tombol-kembali').hidden = true;
        isi.focus({ preventScroll: true });
    }, jedaKunci + (pelan ? 350 : LAMA_BUKA_MS));
}
$('#g-buka').addEventListener('click', bukaGerbang);
$('#g-pintu').addEventListener('click', bukaGerbang);
addEventListener('resize', samakanLebarJudul);
void document.fonts?.ready.then(samakanLebarJudul);
if (bagianAlamat().length)
    sembunyikanGerbang();
else
    tampilkanGerbang();
async function mulai() {
    if (statusOffline.didukung) {
        try {
            await navigator.serviceWorker.register('sw.js');
        }
        catch (err) {
            console.warn('SW gagal', err);
        }
    }
    try {
        DATA = await muatData();
        dataSiap = true;
    }
    catch (err) {
        isi.innerHTML = `<p class="kotak-info">Data motif belum bisa dimuat. Sambungkan ke internet
      lalu buka lagi aplikasi ini sekali, supaya tersimpan di HP.</p>`;
        console.error(err);
        return;
    }
    tampilkan();
    perbaruiLencanaOffline();
    // Tunggu service worker aktif dulu, baru simpan semua foto
    if (statusOffline.didukung) {
        void navigator.serviceWorker.ready.then(simpanSemuaFoto);
        navigator.serviceWorker.addEventListener('controllerchange', () => void simpanSemuaFoto());
    }
}
void mulai();
