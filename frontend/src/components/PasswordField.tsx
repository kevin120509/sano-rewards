import { useLocale, tr } from '../lib/i18n';
import { useState, type InputHTMLAttributes } from 'react';

export function PasswordField({ label, ...input }: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  useLocale();
  const [visible, setVisible] = useState(false);
  return <label className="field"><span>{label}</span><div className="password-field"><input {...input} type={visible ? 'text' : 'password'} /><button type="button" className="password-toggle" aria-label={tr(visible ? 'Ocultar' : 'Mostrar') + ' ' + label.toLowerCase()} aria-pressed={visible} onClick={() => setVisible(v => !v)} disabled={input.disabled}><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>{visible && <path d="m3 3 18 18"/>}</svg></button></div></label>;
}
