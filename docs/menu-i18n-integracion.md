# Menú bilingüe — entrega para revisión de Emir

## Evidencia y alcance

- Fuente: https://sano-rewards-real.vercel.app/menu (sesión autorizada, 28 de diciembre de 2026).
- La página mostró «Last viewed snapshot: 12/27/2026, 1:14:25 PM». El idioma de interfaz era inglés: título, búsqueda, selector de categorías y botón de regreso ya se traducían. Los títulos de categorías, subcategorías, nombres y notas del catálogo permanecían en español.
- Se extrajeron 10 categorías, 14 subcategorías, 112 renglones con precio (incluidos extras y variantes) y 54 notas/descripciones, en el orden mostrado. No se extrajeron datos de cuentas ni credenciales. El enlace del menú original se mantiene sin cambios.
- El código de producción de esa pantalla y de su selector global no existe en el historial accesible de esta rama ni en main al momento de trabajar. No se reconstruye /menu ni se crea una segunda preferencia de idioma. Esta entrega incluye los datos bilingües y un adaptador listo para conectar, **no una corrección ya conectada en producción**.

## Archivos de la entrega

- `frontend/src/domain/menuCatalog.ts`: referencia de la carta, con los textos originales, traducciones propuestas y precios exactos en MXN. Los precios de esta referencia son una fotografía del momento, no una fuente para sustituir al catálogo vivo.
- `frontend/src/domain/menuLocale.ts`: adaptador puro de texto, independiente del framework de internacionalización.
- `frontend/tests/menu-locale.test.ts`: pruebas de cobertura, cambio de idioma, variantes, conservación de precios, búsqueda y fallback.

## Integración al código de producción cuando se sincronice

1. Traer el commit que contiene la ruta /menu y el selector ES/EN. Identificar el hook o contexto de idioma que consume la bienvenida y la tarjeta.
2. Importar `translateMenuText` desde `domain/menuLocale`. Pasar la **preferencia global real** desde ese hook. No crear otra clave de localStorage ni un estado independiente para el menú.
3. Para cada etiqueta visible del catálogo vivo, usar `translateMenuText(textoOriginal, idiomaGlobal)` al renderizar:
   - opciones visibles del filtro (no cambiar sus valores/IDs);
   - categorías, subcategorías, nombres, notas, variantes y avisos.
   - mantener precios, imágenes, enlaces, IDs y lógica de fidelización originales.
4. Si la pantalla tiene búsqueda por texto, integrar `matchesMenuSearch(textoOriginal, query, idiomaGlobal)` en el filtro existente, preservando sus demás condiciones. Si usa memoización, incluir el idioma en sus dependencias. No traducir los datos de origen ni almacenar las traducciones como nombres de productos de Loyverse.
5. Si el catálogo ofrece identificadores estables, se recomienda asociar traducciones futuras por ID y no por texto. El adaptador de esta entrega sólo usa los textos visibles que se pudieron verificar. Una entrada nueva no traducida vuelve al español, sin desaparecer.

Ejemplo ilustrativo (los nombres de variables dependen de la implementación real):

```tsx
// idiomaGlobal: valor obtenido del contexto real existente (no uno nuevo).
const label = translateMenuText(category.name, idiomaGlobal);
const localizedName = translateMenuText(product.name, idiomaGlobal);
const localizedNote = translateMenuText(product.note, idiomaGlobal);
// price se conserva exactamente del objeto original.
```

## Aceptación al integrar

- En móvil, tablet y escritorio: seleccionar English y abrir /menu; traducir todos los textos del catálogo, sin alterar precios ni condiciones de disponibilidad. Seleccionar Español y recuperar los originales.
- Cambiar de idioma estando en /menu, cambiar de pestaña/página, recargar y retornar; usar la misma preferencia global de la app. Validar también búsqueda y filtros en ambos idiomas.
- Probar que un artículo nuevo sin traducción se muestra tal cual (fallback). Los nombres de especialidad se conservan si son de marca; las traducciones son propuestas a validar por la cafetería.
- Ejecutar `npm run typecheck`, `npm test`, `npm run build`. No desplegar hasta verificar la pantalla real y aprobar las traducciones.

## Observaciones de catálogo que requieren confirmación del negocio

- «NUEVA → Focaccia de 3 quesos» muestra la misma descripción que la hamburguesa (200 g de carne en brioche). Se conserva tal cual para no inventar ingredientes; confirmar la descripción antes de la publicación. **No usar esta referencia como garantía de alérgenos.**
- «Besito de caela», «Chai Bein», «Agua e jamaica», «con arranchera» y «NUEV0 → Cold foam» aparecen así en el original. Se conserva el español exacto; las traducciones de los textos no propietarios interpretan las erratas obvias. Confirmar nombres de especialidad y terminología «velvet de queso», «cranberries/arándanos secos» y «licuado» con el negocio.
- No se cambia el programa de recompensas ni Loyverse, Supabase, autenticación o configuración de Vercel.
