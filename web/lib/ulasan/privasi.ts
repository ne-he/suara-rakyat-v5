// Sama dengan mask_personal di ml/suara_ml/textnorm.py: email dulu, lalu deret angka 6 digit atau lebih
// (NIK, nomor HP, nomor kartu) diganti sebelum teks ulasan dikirim ke browser.

const EMAIL_RE = /[\w.+-]+@[\w-]+\.[\w.]+/g;
const DIGITS_RE = /\d{6,}/g;

export function maskPersonal(text: string): string {
  return text.replace(EMAIL_RE, "[email]").replace(DIGITS_RE, "[angka]");
}
