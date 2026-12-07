import type { AidatDurumu } from "./types";

export const AY_ADLARI = [
  "Ocak",
  "Şubat",
  "Mart",
  "Nisan",
  "Mayıs",
  "Haziran",
  "Temmuz",
  "Ağustos",
  "Eylül",
  "Ekim",
  "Kasım",
  "Aralık",
];

export function ayAnahtari(d: Date = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function ayEtiketi(ay: string) {
  const [yil, ayNo] = ay.split("-").map(Number);
  return `${AY_ADLARI[ayNo - 1]} ${yil}`;
}

export function bugun() {
  const d = new Date();
  return `${ayAnahtari(d)}-${String(d.getDate()).padStart(2, "0")}`;
}

function sonrakiAy(ay: string) {
  const [yil, ayNo] = ay.split("-").map(Number);
  return ayAnahtari(new Date(yil, ayNo, 1));
}

// İlk kaydedilen ödemenin ayından bu aya kadar olan aylar (en az bu ay).
export function aidatAylari(odemeler: { ay: string }[]): string[] {
  const buAy = ayAnahtari();
  let ay = odemeler.reduce((min, o) => (o.ay < min ? o.ay : min), buAy);
  const aylar: string[] = [];
  while (ay <= buAy) {
    aylar.push(ay);
    ay = sonrakiAy(ay);
  }
  return aylar;
}

export const DURUM_ETIKETI: Record<AidatDurumu, string> = {
  ödendi: "Ödendi",
  kısmi: "Kısmi",
  ödenmedi: "Ödenmedi",
  gecikmiş: "Gecikmiş",
};

export const DURUM_RENGI = {
  ödendi: "yesil",
  kısmi: "mavi",
  ödenmedi: "sari",
  gecikmiş: "kirmizi",
} as const satisfies Record<AidatDurumu, string>;
