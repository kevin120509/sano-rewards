import { useLocale, tr } from '../../lib/i18n';
import { useEffect, useState } from 'react';
import { api } from '../../data';
import { COUPON_INFO } from '../../domain/coupons';
import type { ProgramData, ProgramInput, PromotionRow } from '../../domain/staff';
import type { CouponKind } from '../../domain/types';
import { errMsg } from '../../lib/staff-format';
import { optimizePromoImage, formatPhotoSize, type OptimizedPromoImage } from '../../lib/promo-photo';

const toInput = (p: ProgramData): ProgramInput => ({
  drink_discount_id: p.settings.drink_discount_id ?? '',
  bakery_discount_id: p.settings.bakery_discount_id ?? '',
  coldfoam_discount_id: p.settings.coldfoam_discount_id ?? '',
  promo_category_ids: p.settings.promo_category_ids ?? [],
  dining_options_counted: p.settings.dining_options_counted,
});

/** Programa (dueña): conectar los cupones con Loyverse y publicar las promociones del mes. */
export function AdminProgram() {
  useLocale();
  const [data, setData] = useState<ProgramData | null>(null);
  const [f, setF] = useState<ProgramInput | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { api.adminGetProgram().then((d) => { setData(d); setF(toInput(d)); }).catch((e) => setErr(errMsg(e))); }, []);

  const save = async () => {
    if (!f) return;
    setBusy(true); setErr(null); setMsg(null);
    try { const d = await api.adminSaveProgram(f); setData(d); setF(toInput(d)); setMsg(tr("Guardado. Las compras nuevas ya usan esta configuración.")); }
    catch (e) { setErr(errMsg(e)); }
    finally { setBusy(false); }
  };

  if (err && !data) return <p className="note note--error" role="alert">{tr(err)}</p>;
  if (!data || !f) return <p className="muted">{tr("Cargando…")}</p>;
  const s = data.settings;
  const missing = (['drink', 'bakery', 'coldfoam'] as CouponKind[]).filter((k) => !f[`${k}_discount_id` as const]);
  const allDining = f.dining_options_counted === null;
  const toggle = (arr: string[], v: string) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

  return (
    <div className="sp-page">
      <header className="sp-head"><h1 className="sp-title">{tr("Programa")}</h1><p className="sp-head__sub">{tr("Reglas, cupones y promociones del")+" "}<b>{tr("programa de lealtad")}</b></p></header>
      <section className="sp-section" aria-labelledby="p-reglas">
        <h2 id="p-reglas" className="sp-section__title">{tr("Reglas vigentes")}</h2>
        <div className="sp-rulegrid">
          <div className="sp-rule"><span>{tr("Recorrido")}</span><b>{tr("30 días")}</b><small>{tr("vigencia independiente de cupones")}</small></div>
          <div className="sp-rule"><span>{tr("Sello")}</span><b>${s.stamp_min}+</b><small>{tr("1 por día")}</small></div>
          <div className="sp-rule"><span>{tr("Bebida gratis")}</span><b>{s.goal}{" "+tr("sellos")}</b><small>{tr("vence en")+" "}{s.drink_days}{" "+tr("días")}</small></div>
          <div className="sp-rule"><span>{tr("Panadería")}</span><b>${s.bakery_min}+</b><small>{tr("solo bienvenida, primer sello")}</small></div>
          <div className="sp-rule"><span>{tr("Cold foam")}</span><b>{tr("Más de $")}{s.coldfoam_min}</b><small>{tr("cuarta visita")}</small></div>
          <div className="sp-rule"><span>{tr("Cupones")}</span><b>{tr("1 por día")}</b><small>{tr("por cliente")}</small></div>
        </div>
        <p className="muted sp-small">{tr("Para cambiar montos o vigencias, pídelo a CODIA.")}</p>
      </section>

      <section className="sp-card">
        <h2 className="sp-h2">{tr("1. Descuentos de Loyverse para cada cupón")}</h2>
        <p className="muted sp-small">{tr("Crea en Loyverse un descuento para cada cupón y elígelo aquí. Cuando el mesero lo aplique en un ticket con el código del cliente, el cupón se marca como usado solo.")}</p>
        <div className="sp-form__grid">
          {(['drink', 'bakery', 'coldfoam'] as CouponKind[]).map((k) => (
            <label key={k} className="field"><span>{tr(COUPON_INFO[k].title)}</span>
              <select value={f[`${k}_discount_id` as const]} onChange={(e) => setF({ ...f, [`${k}_discount_id`]: e.target.value })}>
                <option value="">{tr("— Sin elegir —")}</option>
                {data.discounts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </label>
          ))}
        </div>
        {missing.length > 0 && <p className="note note--info">{tr("Falta elegir:")+" "}{missing.map((k) => tr(COUPON_INFO[k].title)).join(', ')}{tr(". Mientras tanto ese cupón solo se puede canjear desde el Mostrador.")}</p>}
        <p className="muted sp-small">{tr("¿No aparece? Los descuentos nuevos de Loyverse llegan solos en unos 5 minutos.")}</p>
      </section>

      <section className="sp-card">
        <h2 className="sp-h2">{tr("2. Paquetes y promociones")}</h2>
        <p className="muted sp-small">{tr("Marca la categoría de Loyverse donde están tus paquetes y promociones. Esos productos sí dan sello, pero no cuentan para los $")}{s.bakery_min}{" "+tr("de panadería ni los $")}{s.coldfoam_min}{" "+tr("de cold foam. Los productos con descuento tampoco cuentan.")}</p>
        {data.categories.length === 0 ? <p className="note note--info">{tr("Aún no llegan las categorías de Loyverse (se actualizan cada 5 minutos).")}</p> : (
          <div className="sp-checks">
            {data.categories.map((c) => (
              <label key={c.id} className="sp-check"><input type="checkbox" checked={f.promo_category_ids.includes(c.id)}
                onChange={() => setF({ ...f, promo_category_ids: toggle(f.promo_category_ids, c.id) })} /> {c.name}</label>
            ))}
          </div>
        )}
      </section>

      <section className="sp-card">
        <h2 className="sp-h2">{tr("3. Tipos de pedido que participan")}</h2>
        <p className="muted sp-small">{tr("Los pedidos de plataformas de reparto, catering y eventos no participan.")}</p>
        <label className="sp-check"><input type="radio" checked={allDining} onChange={() => setF({ ...f, dining_options_counted: null })} />{" "+tr("Todos participan")}</label>
        <label className="sp-check"><input type="radio" checked={!allDining} onChange={() => setF({ ...f, dining_options_counted: data.dining_options.filter((d) => !/rappi|uber|didi|envío|envio|domicilio|catering|evento/i.test(d)) })} />{" "+tr("Solo los que marque")}</label>
        {!allDining && (
          <div className="sp-checks">
            {data.dining_options.length === 0 && <p className="muted sp-small">{tr("Aparecerán aquí cuando lleguen tickets con tipo de pedido.")}</p>}
            {data.dining_options.map((d) => (
              <label key={d} className="sp-check"><input type="checkbox" checked={(f.dining_options_counted ?? []).includes(d)}
                onChange={() => setF({ ...f, dining_options_counted: toggle(f.dining_options_counted ?? [], d) })} /> {d}</label>
            ))}
          </div>
        )}
      </section>

      {err && <p className="note note--error" role="alert">{tr(err)}</p>}
      {msg && <p className="note sp-note-ok" role="status">{tr(msg)}</p>}
      <div className="sp-actions"><button className="btn btn--primary" disabled={busy} onClick={save}>{busy ? tr("Guardando…") : tr("Guardar configuración")}</button></div>

    </div>
  );
}

const emptyPromo = { id: null as string | null, title: '', subtitle: '', image_url: '' as string | null, sort: 0, active: true };

/** Productos de temporada: lo que el cliente ve como publicidad en su tarjeta. */
export function AdminProducts() {
  useLocale();
  const [list, setList] = useState<PromotionRow[] | null>(null);
  const [edit, setEdit] = useState<typeof emptyPromo | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { api.adminListPromotions().then(setList).catch((e) => setErr(errMsg(e))); }, []);

  const [prepared, setPrepared] = useState<OptimizedPromoImage | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [compressing, setCompressing] = useState(false);
  useEffect(() => {
    if (!prepared) { setPreviewUrl(null); return; }
    const url = URL.createObjectURL(prepared.file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [prepared]);
  const photoUrl = previewUrl || edit?.image_url;
  const startEdit = (p: typeof emptyPromo | null) => {
    setPrepared(null); setErr(null); setEdit(p);
  };
  const upload = async (file: File | undefined) => {
    if (!file || !edit || busy) return;
    setBusy(true); setCompressing(true); setErr(null);
    try { setPrepared(await optimizePromoImage(file)); }
    catch (e) { setErr(errMsg(e)); }
    finally { setCompressing(false); setBusy(false); }
  };
  const save = async (p: typeof emptyPromo) => {
    setBusy(true); setErr(null);
    try {
      let final = p;
      if (prepared && edit) {
        const image_url = await api.uploadPromoImage(prepared.file);
        final = { ...p, image_url };
        setEdit(final); setPrepared(null);
      }
      setList(await api.adminSavePromotion({ ...final, subtitle: final.subtitle || null }));
      startEdit(null);
    } catch (e) { setErr(errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <section className="sp-card">
      <div className="sp-titlebar">
        <h1 className="sp-title">{tr("Productos de temporada")}</h1>
        {!edit && <button className="btn btn--primary" onClick={() => startEdit({ ...emptyPromo, sort: (list?.length ?? 0) + 1 })}>{tr("+ Nuevo producto")}</button>}
      </div>
      <p className="muted sp-small">{tr("Los productos visibles aparecen en tu tarjeta. Recomendamos 1080 × 1350 px (4:5). Elige JPG, PNG, WebP o AVIF de hasta 25 MB y se optimiza automáticamente antes de guardar.")}</p>
      {err && <p className="note note--error" role="alert">{tr(err)}</p>}
      {edit && (
        <div className="sp-form">
          <div className="sp-form__grid">
            <label className="field"><span>{tr("Título")}</span><input disabled={busy} value={edit.title} maxLength={60} onChange={(e) => setEdit({ ...edit, title: e.target.value })} placeholder={tr("Nombre del producto")} /></label>
            <label className="field"><span>{tr("Descripción breve")}</span><input disabled={busy} value={edit.subtitle ?? ''} maxLength={60} onChange={(e) => setEdit({ ...edit, subtitle: e.target.value })} placeholder={tr("Descripción breve o precio")} /></label>
          </div>
          <div className="sp-admin__row">
            {photoUrl && <><img className="sp-promo-img" src={photoUrl} alt="" /><button type="button" className="btn btn--ghost" disabled={busy} onClick={() => { setPrepared(null); setEdit({ ...edit, image_url: null }); }}>{tr("Quitar foto")}</button></>}
            <label className="btn btn--ghost sp-upload">{compressing ? tr("Optimizando foto…") : busy ? tr("Guardando…") : photoUrl ? tr("Cambiar foto") : tr("Elegir foto")}
              <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" hidden disabled={busy} onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; void upload(file); }} />
            </label>
            <label className="field sp-sort"><span>{tr("Orden")}</span><input disabled={busy} type="number" min={0} max={99} value={edit.sort} onChange={(e) => setEdit({ ...edit, sort: Number(e.target.value) || 0 })} /></label>
            <label className="sp-check"><input disabled={busy} type="checkbox" checked={edit.active} onChange={(e) => setEdit({ ...edit, active: e.target.checked })} />{" "+tr("Visible")}</label>
          </div>
          {prepared && <p className="note note--info" role="status">{tr("Foto optimizada:")+" "}{formatPhotoSize(prepared.originalBytes)} → {formatPhotoSize(prepared.file.size)} · {prepared.width} × {prepared.height} px · {prepared.file.type === "image/webp" ? "WebP" : "JPG"}.</p>}
          <div className="product-admin-preview"><p className="muted">{tr("Vista previa del producto")}</p><div className="promo">{photoUrl && <img className="promo__img" src={photoUrl} alt="" />}<div className="promo__body"><b>{edit.title || tr("Nombre del producto")}</b><span>{edit.subtitle}</span></div></div></div>
          <div className="sp-actions">
            <button className="btn btn--primary" disabled={busy || edit.title.trim().length < 3} onClick={() => save(edit)}>{tr("Guardar")}</button>
            <button className="btn btn--ghost" disabled={busy} onClick={() => startEdit(null)}>{tr("Cancelar")}</button>
          </div>
        </div>
      )}
      {list === null ? <p className="muted">{tr("Cargando…")}</p> : list.length === 0 ? <p className="muted">{tr("Aún no hay productos de temporada.")}</p> : (
        <ul className="sp-promos">
          {list.map((p) => (
            <li key={p.id} className={p.active ? '' : 'sp-promo--off'}>
              {p.image_url ? <img className="sp-promo-img" src={p.image_url} alt="" /> : <span className="sp-promo-img sp-promo-img--empty" />}
              <div><b>{p.title}</b><small>{p.subtitle}{p.active ? '' : ' · oculta'}</small></div>
              <div className="sp-promo-actions"><button className="chip" disabled={busy || !!edit} onClick={() => startEdit({ id: p.id, title: p.title, subtitle: p.subtitle ?? '', image_url: p.image_url, sort: p.sort, active: p.active })}>{tr("Editar")}</button>
              <button className="chip" disabled={busy || !!edit} onClick={() => save({ id: p.id, title: p.title, subtitle: p.subtitle ?? '', image_url: p.image_url, sort: p.sort, active: !p.active })}>{p.active ? tr("Ocultar") : tr("Mostrar")}</button></div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
