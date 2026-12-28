import { useLocale, tr } from '../lib/i18n';
export function PrivacyNotice(){
  useLocale();return <aside className='privacy-notice' aria-label={tr("Aviso de privacidad")}><h2>{tr("Aviso de privacidad")}</h2><p>{tr("En Sano Bistro protegemos tus datos personales. Tu nombre, correo electrónico y teléfono serán utilizados para gestionar tu cuenta, registrar tus visitas y administrar tus sellos, beneficios y recompensas.")}</p><p>{tr("Consulta nuestro Aviso de Privacidad Integral para conocer más sobre el tratamiento de tus datos y el ejercicio de tus derechos.")}</p></aside>}
