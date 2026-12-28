import { useLocale, tr } from '../lib/i18n';
export function RewardIllustration({ className = '' }: { className?: string }) {
  useLocale();
  return <svg className={'reward-illustration '+className} width="210" height="100" viewBox="0 0 240 112" role="img" aria-label={tr("Una representación de la tarjeta de lealtad y su recompensa")}>
    <g transform="translate(18 29) rotate(-12 80 30)"><rect width="150" height="61" rx="12" fill="#daceb5" stroke="#c2b69e"/><path d="M15 17h83" stroke="#b3a180" strokeWidth="3" strokeLinecap="round"/>{[0,1,2].map(i=><circle key={i} cx={28+i*32} cy="41" r="10" fill="none" stroke="#b6a788"/>)}</g>
    <g transform="translate(54 13) rotate(9 82 42)"><rect width="165" height="83" rx="13" fill="#78543e"/><path d="M15 17h91" stroke="#fff3e2" strokeWidth="3.5" strokeLinecap="round"/>
      {[0,1,2,3,4].map(i=><g key={i}><circle cx={24+i*29} cy="43" r="10" fill="#faf3e6"/>{i<3&&<path d={'M'+(20+i*29)+' 39h7v4a3 3 0 0 1-3 3h-1a3 3 0 0 1-3-3z'} fill="#78543e"/>}</g>)}
      <path d="M15 65h72" stroke="#e8d5ba" strokeWidth="2" strokeLinecap="round"/><circle cx="140" cy="65" r="12" fill="#8caa6a"/><path d="M135 62h9v5a3 3 0 0 1-3 3h-3a3 3 0 0 1-3-3zM144 63h3" stroke="#fff" strokeWidth="1.6" fill="none" strokeLinecap="round"/>
    </g>
  </svg>;
}
