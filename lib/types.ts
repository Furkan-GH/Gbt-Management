export type Gun =
  | "Pazartesi"
  | "Salı"
  | "Çarşamba"
  | "Perşembe"
  | "Cuma"
  | "Cumartesi"
  | "Pazar";

export const GUNLER: Gun[] = [
  "Pazartesi",
  "Salı",
  "Çarşamba",
  "Perşembe",
  "Cuma",
  "Cumartesi",
  "Pazar",
];

export type DersSaati = {
  id: string;
  gun: Gun;
  baslangic: string; // "17:00"
  bitis: string; // "18:00"
};

export type Ogretmen = {
  id: string;
  adSoyad: string;
  telefon: string;
  brans: string;
  durum: "aktif" | "pasif";
};

export type Sinif = {
  id: string;
  ad: string;
  brans: string;
  ogretmenId: string | null;
  kapasite: number;
  saatler: DersSaati[];
};

// 1: Salı-Perşembe, 2: Çarşamba-Cuma, 3: Cumartesi-Pazar (bkz. lib/donem.ts)
export type DersGrubu = 1 | 2 | 3;

// Supabase'deki fee_periods satırı: 24 derslik kayıt dönemi.
export type Donem = {
  id: string;
  baslangic: string; // yyyy-mm-dd
  ucret: number; // 24 dersin tam ücreti
};

export type Ogrenci = {
  id: string;
  adSoyad: string;
  telefon: string;
  veliTelefon: string;
  dogumTarihi: string; // yyyy-mm-dd
  sinifId: string | null;
  dersGrubu: DersGrubu | null;
  haftalikGun: 1 | 2;
  tekGun: Gun | null; // haftada 1 gelenin geldiği gün
  ilkDersTarihi: string; // yyyy-mm-dd, boş olabilir
  // Başladığı dönemin aidatı elle düzeltildiyse o tutar; null ise ders sayısından hesaplanır.
  ozelAidat: number | null;
  durum: "aktif" | "pasif";
  kayitTarihi: string; // yyyy-mm-dd
};

// Supabase'deki fee_payments satırı. Bir dönem için birden fazla (kısmi) ödeme olabilir.
export type AidatOdemesi = {
  id: string;
  ogrenciId: string;
  donemId: string; // fee_periods.id (period kolonunda saklanır)
  tutar: number;
  odemeTarihi: string; // yyyy-mm-dd
  not: string | null;
};

// Supabase'deki staff_payments satırı.
export type PersonelOdemesi = {
  id: string;
  ogretmenId: string;
  ay: string; // "2026-10"
  tutar: number;
  odemeTarihi: string; // yyyy-mm-dd
  not: string | null;
};

export type AidatDurumu = "ödendi" | "kısmi" | "ödenmedi" | "gecikmiş";

// Bir öğrencinin bir dönemdeki aidat özeti; ödemelerden hesaplanır, veritabanında tutulmaz.
export type DonemAidati = {
  ogrenciId: string;
  donemId: string;
  dersler: string[] | null; // katılacağı ders tarihleri; ders grubu yoksa null
  dersSayisi: number;
  islenenDers: number; // bugüne kadar geçen ders sayısı
  elle: boolean; // beklenen tutar elle girilmiş aidattan geliyor
  beklenen: number;
  odenen: number;
  kalan: number;
  durum: AidatDurumu;
  odemeler: AidatOdemesi[];
};

// Supabase'deki setup_workers satırı: salonu kurup kaldırmaya gelen görevli.
export type Gorevli = {
  id: string;
  adSoyad: string;
  telefon: string;
  yovmiye: number; // varsayılan günlük ücret
  durum: "aktif" | "pasif";
};

// Supabase'deki setup_shifts satırı: bir görevlinin bir günde gelmesi.
export type GorevliGunu = {
  id: string;
  gorevliId: string;
  tarih: string; // yyyy-mm-dd
  yovmiye: number; // o gün için ödenecek tutar
  odemeTarihi: string | null; // ödendiyse yyyy-mm-dd
};
