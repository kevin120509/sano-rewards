# Despliegue de Familia Sano Bistro

El proyecto sano-rewards-real de Vercel está conectado al repositorio kevin120509/sano-rewards y usa main como rama de producción. Cada cambio enviado a main debe pasar npm test y npm run build antes de publicarse.
- Root Directory: frontend
- Install: npm ci
- Build: npm test && npm run build
- Output Directory: dist
- Variables VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY configuradas en Vercel; no subir archivos .env ni claves privadas.
- Supabase real no se migra automáticamente con el despliegue frontend. Las migraciones requieren revisión y autorización.
- Si falla la compilación o las pruebas, mantener el despliegue anterior.
- Verificar el dominio https://sano-rewards-real.vercel.app/ después de cada publicación.
