import { AY_ADLARI, bugun } from "./aidat";
import type { AidatDurumu, AidatOdemesi, DersGrubu, Donem, DonemAidati, Gun, Ogrenci } from "./types";
import { GUNLER } from "./types";

// Bir dönem aidatı bu kadar dersi kapsar.
export const DONEM_DERS_SAYISI = 24;

// İlk dönem başlatılırken önerilen 24 ders ücreti.
export const VARSAYILAN_DONEM_UCRETI = 60000;

export const DERS_GRUPLARI: Record<DersGrubu, { ad: string; gunler: [Gun, Gun] }> = {
  1: { ad: "Salı - Perşembe", gunler: ["Salı", "Perşembe"] },
  2: { ad: "Çarşamba - Cuma", gunler: ["Çarşamba", "Cuma"] },
  3: { ad: "Cumartesi - Pazar", gunler: ["Cumartesi", "Pazar"] },
};

export const GRUP_NOLARI: DersGrubu[] = [1, 2, 3];

function tarihParse(t: string) {
  const [y, a, g] = t.split("-").map(Number);
  return new Date(y, a - 1, g);
}

function tarihStr(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function gunAdi(t: string): Gun {
  return GUNLER[(tarihParse(t).getDay() + 6) % 7];
}

export function tarihEtiketi(t: string) {
  const d = tarihParse(t);
  return `${d.getDate()} ${AY_ADLARI[d.getMonth()]} ${d.getFullYear()}`;
}

// Grubun, başlangıç tarihinden (dahil) itibaren ilk 24 ders tarihi.
export function grupDersTarihleri(grup: DersGrubu, baslangic: string): string[] {
  const gunler = DERS_GRUPLARI[grup].gunler;
  const d = tarihParse(baslangic);
  const sonuc: string[] = [];
  while (sonuc.length < DONEM_DERS_SAYISI) {
    const t = tarihStr(d);
    if (gunler.includes(gunAdi(t))) sonuc.push(t);
    d.setDate(d.getDate() + 1);
  }
  return sonuc;
}

// Öğrencinin bu dönemde katılacağı ders tarihleri: grubun 24 dersinden, öğrencinin
// geldiği gün(ler)e düşen ve ilk ders tarihinden sonraki dersler. Grup yoksa null.
export function ogrenciDonemDersleri(ogrenci: Ogrenci, donem: Donem): string[] | null {
  if (!ogrenci.dersGrubu) return null;
  const tekGun =
    ogrenci.haftalikGun === 1 ? (ogrenci.tekGun ?? DERS_GRUPLARI[ogrenci.dersGrubu].gunler[0]) : null;
  return grupDersTarihleri(ogrenci.dersGrubu, donem.baslangic).filter(
    (t) => (!tekGun || gunAdi(t) === tekGun) && (!ogrenci.ilkDersTarihi || t >= ogrenci.ilkDersTarihi)
  );
}

// Aidat, dönemin 24 dersinden katılınan ders oranında alınır.
export function dersAidati(donemUcreti: number, dersSayisi: number) {
  return Math.round((donemUcreti * dersSayisi) / DONEM_DERS_SAYISI);
}

// İlk ders tarihinin düştüğü dönem: o tarihten önce başlayan en son dönem.
export function ogrenciBaslangicDonemi(ogrenci: Ogrenci, donemler: Donem[]): Donem | null {
  if (!ogrenci.ilkDersTarihi) return null;
  return donemler.findLast((d) => d.baslangic <= ogrenci.ilkDersTarihi) ?? donemler[0] ?? null;
}

// Öğrencinin bir dönem için ödemesi gereken tutar. Başladığı dönemde elle girilmiş
// aidat varsa o geçerlidir, diğer durumlarda katılacağı ders sayısından hesaplanır.
export function ogrenciDonemAidati(ogrenci: Ogrenci, donem: Donem, donemler: Donem[]) {
  const dersler = ogrenciDonemDersleri(ogrenci, donem);
  const dersSayisi = dersler ? dersler.length : DONEM_DERS_SAYISI;
  const elle =
    ogrenci.ozelAidat !== null && ogrenciBaslangicDonemi(ogrenci, donemler)?.id === donem.id;
  return {
    dersler,
    dersSayisi,
    elle,
    tutar: elle ? ogrenci.ozelAidat! : dersAidati(donem.ucret, dersSayisi),
  };
}

// Bir dönem için her öğrencinin aidat durumunu ödemelerden hesaplar. Listeye o dönem
// ödeme yapan öğrenciler ile dönemde en az bir dersi olan aktif öğrenciler girer.
export function donemAidatlari(
  ogrenciler: Ogrenci[],
  odemeler: AidatOdemesi[],
  donem: Donem,
  donemler: Donem[]
): DonemAidati[] {
  const bugunStr = bugun();
  const sonuc: DonemAidati[] = [];

  for (const ogrenci of ogrenciler) {
    const ogrenciOdemeleri = odemeler.filter(
      (o) => o.ogrenciId === ogrenci.id && o.donemId === donem.id
    );
    const { dersler, dersSayisi, elle, tutar: beklenen } = ogrenciDonemAidati(
      ogrenci,
      donem,
      donemler
    );
    const kayitliMi = ogrenci.durum === "aktif" && dersSayisi > 0;
    if (!kayitliMi && ogrenciOdemeleri.length === 0) continue;

    const odenen = ogrenciOdemeleri.reduce((t, o) => t + o.tutar, 0);
    const sonDers = dersler?.at(-1);
    let durum: AidatDurumu;
    if (odenen >= beklenen) durum = "ödendi";
    else if (odenen > 0) durum = "kısmi";
    else if (sonDers && sonDers < bugunStr) durum = "gecikmiş";
    else durum = "ödenmedi";

    sonuc.push({
      ogrenciId: ogrenci.id,
      donemId: donem.id,
      dersler,
      dersSayisi,
      islenenDers: dersler ? dersler.filter((t) => t <= bugunStr).length : 0,
      elle,
      beklenen,
      odenen,
      kalan: Math.max(0, beklenen - odenen),
      durum,
      odemeler: ogrenciOdemeleri,
    });
  }

  return sonuc;
}

// Grubun verilen tarihten (dahil) sonraki ilk ders günü; ilk ders tarihine öneri olarak.
export function sonrakiDersGunu(grup: DersGrubu, tekGun: Gun | null, tarih: string) {
  const gunler = tekGun ? [tekGun] : DERS_GRUPLARI[grup].gunler;
  const d = tarihParse(tarih);
  while (!gunler.includes(gunAdi(tarihStr(d)))) d.setDate(d.getDate() + 1);
  return tarihStr(d);
}
