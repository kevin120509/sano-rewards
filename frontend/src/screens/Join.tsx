import { useLocale, tr } from '../lib/i18n';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { BrandMark, ErrorNote, Page } from '../components/Layout';
import { WelcomePanel } from './Welcome';
import { api } from '../data';
import { pendingToken, useApp } from '../lib/app-context';
import type { GroupPublic } from '../domain/types';
import { displayGroupName } from '../config/brand';

/** Aterrizaje del QR de un grupo: muestra su diseño y guarda el token para el registro. */
export function Join() {
  useLocale();
  const { token = '' } = useParams();
  const nav = useNavigate();
  const { setPreviewGroup, session, card } = useApp();
  const [group, setGroup] = useState<GroupPublic | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'invalid' | 'error'>('loading');

  useEffect(() => {
    let alive = true;
    api.getGroupByToken(token)
      .then((g) => { if (!alive) return; if (!g) { setState('invalid'); return; } setGroup(g); setPreviewGroup(g); pendingToken.set(token); setState('ok'); })
      .catch(() => alive && setState('error'));
    return () => { alive = false; };
  }, [token, setPreviewGroup]);

  if (state === 'loading') return <Page><p className="center muted splash">{tr("Cargando tu invitación…")}</p></Page>;
  if (state !== 'ok' || !group) {
    return (
      <Page>
        <div className="hero">
          <BrandMark />
          <h1 className="hero__title">{tr("Este QR no funciona")}</h1>
          <ErrorNote message={state === 'invalid' ? tr("El código no es válido o ya no está activo. Pide al personal que te muestre el QR correcto.") : tr("No pudimos conectar. Revisa tu internet e inténtalo de nuevo.")} />
          <Link className="btn btn--ghost btn--block" to="/">{tr("Volver al inicio")}</Link>
        </div>
      </Page>
    );
  }

  if(session) return <Page><div className="hero hero--tight"><BrandMark/><h1 className="h2">{card?tr("Ya tienes tu tarjeta"):tr("Completa tu cuenta")}</h1>{card&&card.group.name!==group.group_name&&<p className="note note--info">{tr("Conservas tu tarjeta y visitas de")+" "}{displayGroupName(card.group.name,card.group.prefix)}.</p>}<button className="btn btn--primary btn--block" onClick={()=>nav(card?'/tarjeta':'/completar')}>{card?tr("Ver mi tarjeta"):tr("Continuar")}</button></div></Page>;
  return <Page><WelcomePanel badge={group.prefix==='C'?undefined:displayGroupName(group.group_name,group.prefix)}/></Page>;
}