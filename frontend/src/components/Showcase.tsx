import { useLocale, tr } from '../lib/i18n';
import type { GroupInfo } from '../domain/types';
import { RewardIllustration } from './RewardIllustration';
/** La tarjeta completa solo es visible en la cuenta del cliente. */
export function Showcase(_props: { group?: Pick<GroupInfo,'name'|'prefix'|'theme'>|null }) {
  useLocale();
  return <div className="showcase"><p className="showcase__eyebrow">Familia Sano Bistro</p><h2 className="showcase__title">{tr("Cada visita cuenta")}</h2><div className="showcase__card"><RewardIllustration /></div><p className="showcase__note">{tr("Registra tus visitas y disfruta nuestras recompensas.")}</p></div>;
}
