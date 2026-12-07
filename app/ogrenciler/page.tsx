"use client";

import { useMemo, useState } from "react";
import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useAppData } from "@/lib/store";
import { bugun } from "@/lib/aidat";
import {
  DERS_GRUPLARI,
  DONEM_DERS_SAYISI,
  gunAdi,
  GRUP_NOLARI,
  ogrenciBaslangicDonemi,
  ogrenciDonemAidati,
  sonrakiDersGunu,
  tarihEtiketi,
} from "@/lib/donem";
import type { DersGrubu, Gun, Ogrenci } from "@/lib/types";
import Badge from "@/components/Badge";
import Modal from "@/components/Modal";
import { Field, inputCls, primaryBtn, secondaryBtn, selectCls } from "@/components/form";

type FormDegeri = Omit<Ogrenci, "id" | "kayitTarihi">;

const HOCASIZ = "hocasiz";

const BOS_FORM: FormDegeri = {
  adSoyad: "",
  telefon: "",
  veliTelefon: "",
  dogumTarihi: "",
  sinifId: null,
  dersGrubu: null,
  haftalikGun: 2,
  tekGun: null,
  ilkDersTarihi: "",
  ozelAidat: null,
  durum: "aktif",
};

export default function OgrencilerSayfasi() {
  const {
    ogrenciler,
    ogretmenler,
    siniflar,
    donemler,
    ogrenciEkle,
    ogrenciGuncelle,
    ogrenciSil,
    ogrenciSinifDegistir,
  } = useAppData();

  const [arama, setArama] = useState("");
  const [sinifFiltre, setSinifFiltre] = useState("hepsi");
  const [durumFiltre, setDurumFiltre] = useState("hepsi");
  const [modalAcik, setModalAcik] = useState(false);
  const [duzenlenenId, setDuzenlenenId] = useState<string | null>(null);
  const [form, setForm] = useState<FormDegeri>(BOS_FORM);
  // Formda seçili hoca; sınıf listesi buna göre süzülür. Hocasız sınıflar için HOCASIZ.
  const [hocaSecimi, setHocaSecimi] = useState("");

  // Aktif hocalar (ya da sınıfı olan pasifler) ve hocası atanmamış sınıflar için bir seçenek.
  const hocaSecenekleri = useMemo(() => {
    const sayi = (id: string | null) => siniflar.filter((s) => s.ogretmenId === id).length;
    const liste = ogretmenler
      .map((o) => ({ id: o.id, ad: o.adSoyad, sinifSayisi: sayi(o.id), aktif: o.durum === "aktif" }))
      .filter((h) => h.aktif || h.sinifSayisi > 0);
    const hocasiz = sayi(null);
    if (hocasiz > 0) liste.push({ id: HOCASIZ, ad: "Hoca atanmamış", sinifSayisi: hocasiz, aktif: true });
    return liste;
  }, [ogretmenler, siniflar]);

  const hocaSiniflari = siniflar.filter((s) => hocaSecimi && (s.ogretmenId ?? HOCASIZ) === hocaSecimi);
  const seciliSinif = siniflar.find((s) => s.id === form.sinifId);

  function hocaDegistir(hocaId: string) {
    setHocaSecimi(hocaId);
    // Hocanın tek sınıfı varsa doğrudan seçilir.
    const hocaninSiniflari = siniflar.filter((s) => hocaId && (s.ogretmenId ?? HOCASIZ) === hocaId);
    setForm({ ...form, sinifId: hocaninSiniflari.length === 1 ? hocaninSiniflari[0].id : null });
  }

  const filtrelenmis = useMemo(() => {
    return ogrenciler.filter((o) => {
      const aramaUyumu = o.adSoyad.toLowerCase().includes(arama.toLowerCase());
      const sinifUyumu = sinifFiltre === "hepsi" || o.sinifId === sinifFiltre;
      const durumUyumu = durumFiltre === "hepsi" || o.durum === durumFiltre;
      return aramaUyumu && sinifUyumu && durumUyumu;
    });
  }, [ogrenciler, arama, sinifFiltre, durumFiltre]);

  function yeniEkleAc() {
    setDuzenlenenId(null);
    setForm(BOS_FORM);
    setHocaSecimi("");
    setModalAcik(true);
  }

  function duzenleAc(ogrenci: Ogrenci) {
    setDuzenlenenId(ogrenci.id);
    const sinif = siniflar.find((s) => s.id === ogrenci.sinifId);
    setHocaSecimi(sinif ? (sinif.ogretmenId ?? HOCASIZ) : "");
    setForm({
      adSoyad: ogrenci.adSoyad,
      telefon: ogrenci.telefon,
      veliTelefon: ogrenci.veliTelefon,
      dogumTarihi: ogrenci.dogumTarihi,
      sinifId: ogrenci.sinifId,
      dersGrubu: ogrenci.dersGrubu,
      haftalikGun: ogrenci.haftalikGun,
      tekGun: ogrenci.tekGun,
      ilkDersTarihi: ogrenci.ilkDersTarihi,
      ozelAidat: ogrenci.ozelAidat,
      durum: ogrenci.durum,
    });
    setModalAcik(true);
  }

  // Grup ya da gün değişince ilk ders tarihi öğrencinin ders günlerinden birine kaydırılır.
  function dersPlaniDegistir(dersGrubu: DersGrubu | null, haftalikGun: 1 | 2, tekGun: Gun | null) {
    if (haftalikGun === 2) tekGun = null;
    else if (dersGrubu && (!tekGun || !DERS_GRUPLARI[dersGrubu].gunler.includes(tekGun))) {
      tekGun = DERS_GRUPLARI[dersGrubu].gunler[0];
    }
    let ilkDersTarihi = form.ilkDersTarihi;
    if (dersGrubu) {
      const gunler = tekGun ? [tekGun] : DERS_GRUPLARI[dersGrubu].gunler;
      if (!ilkDersTarihi || !gunler.includes(gunAdi(ilkDersTarihi))) {
        ilkDersTarihi = sonrakiDersGunu(dersGrubu, tekGun, ilkDersTarihi || bugun());
      }
    }
    setForm({ ...form, dersGrubu, haftalikGun, tekGun, ilkDersTarihi });
  }

  // İlk ders tarihinin düştüğü dönem için otomatik hesaplanan aidat.
  const formOgrenci: Ogrenci = { ...form, id: "", kayitTarihi: "", ozelAidat: null };
  const baslangicDonemi = ogrenciBaslangicDonemi(formOgrenci, donemler);
  const hesap =
    baslangicDonemi && form.dersGrubu
      ? ogrenciDonemAidati(formOgrenci, baslangicDonemi, donemler)
      : null;
  const formGecerli = !!form.adSoyad.trim() && !!form.dersGrubu && !!form.ilkDersTarihi;

  function kaydet() {
    if (!formGecerli) return;
    // Hesaplananla aynıysa elle girilmiş sayılmaz; ücret değişirse otomatik güncellenir.
    const veri =
      form.ozelAidat !== null && form.ozelAidat === hesap?.tutar
        ? { ...form, ozelAidat: null }
        : form;
    if (duzenlenenId) {
      ogrenciGuncelle(duzenlenenId, veri);
    } else {
      ogrenciEkle(veri);
    }
    setModalAcik(false);
  }

  function sil(ogrenci: Ogrenci) {
    if (confirm(`${ogrenci.adSoyad} ve tüm aidat ödemesi kayıtları silinsin mi?`)) {
      ogrenciSil(ogrenci.id);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Öğrenciler</h1>
          <p className="text-sm text-slate-500">{filtrelenmis.length} öğrenci</p>
        </div>
        <button onClick={yeniEkleAc} className={primaryBtn}>
          <Plus className="h-4 w-4" /> Öğrenci Ekle
        </button>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={arama}
            onChange={(e) => setArama(e.target.value)}
            placeholder="Öğrenci ara..."
            className={`${inputCls} pl-9`}
          />
        </div>
        <select
          value={sinifFiltre}
          onChange={(e) => setSinifFiltre(e.target.value)}
          className={`${selectCls} sm:w-48`}
        >
          <option value="hepsi">Tüm Sınıflar</option>
          {siniflar.map((s) => (
            <option key={s.id} value={s.id}>
              {s.ad}
            </option>
          ))}
        </select>
        <select
          value={durumFiltre}
          onChange={(e) => setDurumFiltre(e.target.value)}
          className={`${selectCls} sm:w-36`}
        >
          <option value="hepsi">Tüm Durumlar</option>
          <option value="aktif">Aktif</option>
          <option value="pasif">Pasif</option>
        </select>
      </div>

      <div className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white">
        {filtrelenmis.length === 0 && (
          <p className="p-6 text-center text-sm text-slate-400">
            Sonuç bulunamadı.
          </p>
        )}
        {filtrelenmis.map((ogrenci) => (
          <div
            key={ogrenci.id}
            className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-sm font-semibold text-indigo-700">
                {ogrenci.adSoyad
                  .split(" ")
                  .map((p) => p[0])
                  .slice(0, 2)
                  .join("")}
              </div>
              <div>
                <p className="text-sm font-medium text-slate-900">
                  {ogrenci.adSoyad}
                </p>
                <p className="text-xs text-slate-500">{ogrenci.telefon}</p>
              </div>
              <Badge renk={ogrenci.durum === "aktif" ? "yesil" : "gri"}>
                {ogrenci.durum === "aktif" ? "Aktif" : "Pasif"}
              </Badge>
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:justify-end">
              <select
                value={ogrenci.sinifId ?? ""}
                onChange={(e) =>
                  ogrenciSinifDegistir(ogrenci.id, e.target.value || null)
                }
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-indigo-500"
                title="Sınıf değiştir"
              >
                <option value="">Sınıfsız</option>
                {hocaSecenekleri
                  .filter((h) => h.sinifSayisi > 0)
                  .map((h) => (
                    <optgroup key={h.id} label={h.ad}>
                      {siniflar
                        .filter((s) => (s.ogretmenId ?? HOCASIZ) === h.id)
                        .map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.ad}
                          </option>
                        ))}
                    </optgroup>
                  ))}
              </select>
              <span className="text-xs text-slate-500">
                {ogrenci.dersGrubu ? (
                  <>
                    {DERS_GRUPLARI[ogrenci.dersGrubu].ad}
                    {ogrenci.haftalikGun === 1 && ` · sadece ${ogrenci.tekGun}`}
                  </>
                ) : (
                  <span className="text-amber-600">Ders grubu yok</span>
                )}
              </span>
              {ogrenci.ozelAidat !== null && (
                <span className="text-xs font-medium text-amber-600">
                  Elle aidat: {ogrenci.ozelAidat.toLocaleString("tr-TR")} ₺
                </span>
              )}
              <button
                onClick={() => duzenleAc(ogrenci)}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                title="Düzenle"
              >
                <Pencil className="h-4 w-4" />
              </button>
              <button
                onClick={() => sil(ogrenci)}
                className="rounded-lg p-2 text-rose-500 hover:bg-rose-50"
                title="Sil"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {modalAcik && (
        <Modal
          title={duzenlenenId ? "Öğrenciyi Düzenle" : "Öğrenci Ekle"}
          onClose={() => setModalAcik(false)}
        >
          <div className="flex flex-col gap-4">
            <Field label="Ad Soyad">
              <input
                className={inputCls}
                value={form.adSoyad}
                onChange={(e) => setForm({ ...form, adSoyad: e.target.value })}
                autoFocus
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Öğrenci Telefonu">
                <input
                  className={inputCls}
                  value={form.telefon}
                  onChange={(e) => setForm({ ...form, telefon: e.target.value })}
                />
              </Field>
              <Field label="Veli Telefonu">
                <input
                  className={inputCls}
                  value={form.veliTelefon}
                  onChange={(e) =>
                    setForm({ ...form, veliTelefon: e.target.value })
                  }
                />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Doğum Tarihi">
                <input
                  type="date"
                  className={inputCls}
                  value={form.dogumTarihi}
                  onChange={(e) =>
                    setForm({ ...form, dogumTarihi: e.target.value })
                  }
                />
              </Field>
              <Field label="Durum">
                <select
                  className={selectCls}
                  value={form.durum}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      durum: e.target.value as "aktif" | "pasif",
                    })
                  }
                >
                  <option value="aktif">Aktif</option>
                  <option value="pasif">Pasif</option>
                </select>
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Ders Grubu">
                <select
                  className={selectCls}
                  value={form.dersGrubu ?? ""}
                  onChange={(e) =>
                    dersPlaniDegistir(
                      e.target.value ? (Number(e.target.value) as DersGrubu) : null,
                      form.haftalikGun,
                      form.tekGun
                    )
                  }
                >
                  <option value="">Seçiniz</option>
                  {GRUP_NOLARI.map((g) => (
                    <option key={g} value={g}>
                      {g}. {DERS_GRUPLARI[g].ad}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Haftada Kaç Gün">
                <select
                  className={selectCls}
                  value={form.haftalikGun}
                  onChange={(e) =>
                    dersPlaniDegistir(form.dersGrubu, Number(e.target.value) as 1 | 2, form.tekGun)
                  }
                >
                  <option value={2}>2 gün</option>
                  <option value={1}>1 gün</option>
                </select>
              </Field>
            </div>
            {form.haftalikGun === 1 && form.dersGrubu && (
              <div className="grid grid-cols-2 gap-3">
                <Field label="Geldiği Gün">
                  <select
                    className={selectCls}
                    value={form.tekGun ?? ""}
                    onChange={(e) => dersPlaniDegistir(form.dersGrubu, 1, e.target.value as Gun)}
                  >
                    {DERS_GRUPLARI[form.dersGrubu].gunler.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <Field label="Hoca">
                <select
                  className={selectCls}
                  value={hocaSecimi}
                  onChange={(e) => hocaDegistir(e.target.value)}
                >
                  <option value="">Seçiniz</option>
                  {hocaSecenekleri.map((h) => (
                    <option key={h.id} value={h.id} disabled={h.sinifSayisi === 0}>
                      {h.ad}
                      {h.sinifSayisi === 0 ? " (sınıfı yok)" : ` (${h.sinifSayisi} sınıf)`}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Sınıf">
                <select
                  className={selectCls}
                  value={form.sinifId ?? ""}
                  disabled={!hocaSecimi}
                  onChange={(e) => setForm({ ...form, sinifId: e.target.value || null })}
                >
                  <option value="">{hocaSecimi ? "Sınıf seçiniz" : "Önce hoca seçin"}</option>
                  {hocaSiniflari.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.ad}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            {seciliSinif && (
              <p className="-mt-2 text-xs text-slate-500">
                {seciliSinif.brans && `${seciliSinif.brans} · `}
                {seciliSinif.saatler.length > 0
                  ? seciliSinif.saatler.map((s) => `${s.gun} ${s.baslangic}-${s.bitis}`).join(", ")
                  : "Ders saati girilmemiş"}
              </p>
            )}
            <div className="grid grid-cols-2 gap-3">
              <Field label="İlk Ders Tarihi">
                <input
                  type="date"
                  className={inputCls}
                  value={form.ilkDersTarihi}
                  onChange={(e) => setForm({ ...form, ilkDersTarihi: e.target.value })}
                />
              </Field>
              <Field label="Dönem Aidatı (₺)">
                <input
                  type="number"
                  min={0}
                  className={`${inputCls} ${form.ozelAidat !== null ? "border-amber-400" : ""}`}
                  value={form.ozelAidat ?? hesap?.tutar ?? ""}
                  placeholder="Grup ve tarih seçin"
                  onChange={(e) =>
                    setForm({
                      ...form,
                      ozelAidat: e.target.value === "" ? null : Number(e.target.value),
                    })
                  }
                />
              </Field>
            </div>
            {form.dersGrubu && form.ilkDersTarihi && (
              <div className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
                <p>
                  İlk ders: {tarihEtiketi(form.ilkDersTarihi)} ({gunAdi(form.ilkDersTarihi)})
                </p>
                {hesap && baslangicDonemi ? (
                  <p>
                    {tarihEtiketi(baslangicDonemi.baslangic)} dönemi: {hesap.dersSayisi}/
                    {DONEM_DERS_SAYISI} ders × {baslangicDonemi.ucret.toLocaleString("tr-TR")} ₺ ={" "}
                    <span className="font-semibold text-slate-900">
                      {hesap.tutar.toLocaleString("tr-TR")} ₺
                    </span>
                    {form.ozelAidat !== null && form.ozelAidat !== hesap.tutar && (
                      <>
                        {" · "}
                        <span className="text-amber-600">elle düzeltildi</span>{" "}
                        <button
                          type="button"
                          onClick={() => setForm({ ...form, ozelAidat: null })}
                          className="font-medium text-indigo-600 hover:underline"
                        >
                          Otomatiğe dön
                        </button>
                      </>
                    )}
                  </p>
                ) : (
                  <p className="text-amber-600">
                    Otomatik hesap için önce panelden kayıt dönemi başlatın.
                  </p>
                )}
              </div>
            )}

            <div className="mt-2 flex justify-end gap-2">
              <button
                onClick={() => setModalAcik(false)}
                className={secondaryBtn}
              >
                Vazgeç
              </button>
              <button onClick={kaydet} disabled={!formGecerli} className={primaryBtn}>
                Kaydet
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
