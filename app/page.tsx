"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  UserCog,
  Users,
  Wallet,
} from "lucide-react";
import { useAppData } from "@/lib/store";
import { GUNLER } from "@/lib/types";
import { bugun, DURUM_ETIKETI, DURUM_RENGI } from "@/lib/aidat";
import {
  DERS_GRUPLARI,
  DONEM_DERS_SAYISI,
  donemAidatlari,
  GRUP_NOLARI,
  grupDersTarihleri,
  tarihEtiketi,
  VARSAYILAN_DONEM_UCRETI,
} from "@/lib/donem";
import { inputCls, primaryBtn, secondaryBtn } from "@/components/form";
import StatCard from "@/components/StatCard";
import Badge from "@/components/Badge";

export default function Panel() {
  const { ogrenciler, ogretmenler, siniflar, aidatOdemeleri, donemler, donemEkle, donemGuncelle } =
    useAppData();

  const bugunStr = bugun();
  const bugunGun = GUNLER[(new Date().getDay() + 6) % 7];
  const aktifDonem = donemler.at(-1) ?? null;
  const [yeniBaslangic, setYeniBaslangic] = useState(bugunStr);
  // Düzenlenmekte olan 24 ders ücreti; null ise kayıtlı ücret gösterilir.
  const [ucretTaslak, setUcretTaslak] = useState<string | null>(null);
  const ucretDegeri = ucretTaslak ?? String(aktifDonem?.ucret ?? VARSAYILAN_DONEM_UCRETI);

  const aktifOgrenciler = ogrenciler.filter((o) => o.durum === "aktif");

  const bekleyenOdemeler = useMemo(
    () =>
      aktifDonem
        ? donemAidatlari(ogrenciler, aidatOdemeleri, aktifDonem, donemler).filter(
            (s) => s.kalan > 0
          )
        : [],
    [ogrenciler, aidatOdemeleri, aktifDonem, donemler]
  );

  const grupPlanlari = useMemo(
    () =>
      aktifDonem
        ? GRUP_NOLARI.map((grup) => {
            const tarihler = grupDersTarihleri(grup, aktifDonem.baslangic);
            return {
              grup,
              ilk: tarihler[0],
              son: tarihler[tarihler.length - 1],
              islenen: tarihler.filter((t) => t <= bugunStr).length,
            };
          })
        : [],
    [aktifDonem, bugunStr]
  );

  function yeniDonemBaslat() {
    if (!yeniBaslangic) return;
    if (aktifDonem && yeniBaslangic <= aktifDonem.baslangic) {
      alert("Yeni dönem, aktif dönemden sonra başlamalı. Tarihi düzeltmek için 'Tarihi düzelt'i kullanın.");
      return;
    }
    const ucret = Number(ucretDegeri);
    if (!(ucret > 0)) {
      alert("24 ders ücretini girin.");
      return;
    }
    if (
      confirm(
        `${tarihEtiketi(yeniBaslangic)} tarihinde ${ucret.toLocaleString("tr-TR")} ₺ ücretle yeni kayıt dönemi başlatılsın mı?`
      )
    ) {
      donemEkle({ baslangic: yeniBaslangic, ucret });
      setUcretTaslak(null);
    }
  }

  function ucretKaydet() {
    const ucret = Number(ucretDegeri);
    if (!aktifDonem || !(ucret > 0)) return;
    donemGuncelle(aktifDonem.id, { ucret });
    setUcretTaslak(null);
  }

  function tarihiDuzelt() {
    if (!aktifDonem || !yeniBaslangic) return;
    const onceki = donemler.at(-2);
    if (onceki && yeniBaslangic <= onceki.baslangic) {
      alert("Tarih bir önceki dönemin başlangıcından sonra olmalı.");
      return;
    }
    if (confirm(`Aktif dönemin başlangıcı ${tarihEtiketi(yeniBaslangic)} olarak değiştirilsin mi?`)) {
      donemGuncelle(aktifDonem.id, { baslangic: yeniBaslangic });
    }
  }

  const bekleyenTutar = bekleyenOdemeler.reduce((t, s) => t + s.kalan, 0);

  const bugunkuDersler = useMemo(() => {
    const liste: { sinifAdi: string; baslangic: string; bitis: string; ogretmen: string }[] = [];
    for (const sinif of siniflar) {
      for (const saat of sinif.saatler) {
        if (saat.gun === bugunGun) {
          const ogretmen = ogretmenler.find((o) => o.id === sinif.ogretmenId);
          liste.push({
            sinifAdi: sinif.ad,
            baslangic: saat.baslangic,
            bitis: saat.bitis,
            ogretmen: ogretmen?.adSoyad ?? "Atanmadı",
          });
        }
      }
    }
    return liste.sort((a, b) => a.baslangic.localeCompare(b.baslangic));
  }, [siniflar, ogretmenler, bugunGun]);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Panel</h1>
        <p className="text-sm text-slate-500">
          Bugün {bugunGun}, hoş geldin 👋
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard
          label="Aktif Öğrenci"
          value={aktifOgrenciler.length}
          icon={Users}
          tone="indigo"
        />
        <StatCard
          label="Öğretmen"
          value={ogretmenler.length}
          icon={UserCog}
          tone="emerald"
        />
        <StatCard
          label="Sınıf"
          value={siniflar.length}
          icon={CalendarClock}
          tone="amber"
        />
        <StatCard
          label="Bekleyen Aidat"
          value={`${bekleyenTutar.toLocaleString("tr-TR")} ₺`}
          icon={Wallet}
          tone="rose"
        />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Kayıt Dönemi</h2>
            <p className="text-xs text-slate-500">
              {aktifDonem
                ? `${tarihEtiketi(aktifDonem.baslangic)} başlangıçlı, her grup için ${DONEM_DERS_SAYISI} ders`
                : "Henüz dönem başlatılmadı. Aidatlar dönem başlangıcına göre hesaplanır."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              className={`${inputCls} w-auto`}
              value={yeniBaslangic}
              onChange={(e) => setYeniBaslangic(e.target.value)}
              aria-label="Dönem başlangıç tarihi"
            />
            {aktifDonem && (
              <button onClick={tarihiDuzelt} className={secondaryBtn}>
                Tarihi düzelt
              </button>
            )}
            <button onClick={yeniDonemBaslat} className={primaryBtn}>
              Yeni dönem başlat
            </button>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-end gap-2 border-t border-slate-100 pt-4">
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-slate-600">
              {DONEM_DERS_SAYISI} Ders Ücreti (₺)
            </span>
            <input
              type="number"
              min={0}
              className={`${inputCls} w-40`}
              value={ucretDegeri}
              onChange={(e) => setUcretTaslak(e.target.value)}
            />
          </label>
          {aktifDonem && ucretTaslak !== null && Number(ucretTaslak) !== aktifDonem.ucret && (
            <>
              <button onClick={ucretKaydet} disabled={!(Number(ucretTaslak) > 0)} className={primaryBtn}>
                Ücreti kaydet
              </button>
              <button onClick={() => setUcretTaslak(null)} className={secondaryBtn}>
                Vazgeç
              </button>
            </>
          )}
          <p className="w-full text-xs text-slate-500">
            Haftada 2 gün gelen tam ücreti, haftada 1 gelen yarısını öder. Dönem ortasında başlayan
            öğrenci kaçırdığı dersler kadar eksik öder.
          </p>
        </div>
        {grupPlanlari.length > 0 && (
          <div className="mt-4 grid gap-2 sm:grid-cols-3">
            {grupPlanlari.map((p) => (
              <div key={p.grup} className="rounded-lg bg-slate-50 px-3 py-2.5 text-sm">
                <p className="font-medium text-slate-800">
                  {p.grup}. {DERS_GRUPLARI[p.grup].ad}
                </p>
                <p className="text-xs text-slate-500">
                  {tarihEtiketi(p.ilk)} → {tarihEtiketi(p.son)}
                </p>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-indigo-500"
                    style={{ width: `${(p.islenen / DONEM_DERS_SAYISI) * 100}%` }}
                  />
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {p.islenen}/{DONEM_DERS_SAYISI} ders işlendi
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="mb-3 text-sm font-semibold text-slate-900">
            Bugünün Dersleri ({bugunGun})
          </h2>
          {bugunkuDersler.length === 0 ? (
            <p className="text-sm text-slate-400">Bugün ders bulunmuyor.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {bugunkuDersler.map((d, i) => (
                <li
                  key={i}
                  className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm"
                >
                  <div>
                    <p className="font-medium text-slate-800">{d.sinifAdi}</p>
                    <p className="text-xs text-slate-500">{d.ogretmen}</p>
                  </div>
                  <span className="text-xs font-medium text-slate-600">
                    {d.baslangic} - {d.bitis}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Bekleyen Aidatlar
            </h2>
            <Link
              href="/aidatlar"
              className="text-xs font-medium text-indigo-600 hover:underline"
            >
              Tümünü gör
            </Link>
          </div>
          {bekleyenOdemeler.length === 0 ? (
            <p className="text-sm text-slate-400">
              Bu dönem için bekleyen aidat yok.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {bekleyenOdemeler.slice(0, 6).map((satir) => {
                const ogrenci = ogrenciler.find((o) => o.id === satir.ogrenciId);
                return (
                  <li
                    key={satir.ogrenciId}
                    className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm"
                  >
                    <span className="font-medium text-slate-800">
                      {ogrenci?.adSoyad ?? "Bilinmiyor"}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-500">
                        {satir.kalan.toLocaleString("tr-TR")} ₺
                      </span>
                      <Badge renk={DURUM_RENGI[satir.durum]}>
                        {satir.durum === "gecikmiş" ? (
                          <span className="flex items-center gap-1">
                            <AlertTriangle className="h-3 w-3" /> Gecikmiş
                          </span>
                        ) : (
                          DURUM_ETIKETI[satir.durum]
                        )}
                      </Badge>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
