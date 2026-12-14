import React from 'react';

export type PortalLanguage = 'ms' | 'en';

const LANGUAGE_KEY = 'bkp-portal-language';

export function readPortalLanguage(): PortalLanguage {
  try {
    const saved = localStorage.getItem(LANGUAGE_KEY) || localStorage.getItem('kitaLang');
    if (saved === 'en' || saved === 'ms') return saved;
  } catch { /* use the portal default */ }
  return 'ms';
}

export function savePortalLanguage(language: PortalLanguage) {
  try {
    localStorage.setItem(LANGUAGE_KEY, language);
    // Keep the standalone journal and portal preference in sync.
    localStorage.setItem('kitaLang', language);
  } catch { /* language still applies for this visit */ }
}

export const PortalLanguageToggle: React.FC<{
  language: PortalLanguage;
  onChange: (language: PortalLanguage) => void;
}> = ({ language, onChange }) => (
  <div className="inline-flex items-center rounded-full border border-white/15 bg-[#060B1E] p-1" role="group" aria-label="Bahasa / Language">
    {(['ms', 'en'] as const).map((value) => (
      <button key={value} type="button" onClick={() => onChange(value)} aria-pressed={language === value}
        className={`min-h-8 rounded-full px-3 text-xs font-semibold transition-colors ${language === value ? 'bg-[#5CF2C0] text-[#060B1E]' : 'text-white/65 hover:text-white'}`}>
        {value === 'ms' ? 'BM' : 'EN'}
      </button>
    ))}
  </div>
);

/** Translate the portal's fixed Malay interface labels while leaving student-authored content untouched. */
export const PORTAL_EN: Record<string, string> = {
  'Portal pelajar': 'Student portal', 'Portal pentadbir': 'Admin portal', 'Bicara Krypto · Admin': 'Bicara Krypto · Admin', 'Log masuk sebagai bicarakapital2026@gmail.com': 'Signed in as bicarakapital2026@gmail.com', 'Akses admin hanya untuk bicarakapital2026@gmail.com.': 'Admin access is limited to bicarakapital2026@gmail.com.', 'Jurnal pelajar': 'Student journals', 'Rekod dipaparkan selepas pelajar membuka jurnal mereka.': 'Records appear after students open their journals.', 'Data jurnal belum tersedia. Pastikan migrasi pentadbir jurnal telah digunakan.': 'Journal data is unavailable. Make sure the admin journal migration has been applied.', 'Belum ada rekod jurnal yang disegerakkan.': 'No journal records have synced yet.', 'Lihat rekod jurnal': 'View journal records', 'Dikemas kini:': 'Updated:', 'Cari pelajar atau jurnal...': 'Search students or journals...',
  'Pilih kelas anda': 'Choose your course', 'Buka ruang pembelajaran untuk kelas yang anda telah daftar.': 'Open the learning space for a course you are registered in.',
  'Akses aktif': 'Access active', 'Belum berdaftar': 'Not registered', 'Kelas ini hanya tersedia kepada pelajar berdaftar.': 'This course is only available to registered students.', 'Masuk kelas': 'Enter course', 'Akses dikunci': 'Access locked',
  'Kandungan': 'Content', 'Akaun Saya': 'My Account', 'Tukar kelas': 'Switch course', 'Log keluar': 'Sign out', 'Hai, ': 'Hello, ',
  'Akaun anda tiada akses portal. Hubungi kami di WhatsApp.': 'Your account does not have portal access. Contact us on WhatsApp.', 'Hubungi kami di WhatsApp': 'Contact us on WhatsApp',
  'PORTAL PELAJAR': 'STUDENT PORTAL', 'Log masuk untuk pelajar Bicara Krypto': 'Sign in to the Bicara Krypto student portal', 'Guna akaun Google yang sama dengan email semasa anda mendaftar kelas.': 'Use the same Google account email that you used to register for the course.',
  'Akses ditolak': 'Access denied', 'Email ini tidak berdaftar sebagai pelajar Bicara Krypto. Pastikan anda guna Gmail yang sama semasa mendaftar kelas.': 'This email is not registered as a Bicara Krypto student. Make sure you use the same Gmail address you used to register for the course.',
  'Log masuk dengan Google': 'Sign in with Google', 'Menghubungkan ke Google...': 'Connecting to Google…', 'Bukan pelajar lagi? Lihat kelas CAB & KITA': 'Not a student yet? Explore CAB & KITA courses', 'Pelajar': 'Student',
  'Akaun platform anda': 'Your exchange accounts', 'Daftar UID atau username anda supaya volum dagangan anda dikira dalam leaderboard. Akaun mesti didaftarkan melalui link rujukan Bicara Krypto.': 'Register your UID or username so your trading volume can be counted. Your account must be registered through a Bicara Krypto referral link.',
  'Lihat link rujukan': 'View referral link', 'Belum ada akaun platform didaftarkan lagi.': 'No exchange accounts have been registered yet.', 'Platform': 'Platform', 'UID': 'UID', 'Tambah': 'Add', 'Masukkan UID (nombor sahaja)': 'Enter UID (numbers only)',
  'Profil': 'Profile', 'NAMA': 'NAME', 'EMAIL': 'EMAIL', 'KELAS': 'COURSE', 'Nickname': 'Nickname', 'Nama ini yang dipaparkan di leaderboard.': 'This name is shown on the leaderboard.', 'Simpan': 'Save', 'Disimpan': 'Saved',
  'Perlukan bantuan?': 'Need help?', 'Jika ada sebarang isu akses portal atau pengesahan akaun, hubungi pasukan kami.': 'For portal access or account verification issues, contact our team.',
  'Jurnal Dagangan': 'Trading Journal', 'Jurnal anda': 'Your journals', 'Pilih jurnal untuk buka rekodnya.': 'Choose a journal to open its records.', 'Pilih jurnal mengikut bursa dan pasaran untuk melihat rekod dagangan anda.': 'Choose a journal by exchange and market to view its trading records.', 'Cipta jurnal': 'Create journal', 'Cipta': 'Create', 'Segar semula': 'Refresh',
  'KITA · Jurnal': 'KITA · JOURNAL', 'Sambungan API Bybit': 'Bybit API connection', 'Sambungan baca sahaja untuk data jurnal Bybit.': 'Read-only connection for Bybit journal data.', 'Disambungkan': 'Connected', 'Kunci API baca sahaja disahkan.': 'Read-only API key verified.',
  'Gunakan API Key Bybit dengan akses baca sahaja. Jangan aktifkan kebenaran dagangan atau pengeluaran.': 'Use a Bybit API key with read-only access only. Do not enable trading or withdrawal permissions.', 'API Key Bybit': 'Bybit API Key', 'API Secret Bybit': 'Bybit API Secret', 'Kunci dihantar ke server dan disimpan secara terenkripsi. Jangan kongsi dalam chat atau borang UID.': 'The key is sent to the server and stored encrypted. Never share it in chat or the UID form.', 'Sambungkan API Bybit': 'Connect Bybit API', 'Sahkan UID Bybit dahulu.': 'Verify your Bybit UID first.',
  'Sambungkan bursa anda': 'Connect your exchange', 'Pilih platform dan masukkan UID bursa anda.': 'Choose a platform and enter your exchange UID.', 'Hubungkan UID bursa anda untuk pengesahan dan data jurnal. Akaun perlu didaftarkan melalui pautan rujukan Bicara Krypto.': 'Connect your exchange UID for verification and journal data. Your account must be registered through a Bicara Krypto referral link.', 'Lihat pautan rujukan': 'View referral link', 'Sambungkan akaun': 'Connect account', 'Menyambungkan...': 'Connecting...', 'Sambungan API Bybit belum dapat diproses.': 'The Bybit API connection could not be processed.', 'API Bybit disambungkan dan UID sepadan.': 'Bybit API connected and UID matches.', 'Sambungan API Bybit diputuskan.': 'Bybit API disconnected.', 'Sambungan API Bybit belum dapat diputuskan.': 'The Bybit API connection could not be disconnected.',
  'UID Gate disahkan': 'Gate UID verified', 'UID Gate belum disahkan': 'Gate UID not verified', 'API Gate disambungkan': 'Gate API connected', 'API Gate belum disambungkan': 'Gate API not connected', 'Sediakan di Akaun Saya': 'Set up in My Account', 'Sediakan exchange di Akaun Saya': 'Set up exchanges in My Account',
  'Menyemak UID Gate…': 'Checking Gate UID…', 'Status UID Gate tidak dapat disemak': 'Could not check Gate UID status', 'Menyemak sambungan API Gate…': 'Checking Gate API connection…', 'Status API Gate tidak dapat disemak': 'Could not check Gate API status',
  'Sambungan baca sahaja untuk data jurnal Gate.': 'Read-only connection for Gate journal data.', 'Gunakan APIv4 Gate dengan kebenaran baca sahaja untuk Account. Jangan aktifkan kebenaran tulis untuk Spot, Futures atau Wallet, dan jangan aktifkan pengeluaran. Key tanpa ikatan IP tamat tempoh selepas 90 hari.': 'Use Gate APIv4 with read-only Account permission. Do not enable write permissions for Spot, Futures, or Wallet, or enable withdrawals. Keys without IP binding expire after 90 days.', 'Gunakan APIv4 dengan kebenaran baca sahaja untuk Account. Jangan aktifkan dagangan, kebenaran tulis Wallet atau pengeluaran. Key tanpa ikatan IP tamat tempoh selepas 90 hari.': 'Use APIv4 with read-only Account permission. Do not enable trading, Wallet write permission, or withdrawals. Keys without IP binding expire after 90 days.',
  'UID Bybit disahkan': 'Bybit UID verified', 'UID Bybit belum disahkan': 'Bybit UID not verified', 'Menyemak UID Bybit…': 'Checking Bybit UID…', 'Status UID Bybit tidak dapat disemak': 'Could not check Bybit UID status', 'API Bybit disambungkan': 'Bybit API connected', 'API Bybit belum disambungkan': 'Bybit API not connected', 'Menyemak sambungan API Bybit…': 'Checking Bybit API connection…', 'Status API Bybit tidak dapat disemak': 'Could not check Bybit API status',
  'Pilih jurnal': 'Select a journal', 'Tindakan jurnal': 'Journal actions', 'Bursa': 'Exchange', 'Akaun bursa': 'Exchange accounts', 'Sediakan bursa di Akaun Saya': 'Set up exchanges in My Account', 'Padam?': 'Delete?', 'Aktif': 'Active', '90 hari': '90 days', 'Keselamatan dan kebenaran': 'Security and permissions', 'Nama jurnal': 'Journal name', 'Jurnal baharu': 'New journal', 'Cipta Jurnal Dagangan': 'Create Trading Journal', 'Tetapkan nama dan jenis pasaran untuk jurnal ini.': 'Set a name and market type for this journal.', 'Contoh: Spot utama': 'Example: Main Spot',
  'Sahkan UID Gate dan sambungkan API baca sahaja di': 'Verify your Gate UID and connect a read-only API in', 'sebelum mencipta jurnal.': 'before creating a journal.', 'Baki Gate untuk': 'Gate balance for', 'belum tersedia. Pastikan kebenaran baca sahaja untuk pasaran ini aktif, kemudian tekan Segar semula dan tunggu penyegerakan Gate seterusnya. Baki permulaan diambil daripada rekod baki Gate terakhir.': 'is unavailable. Ensure read-only access is enabled for this market, then refresh and wait for the next Gate sync. The starting balance uses the latest Gate balance snapshot.', 'Baki permulaan Gate (': 'Gate starting balance (', ' USDT · rekod baki ': ' USDT · balance snapshot ',
  'Jurnal tidak dapat disimpan dalam storan pelayar ini.': 'The journal could not be saved in this browser storage.', 'Padam jurnal': 'Delete journal', 'Belum ada Jurnal Dagangan': 'No Trading Journal yet', 'Cipta jurnal untuk mula merekod aktiviti dagangan anda. Pilih Gate atau Bybit, kemudian pilih Spot atau Futures.': 'Create a journal to start recording your trades. Choose Gate or Bybit, then select Spot or Futures.',
  'Buka Akaun Saya': 'Open My Account', 'Memuatkan data Gate…': 'Loading Gate data…', 'Memuatkan data Bybit…': 'Loading Bybit data…', 'Data Bybit belum dapat dimuatkan.': 'Bybit data could not be loaded.', 'Data Gate disegarkan setiap 5 minit. Rekod jurnal disimpan dalam pelayar ini. Namakan jurnal anda untuk membezakan pasaran atau gaya dagangan.': 'Gate data refreshes every 5 minutes. Journal records are saved in this browser. Name journals to distinguish markets or trading styles.',
  'Penyimpanan kunci Bybit belum disediakan.': 'Bybit key storage is not configured yet.', 'Sambungkan API baca sahaja Bybit di Akaun Saya dahulu.': 'Connect a read-only Bybit API in My Account first.', 'Sambungkan API read-only Bybit di Akaun Saya dahulu.': 'Connect a read-only Bybit API in My Account first.', 'Baki Bybit tidak dapat dimuatkan. Semak kebenaran API baca sahaja.': 'Could not load the Bybit balance. Check read-only API permissions.', 'Data Bybit tidak dapat dimuatkan. Semak kebenaran API baca sahaja dan cuba lagi.': 'Could not load Bybit data. Check read-only API permissions and try again.', 'Akses KITA tidak ditemui untuk akaun ini.': 'KITA access was not found for this account.', 'Sila log masuk semula.': 'Please sign in again.',
  'Sahkan UID Bybit anda dahulu di Akaun Saya.': 'Verify your Bybit UID first in My Account.', 'Bybit tidak dapat dicapai sekarang. Cuba lagi sebentar lagi.': 'Bybit could not be reached. Please try again shortly.', 'Bybit menolak API Key. Semak key, secret dan akses API baca sahaja.': 'Bybit rejected the API key. Check the key, secret, and read-only API access.', 'UID dalam API Key ini tidak sepadan dengan UID Bybit yang disahkan untuk akaun portal ini.': 'The UID in this API key does not match the verified Bybit UID for this portal account.', 'Key ini tidak dilaporkan sebagai read-only. Buat API Key Bybit baharu dengan kebenaran baca sahaja.': 'This key is not reported as read-only. Create a new Bybit API key with read-only permissions.',
  'Jurnal tidak dapat disimpan dalam storan browser ini.': 'The journal could not be saved in this browser storage.', 'Padam journal': 'Delete journal', 'Belum ada Trading Journal': 'No Trading Journal yet',
  'Data Gate belum dapat dimuatkan. Sila cuba semula sebentar lagi.': 'Gate data could not be loaded. Please try again shortly.', 'Sambungan API Gate belum dapat diproses.': 'The Gate API connection could not be processed.',
  'Semua': 'All', 'SEMUA': 'ALL', 'disunting': 'edited', 'Tutup': 'Close', 'Baca lagi': 'Read more', 'Gambar tidak dapat dimuatkan.': 'Image could not be loaded.', 'Klik untuk lihat saiz penuh': 'Click to view full size', 'Saiz penuh': 'Full size',
  'Video pembelajaran dan artikel untuk kelas anda.': 'Learning videos and articles for your course.', 'Terbitkan kandungan': 'Publish content', 'Jenis kandungan': 'Content type', 'Artikel': 'Article', 'Video YouTube': 'YouTube video', 'Semua pelajar': 'All students', 'Tajuk': 'Title', 'Pautan YouTube': 'YouTube link', 'Penerangan': 'Description', 'Terbitkan': 'Publish', 'Menerbitkan…': 'Publishing…', 'Masukkan tajuk kandungan.': 'Enter a content title.', 'Masukkan pautan video YouTube yang sah.': 'Enter a valid YouTube video link.', 'Kandungan tidak dapat diterbitkan. Semak akses pentadbir dan cuba lagi.': 'Content could not be published. Check administrator access and try again.',
  'Semua jenis': 'All types', 'Video': 'Video', 'Cari kandungan...': 'Search content...', 'Tiada kandungan sepadan dengan carian atau penapis ini.': 'No content matches this search or filter.',
  'Tiada kandungan untuk dipaparkan.': 'There is no content to display.', 'Cuba lagi': 'Try again', 'Memuatkan kandungan…': 'Loading content…', 'Muatkan lagi': 'Load more', 'Tiada kandungan diterbitkan lagi.': 'No content has been published yet.',
  'Sambungan API Gate': 'Gate API connection', 'Sambungkan API Gate': 'Connect Gate API', 'Putuskan sambungan': 'Disconnect', 'Akaun platform': 'Exchange accounts',
  'Nama penuh': 'Full name', 'Kelas': 'Course', 'Spot': 'Spot', 'Futures': 'Futures', 'Batal': 'Cancel', 'Nama journal': 'Journal name', 'Pasaran': 'Market', 'Journal baharu': 'New journal', 'Cipta Trading Journal': 'Create Trading Journal', 'Tetapkan nama dan jenis pasaran untuk journal ini.': 'Set a name and market type for this journal.', 'Contoh: Spot utama': 'Example: Main Spot',
  'Nama': 'Name', 'Email': 'Email', 'Pilih nama panggilan untuk akaun pelajar anda.': 'Choose a nickname for your student account.', '3–20 aksara, huruf, nombor atau underscore (_).': '3–20 characters, letters, numbers, or underscores (_).', 'Contoh: trader_kita01': 'Example: trader_kita01',
  'Disahkan': 'Verified', 'Menunggu pengesahan': 'Pending verification', 'Padam akaun ini?': 'Delete this account?', 'Ya': 'Yes', 'Tidak': 'No', 'Gate API Key': 'Gate API Key', 'Gate API Secret': 'Gate API Secret',
  'Untuk ujian ini, gunakan APIv4 dengan permission Account read-only. Jangan aktifkan Spot/Futures read-write, Wallet read-write atau Withdrawal. Key tanpa IP binding tamat selepas 90 hari.': 'For this test, use APIv4 with Account read-only permission. Do not enable Spot/Futures read-write, Wallet read-write, or Withdrawal. A key without IP binding expires after 90 days.',
  'Key dihantar ke server untuk mengesahkan UID Gate anda dan disimpan dalam bentuk terenkripsi. Jangan tampal key ke chat atau borang UID.': 'The key is sent to the server to verify your Gate UID and is stored encrypted. Do not paste the key into chat or the UID form.', 'Sahkan UID Gate dahulu.': 'Verify your Gate UID first.', 'Menyimpan...': 'Saving…', 'Menambah...': 'Adding…', 'Mengesahkan...': 'Verifying…', 'Sambungan disahkan. Perlu sambung semula sekitar': 'Connection verified. Reconnect around',
  'Sambungkan UID exchange anda untuk pengesahan dan data journal. Akaun perlu didaftarkan melalui link rujukan Bicara Krypto.': 'Connect your exchange UID for verification and journal data. The account must be registered through a Bicara Krypto referral link.',
  'Pilih kelas': 'Choose course', 'Muat turun backup': 'Download backup', 'Pulihkan backup': 'Restore backup', 'Sasaran harian (%)': 'Daily target (%)', 'Sasaran mingguan (%)': 'Weekly target (%)', 'Risiko setiap trade (%)': 'Risk per trade (%)', 'Wajib tidak melebihi sasaran': 'Must not exceed the target',
};

export function translatePortalNode(source: string, language: PortalLanguage): string {
  const leading = source.match(/^\s*/)?.[0] ?? '';
  const trailing = source.match(/\s*$/)?.[0] ?? '';
  const core = source.trim();
  if (language === 'ms') {
    const malay = Object.entries(PORTAL_EN).find(([sourceMs, translatedEn]) => sourceMs !== translatedEn && translatedEn === core)?.[0];
    if (malay) return `${leading}${malay}${trailing}`;
    const prefixes: Array<[string, string]> = [['UID Bybit ·', 'Bybit UID ·'], ['UID Gate ·', 'Gate UID ·'], ['Tindakan untuk', 'Actions for'], ['Sambung semula sekitar', 'Reconnect around']];
    for (const [ms, en] of prefixes) if (core.startsWith(en)) return `${leading}${ms}${core.slice(en.length)}${trailing}`;
    return source;
  }
  if (PORTAL_EN[core]) return `${leading}${PORTAL_EN[core]}${trailing}`;
  // Translate stable prefixes in dynamic status/toast text without touching student content.
  const prefixes: Array<[string, string]> = [
    ['UID Bybit ·', 'Bybit UID ·'], ['UID Gate ·', 'Gate UID ·'], ['Tindakan untuk', 'Actions for'], ['Sambung semula sekitar', 'Reconnect around'],
    ['Akaun Gate disahkan', 'Gate account verified'], ['Sambungan disahkan. Perlu sambung semula sekitar', 'Connection verified. Reconnect around'],
    ['Gagal memuatkan', 'Failed to load'], ['Ralat rangkaian. Sila cuba lagi.', 'Network error. Please try again.'],
    ['Sambungan API Gate gagal:', 'Gate API connection failed:'], ['Gagal menyimpan nickname:', 'Could not save nickname:'],
    ['Gagal menambah akaun:', 'Could not add account:'], ['Gagal memadam akaun:', 'Could not delete account:'],
  ];
  for (const [ms, en] of prefixes) if (core.startsWith(ms)) return `${leading}${en}${core.slice(ms.length)}${trailing}`;
  return source;
}
