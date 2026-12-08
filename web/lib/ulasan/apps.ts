// Aplikasi layanan publik yang bisa dipilih langsung. ID paket dicek ke Google Play 17 Okt 2026.
// Dipakai di browser dan server, jadi file ini tidak boleh mengimpor modul Node.

export type PublicApp = { id: string; name: string; owner: string };

export const APPS: PublicApp[] = [
  { id: "app.bpjs.mobile", name: "Mobile JKN", owner: "BPJS Kesehatan" },
  { id: "com.bpjstku", name: "JMO", owner: "BPJS Ketenagakerjaan" },
  { id: "com.telkom.tracencare", name: "SATUSEHAT Mobile", owner: "Kemenkes" },
  { id: "com.dafturn.mypertamina", name: "MyPertamina", owner: "Pertamina" },
  { id: "com.kai.kaiticketing", name: "Access by KAI", owner: "KAI" },
  { id: "com.Info_BMKG", name: "Info BMKG", owner: "BMKG" },
];

export const APP_ID_RE = /^[A-Za-z][\w]*(\.[\w]+)+$/;

/** Terima application ID atau tautan Google Play utuh (ambil bagian setelah id=). */
export function parseAppId(raw: string): string {
  const m = raw.match(/[?&]id=([\w.]+)/);
  return (m ? m[1] : raw).trim();
}

export function isValidAppId(id: string): boolean {
  return id.length <= 150 && APP_ID_RE.test(id);
}
