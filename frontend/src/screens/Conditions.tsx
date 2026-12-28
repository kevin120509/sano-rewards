import { useLocale, tr } from '../lib/i18n';
import { Link } from 'react-router-dom';
import { SanoLogo } from '../components/Journey';
import { DEFAULT_RULES } from '../domain/coupons';
import { useApp } from '../lib/app-context';

/** "Cómo ganar beneficios y condiciones" (texto del PDF de la dueña, 12-oct-2026). Pública. */
export function Conditions() {
  useLocale();
  const { card, session } = useApp();
  const r = card?.rules ?? DEFAULT_RULES;
  const next = r.goal + 1;
  return (
    <div className="sano sano--page">
      <img className="sano__leaves" src="/logo-hojas.svg" alt="" aria-hidden="true" />
      <Link to={session ? '/tarjeta' : '/'} className="back">{tr("← Volver")}</Link>
      <header className="sano__head">
        <SanoLogo height={30} />
        <h1 className="sano__title">{tr("Cómo ganar beneficios y condiciones")}</h1>
        <p className="sano__tag">{tr("Una tarjeta digital gratuita por persona. Cada recorrido tiene")+" "}{next}{" "+tr("espacios:")+" "}{r.goal}{" "+tr("sellos y una bebida gratis en la")+" "}{next}{tr(".ª visita.")}</p>
      </header>

      <article className="legal sano__legal">
        <h2>{tr("1. Sellos y bebida gratis")}</h2>
        <ul>
          <li>{tr("Una compra de")+" "}<b>${r.stamp_min}{" "+tr("o más")}</b>{" "+tr("efectivamente pagados genera un sello.")}</li>
          <li>{tr("Máximo")+" "}<b>{tr("un sello por persona al día")}</b>.</li>
          <li>{tr("Al completar")+" "}{r.goal}{" "+tr("sellos se genera el cupón de bebida.")}</li>
          <li>{tr("Se canjea en la")+" "}{next}{tr(".ª visita,")+" "}<b>{tr("desde el día siguiente")}</b>{tr(", sin compra adicional.")}</li>
          <li>{tr("Incluye una bebida de hasta $98. Si cuesta más, pagas la diferencia; los extras se cobran aparte. No genera cambio ni saldo a favor.")}</li>
          <li>{tr("Al completar los")+" "}{r.goal}{" "+tr("sellos empieza el conteo de")+" "}<b>{r.drink_days}{" "+tr("días")}</b>{" "+tr("para reclamar tu bebida, independiente de la vigencia del recorrido.")}</li>
        </ul>

        <h2>{tr("2. Panadería de bienvenida")}</h2>
        <ul>
          <li>{tr("En la compra que genera tu primer sello, con al menos")+" "}<b>${r.bakery_min}</b>{" "+tr("en productos participantes, se genera el beneficio de bienvenida.")}</li>
          <li>{tr("Una pieza de panadería de la selección que indique Sano Bistro; se otorga una sola vez por persona.")}</li>
          <li>{tr("Vigencia:")+" "}<b>{r.bakery_days}{" "+tr("días naturales")}</b>{" "+tr("desde su disponibilidad.")}</li>
        </ul>

        <h2>{tr("3. Extra de cold foam")}</h2>
        <ul>
          <li>{tr("En la cuarta visita, una compra mayor a")+" "}<b>${r.coldfoam_min}</b>{" "+tr("en productos a precio regular genera un cupón para una porción de cold foam gratis.")}</li>
          <li>{tr("Se otorga una vez por recorrido.")}</li>
          <li>{tr("Para canjearlo debes comprar una bebida participante a precio regular: americano frío, latte frío o latte frío de vainilla, caramelo o mocha. Puedes usarlo en la compra que lo genera si incluye una bebida participante.")}</li>
          <li>{tr("No incluye la bebida ni aplica como descuento en bebidas que ya llevan cold foam.")}</li>
          <li>{tr("Vigencia:")+" "}<b>{r.coldfoam_days}{" "+tr("días naturales")}</b>{" "+tr("desde su disponibilidad.")}</li>
        </ul>

        <h2>{tr("4. Reglas comunes")}</h2>
        <ul>
          <li>{tr("Cada monto mínimo se cumple en un solo ticket; no se suman tickets.")}</li>
          <li>{tr("No cuentan propinas, envío ni cortesías.")}</li>
          <li>{tr("Una compra puede generar sello, panadería y cold foam si cumple las condiciones.")}</li>
          <li><b>{tr("Máximo un cupón canjeado por persona al día")}</b>{tr("; los demás quedan disponibles hasta su vencimiento.")}</li>
          <li>{tr("Canjear panadería o cold foam no borra sellos.")}</li>
          <li>{tr("Recoger únicamente una cortesía no genera sello. Si además pagas $")}{r.stamp_min}{" "+tr("o más, sí puede generarlo.")}</li>
          <li>{tr("Cupones personales, de un solo uso y sin intercambio por efectivo.")}</li>
          <li>{tr("Si no hay producto disponible, el cupón permanece sin usar hasta su fecha de vencimiento.")}</li>
          <li>{tr("Aplica en cafetería y pedidos directos para recoger. Excluye plataformas de reparto, catering y eventos.")}</li>
          <li>{tr("Un ticket solo puede registrarse en una tarjeta.")}</li>
          <li>{tr("Las compras de paquetes o promociones sí pueden generar sello, pero su importe no cuenta para desbloquear panadería o cold foam.")}</li>
        </ul>

        <h2>{tr("5. Vigencia y reinicio del recorrido")}</h2>
        <p>{tr("Cada recorrido tiene una vigencia de")+" "}<b>{tr("30 días naturales")}</b>{" "+tr("desde el primer sello. Una vez concluido este periodo, los sellos acumulados se reiniciarán.")}</p>
        <p>{tr("La vigencia del recorrido es independiente de la vigencia de los beneficios y recompensas obtenidos. Cada beneficio contará con su propio periodo de validez y condiciones de canje, los cuales deberán consultarse individualmente en la plataforma. Una vez vencido dicho periodo, el beneficio no podrá ser canjeado, reactivado ni prorrogado.")}</p>
        <p>{tr("Tu cuenta y tu historial se conservan. Después de canjear la bebida o vencer el recorrido, tu siguiente compra válida inicia otro recorrido. La bienvenida de panadería no se vuelve a otorgar.")}</p>
      </article>
    </div>
  );
}
