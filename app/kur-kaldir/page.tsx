"use client";

import { useMemo, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Pencil, Plus, Trash2, Undo2, Users } from "lucide-react";
import { useAppData } from "@/lib/store";
import { AY_ADLARI, bugun } from "@/lib/aidat";
import type { Gorevli } from "@/lib/types";
import Badge from "@/components/Badge";
import Modal from "@/components/Modal";
import { Field, inputCls, primaryBtn, secondaryBtn } from "@/components/form";

const tl = (n: number) => `${n.toLocaleString("tr-TR")} ₺`;

// Salon pazartesi kapalı; kur-kaldır salıdan pazara 6 gün.
const IS_GUNLERI = ["Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];

function tarihStr(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function gunEkle(d: Date, gun: number) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + gun);
}

// Verilen tarihin haftasının pazartesisi.
function haftaBasi(d: Date) {
  return gunEkle(d, -((d.getDay() + 6) % 7));
}

function haftaEtiketi(ilk: Date, son: Date) {
  const sonEtiket = `${son.getDate()} ${AY_ADLARI[son.getMonth()]} ${son.getFullYear()}`;
  return ilk.getMonth() === son.getMonth()
    ? `${ilk.getDate()} – ${sonEtiket}`
    : `${ilk.getDate()} ${AY_ADLARI[ilk.getMonth()]} – ${sonEtiket}`;
}

const BOS_FORM = { adSoyad: "", telefon: "", yovmiye: 0, durum: "aktif" as Gorevli["durum"] };

export default function KurKaldirSayfasi() {
  const {
    gorevliler,
    gorevliGunleri,
    gorevliEkle,
    gorevliGuncelle,
    gorevliSil,
    gorevliGunuEkle,
    gorevliGunuGuncelle,
    gorevliGunuSil,
    gorevliGunleriOde,
  } = useAppData();

  const [pazartesi, setPazartesi] = useState(() => haftaBasi(new Date()));
  const gunler = useMemo(
    () =>
      IS_GUNLERI.map((ad, i) => {
        const d = gunEkle(pazartesi, i + 1);
        return { ad, tarih: tarihStr(d), gunNo: d.getDate() };
      }),
    [pazartesi]
  );
  const ilkGun = gunler[0].tarih;
  const sonGun = gunler[gunler.length - 1].tarih;
  const buHafta = tarihStr(haftaBasi(new Date())) === tarihStr(pazartesi);

  const haftaGunleri = useMemo(
    () => gorevliGunleri.filter((g) => g.tarih >= ilkGun && g.tarih <= sonGun),
    [gorevliGunleri, ilkGun, sonGun]
  );

  // Aktif görevliler ve bu hafta gelmiş pasif görevliler listelenir.
  const satirlar = useMemo(
    () =>
      gorevliler
        .map((gorevli) => {
          const kayitlar = haftaGunleri.filter((g) => g.gorevliId === gorevli.id);
          const odenmemis = kayitlar.filter((g) => !g.odemeTarihi);
          const oncekiBorc = gorevliGunleri
            .filter((g) => g.gorevliId === gorevli.id && !g.odemeTarihi && g.tarih < ilkGun)
            .reduce((t, g) => t + g.yovmiye, 0);
          return {
            gorevli,
            kayitlar,
            odenmemis,
            toplam: kayitlar.reduce((t, g) => t + g.yovmiye, 0),
            kalan: odenmemis.reduce((t, g) => t + g.yovmiye, 0),
            oncekiBorc,
          };
        })
        .filter((s) => s.gorevli.durum === "aktif" || s.kayitlar.length > 0),
    [gorevliler, gorevliGunleri, haftaGunleri, ilkGun]
  );

  const haftaToplam = haftaGunleri.reduce((t, g) => t + g.yovmiye, 0);
  const haftaKalan = haftaGunleri.filter((g) => !g.odemeTarihi).reduce((t, g) => t + g.yovmiye, 0);
  const tumKalan = gorevliGunleri.filter((g) => !g.odemeTarihi).reduce((t, g) => t + g.yovmiye, 0);

  function gunDegistir(gorevli: Gorevli, tarih: string) {
    const kayit = haftaGunleri.find((g) => g.gorevliId === gorevli.id && g.tarih === tarih);
    if (!kayit) {
      gorevliGunuEkle(gorevli.id, tarih, gorevli.yovmiye);
    } else if (!kayit.odemeTarihi) {
      gorevliGunuSil(kayit.id);
    }
  }

  // Yövmiye değişince görevlinin varsayılanı ve bu haftanın ödenmemiş günleri güncellenir.
  function yovmiyeDegistir(gorevli: Gorevli, yovmiye: number) {
    if (yovmiye < 0 || yovmiye === gorevli.yovmiye) return;
    gorevliGuncelle(gorevli.id, { yovmiye });
    for (const g of haftaGunleri) {
      if (g.gorevliId === gorevli.id && !g.odemeTarihi && g.yovmiye !== yovmiye) {
        gorevliGunuGuncelle(g.id, { yovmiye });
      }
    }
  }

  function verdim(gorevli: Gorevli, ids: string[], tutar: number) {
    if (ids.length === 0) return;
    if (confirm(`${gorevli.adSoyad} için ${tl(tutar)} ödendi olarak işaretlensin mi?`)) {
      gorevliGunleriOde(ids, bugun());
    }
  }

  function odemeyiGeriAl(gorevli: Gorevli, ids: string[]) {
    if (confirm(`${gorevli.adSoyad} için bu haftanın ödemesi geri alınsın mı?`)) {
      gorevliGunleriOde(ids, null);
    }
  }

  // ---- Görevli yönetimi ----
  const [yonetimAcik, setYonetimAcik] = useState(false);
  const [duzenlenenId, setDuzenlenenId] = useState<string | null>(null);
  const [form, setForm] = useState(BOS_FORM);

  function duzenle(g: Gorevli) {
    setDuzenlenenId(g.id);
    setForm({ adSoyad: g.adSoyad, telefon: g.telefon, yovmiye: g.yovmiye, durum: g.durum });
  }

  function formuSifirla() {
    setDuzenlenenId(null);
    setForm(BOS_FORM);
  }

  function gorevliKaydet() {
    const veri = { ...form, adSoyad: form.adSoyad.trim(), telefon: form.telefon.trim() };
    if (!veri.adSoyad || veri.yovmiye < 0) return;
    if (duzenlenenId) gorevliGuncelle(duzenlenenId, veri);
    else gorevliEkle(veri);
    formuSifirla();
  }

  function sil(g: Gorevli) {
    if (confirm(`${g.adSoyad} ve tüm çetele kayıtları silinsin mi?`)) {
      gorevliSil(g.id);
      if (duzenlenenId === g.id) formuSifirla();
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Kur-Kaldır</h1>
          <p className="text-sm text-slate-500">Görevlilerin haftalık çetelesi ve yövmiyeleri</p>
        </div>
        <button onClick={() => setYonetimAcik(true)} className={secondaryBtn}>
          <Users className="h-4 w-4" /> Görevliler
        </button>
      </div>

      <div className="flex items-center justify-center gap-4">
        <button
          onClick={() => setPazartesi(gunEkle(pazartesi, -7))}
          className="rounded-lg border border-slate-300 p-2 text-slate-600 hover:bg-slate-50"
          aria-label="Önceki hafta"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <div className="min-w-[200px] text-center">
          <p className="text-sm font-semibold text-slate-900">
            {haftaEtiketi(gunEkle(pazartesi, 1), gunEkle(pazartesi, 6))}
          </p>
          {!buHafta && (
            <button
              onClick={() => setPazartesi(haftaBasi(new Date()))}
              className="text-xs font-medium text-indigo-600 hover:underline"
            >
              Bu haftaya dön
            </button>
          )}
        </div>
        <button
          onClick={() => setPazartesi(gunEkle(pazartesi, 7))}
          className="rounded-lg border border-slate-300 p-2 text-slate-600 hover:bg-slate-50"
          aria-label="Sonraki hafta"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-slate-200 bg-white p-3 text-center shadow-sm">
          <p className="text-xs text-slate-500">Haftalık Toplam</p>
          <p className="text-base font-semibold text-slate-900">{tl(haftaToplam)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3 text-center shadow-sm">
          <p className="text-xs text-slate-500">Bu Hafta Kalan</p>
          <p className="text-base font-semibold text-rose-600">{tl(haftaKalan)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3 text-center shadow-sm">
          <p className="text-xs text-slate-500">Toplam Borç</p>
          <p className="text-base font-semibold text-amber-600">{tl(tumKalan)}</p>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        {satirlar.length === 0 ? (
          <div className="flex flex-col items-center gap-3 p-8 text-center">
            <p className="text-sm text-slate-400">Kayıtlı görevli yok.</p>
            <button onClick={() => setYonetimAcik(true)} className={primaryBtn}>
              <Plus className="h-4 w-4" /> Görevli Ekle
            </button>
          </div>
        ) : (
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="px-4 py-3 text-left">Görevli</th>
                <th className="px-2 py-3 text-left">Yövmiye</th>
                {gunler.map((g) => (
                  <th key={g.tarih} className="px-1 py-3 text-center">
                    <div>{g.ad.slice(0, 3)}</div>
                    <div className="font-normal text-slate-400">{g.gunNo}</div>
                  </th>
                ))}
                <th className="px-3 py-3 text-right">Tutar</th>
                <th className="px-4 py-3 text-right">Ödeme</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {satirlar.map(({ gorevli, kayitlar, odenmemis, toplam, kalan, oncekiBorc }) => (
                <tr key={gorevli.id}>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">{gorevli.adSoyad}</p>
                    {oncekiBorc > 0 && (
                      <p className="text-xs text-amber-600">Önceki haftalar: {tl(oncekiBorc)}</p>
                    )}
                  </td>
                  <td className="px-2 py-3">
                    <input
                      // Yövmiye dışarıdan değişirse input yeniden oluşsun
                      key={gorevli.yovmiye}
                      type="number"
                      min={0}
                      defaultValue={gorevli.yovmiye}
                      onBlur={(e) => yovmiyeDegistir(gorevli, Number(e.target.value))}
                      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                      className={`${inputCls} w-24 px-2 py-1.5`}
                      aria-label={`${gorevli.adSoyad} yövmiye`}
                    />
                  </td>
                  {gunler.map((g) => {
                    const kayit = kayitlar.find((k) => k.tarih === g.tarih);
                    const odendi = !!kayit?.odemeTarihi;
                    return (
                      <td key={g.tarih} className="px-1 py-3 text-center">
                        <button
                          onClick={() => gunDegistir(gorevli, g.tarih)}
                          disabled={odendi}
                          title={
                            odendi
                              ? `Ödendi (${kayit?.odemeTarihi})`
                              : kayit
                                ? `${tl(kayit.yovmiye)} — kaldırmak için tıkla`
                                : "Geldi olarak işaretle"
                          }
                          className={`mx-auto flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${
                            odendi
                              ? "cursor-default border-emerald-500 bg-emerald-500 text-white"
                              : kayit
                                ? "border-indigo-600 bg-indigo-600 text-white hover:bg-indigo-700"
                                : "border-slate-300 bg-white text-transparent hover:border-indigo-400 hover:text-indigo-300"
                          }`}
                        >
                          <Check className="h-4 w-4" />
                        </button>
                      </td>
                    );
                  })}
                  <td className="px-3 py-3 text-right">
                    <p className="font-semibold text-slate-900">{tl(kalan)}</p>
                    <p className="text-xs text-slate-500">
                      {kayitlar.length} gün
                      {toplam !== kalan && ` · ${tl(toplam - kalan)} ödendi`}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {odenmemis.length > 0 ? (
                      <button
                        onClick={() =>
                          verdim(
                            gorevli,
                            odenmemis.map((k) => k.id),
                            kalan
                          )
                        }
                        className={`${primaryBtn} px-3 py-1.5 text-xs`}
                      >
                        Verdim
                      </button>
                    ) : kayitlar.length > 0 ? (
                      <div className="flex items-center justify-end gap-1">
                        <Badge renk="yesil">Ödendi</Badge>
                        <button
                          onClick={() =>
                            odemeyiGeriAl(
                              gorevli,
                              kayitlar.map((k) => k.id)
                            )
                          }
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                          title="Ödemeyi geri al"
                        >
                          <Undo2 className="h-4 w-4" />
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-slate-200 bg-slate-50 text-xs text-slate-600">
                <td className="px-4 py-3 font-medium" colSpan={2}>
                  Günlük
                </td>
                {gunler.map((g) => {
                  const gunKayitlari = haftaGunleri.filter((k) => k.tarih === g.tarih);
                  return (
                    <td key={g.tarih} className="px-1 py-3 text-center">
                      <div className="font-semibold text-slate-800">{gunKayitlari.length} kişi</div>
                      <div>{tl(gunKayitlari.reduce((t, k) => t + k.yovmiye, 0))}</div>
                    </td>
                  );
                })}
                <td className="px-3 py-3 text-right font-semibold text-slate-800">{tl(haftaKalan)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        )}
      </div>

      {yonetimAcik && (
        <Modal
          title="Görevliler"
          onClose={() => {
            setYonetimAcik(false);
            formuSifirla();
          }}
        >
          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-3">
              <Field label="Ad Soyad">
                <input
                  className={inputCls}
                  value={form.adSoyad}
                  onChange={(e) => setForm({ ...form, adSoyad: e.target.value })}
                  autoFocus
                />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Telefon">
                  <input
                    className={inputCls}
                    value={form.telefon}
                    onChange={(e) => setForm({ ...form, telefon: e.target.value })}
                  />
                </Field>
                <Field label="Yövmiye (₺)">
                  <input
                    type="number"
                    min={0}
                    className={inputCls}
                    value={form.yovmiye}
                    onChange={(e) => setForm({ ...form, yovmiye: Number(e.target.value) })}
                  />
                </Field>
              </div>
              {duzenlenenId && (
                <Field label="Durum">
                  <select
                    className={inputCls}
                    value={form.durum}
                    onChange={(e) => setForm({ ...form, durum: e.target.value as Gorevli["durum"] })}
                  >
                    <option value="aktif">Aktif</option>
                    <option value="pasif">Pasif (çetelede görünmez)</option>
                  </select>
                </Field>
              )}
              <div className="flex justify-end gap-2">
                {duzenlenenId && (
                  <button onClick={formuSifirla} className={secondaryBtn}>
                    Vazgeç
                  </button>
                )}
                <button
                  onClick={gorevliKaydet}
                  disabled={!form.adSoyad.trim()}
                  className={primaryBtn}
                >
                  {duzenlenenId ? "Güncelle" : (
                    <>
                      <Plus className="h-4 w-4" /> Ekle
                    </>
                  )}
                </button>
              </div>
            </div>

            <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
              {gorevliler.length === 0 && (
                <li className="p-4 text-center text-sm text-slate-400">Henüz görevli yok.</li>
              )}
              {gorevliler.map((g) => (
                <li key={g.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      {g.adSoyad}
                      {g.durum === "pasif" && (
                        <span className="ml-2">
                          <Badge>Pasif</Badge>
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-slate-500">
                      {tl(g.yovmiye)} / gün{g.telefon && ` · ${g.telefon}`}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      onClick={() => duzenle(g)}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                      title="Düzenle"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => sil(g)}
                      className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50"
                      title="Sil"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </Modal>
      )}
    </div>
  );
}
