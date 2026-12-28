import { useLocale, tr } from '../lib/i18n';
import type { CustomerSummary } from '../domain/staff';
import { fmtRelativeDay } from '../lib/staff-format';

/** Renglón de cliente en búsquedas del panel. */
export function CustomerRow({ c, active, onSelect }: { c: CustomerSummary; active?: boolean; onSelect(): void }) {
  useLocale();
  return (
    <button className={`sp-row ${active ? 'sp-row--active' : ''}`} onClick={onSelect}>
      <span className="sp-row__code">{c.code}</span>
      <span className="sp-row__main">
        <b>{c.full_name || tr("Sin nombre")}</b>
        <small>{c.group.name} · {c.journey_status === 'complete' ? tr("tarjeta completa") : tr("{0}/{1} sellos",c.visits_count,c.visits_goal)} · {fmtRelativeDay(c.last_visit_at)}</small>
      </span>
      <span className="sp-row__flags">{c.status === "blocked" && <span className="sp-pill sp-pill--warn">{tr("Suspendida")}</span>}
        {c.visited_today && <span className="sp-pill">{tr("Hoy ✓")}</span>}
        {c.rewards_ready > 0 && <span className="sp-pill sp-pill--gift">{tr("Bebida")}</span>}
        {!!c.coupons_available && c.coupons_available > c.rewards_ready && <span className="sp-pill">{tr(c.coupons_available-c.rewards_ready===1?"{0} cupón":"{0} cupones",c.coupons_available-c.rewards_ready)}</span>}
        {!!c.needs_review && <span className="sp-pill sp-pill--warn">{tr("Revisar")}</span>}
      </span>
    </button>
  );
}
