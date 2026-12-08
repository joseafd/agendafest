# AgendaFest

AgendaFest es una PWA responsive para consultar festivales, line-ups y agendas, marcar artistas favoritos y recibir avisos. Está pensada para funcionar con conexión limitada y mantener una navegación coherente en ordenador y móvil.

## Requisitos

- Node.js 22 o posterior.
- npm.

## Preparación y verificación

```bash
npm ci
npm --prefix importador ci
npm run verify
```

La verificación ejecuta las pruebas de la PWA, arquitectura, interfaz e importador, además de compilar y comprobar el tamaño de los bundles.

## Desarrollo

```bash
npm run dev
```

El servidor mostrará la URL local de la aplicación.

## Datos y recursos

`AgendaFest.xlsx` es la fuente de verdad de las ediciones con agenda, sus artistas, escenarios, actuaciones y firmas. Las fichas tempranas del catálogo son independientes. Las imágenes originales se guardan en `Recursos/`.

Después de modificar el Excel o los recursos:

```bash
npm run sync-excel
npm run verify
```

El sincronizador regenera `src/data/festivalData.ts` y `src/data/artistSocialLinks.ts`, y copia las imágenes necesarias a `public/images/`. No se deben editar manualmente los archivos generados.

## AgendaFest Studio

El importador local se inicia con:

```bash
npm run import-ui
```

El servicio solo escucha en el equipo local. Su configuración privada reside en `importador/.env`, que nunca debe incorporarse a Git.

### Alta de catálogo desde una URL

En **Catálogo automático · Alta por URL**, consulta la web oficial y, si los datos son correctos, pulsa **Publicar y seguir esta fuente**. No hacen falta horarios, imágenes ni una clasificación manual. El género sin respaldo se muestra como «sin clasificar». La publicación requiere `PUBLISH_ENABLED=true` y una sesión local de GitHub CLI con acceso al repositorio, o un `CATALOG_GITHUB_TOKEN` restringido a este repositorio con permiso de escritura en Actions.

El seguimiento diario de Hellfest y Graspop consulta las fuentes oficiales y guarda el resultado en la rama `festival-catalog-state`, sin tocar `main`, Excel ni el monitor de Roadburn. La web consume ese catálogo y conserva la última copia válida. Si una fuente contradice fechas o lugar, se conserva lo publicado y se señala la consulta en GitHub. Las fuentes nuevas se admiten si publican datos estructurados verificables; una web con solo un cartel en imagen todavía no basta.

Para Hellfest y Graspop se vigila también el cartel oficial. La primera consulta establece la lista de referencia sin generar avisos. Las altas posteriores muestran la fecha en que AgendaFest las detectó y enlazan a la ficha del artista en la web del festival. Una consulta parcial no borra el cartel ni confirma una cancelación; este seguimiento no importa días, escenarios ni horarios.

El seguimiento completa hasta 20 fichas de bandas por festival y pasada: recupera género, país y enlaces publicados en la página exacta de cada artista. No busca por nombre en plataformas externas, no consulta Spotify ni copia fotos o biografías. Guarda la consulta y espera 45 días si ya hay datos, o 7 si la ficha sigue pendiente. Los datos revisados de AgendaFest tienen prioridad sobre la lectura automática. Ante un fallo o un identificador de Spotify contradictorio se conserva el último dato válido. Los recuentos de fichas consultadas, completadas, pendientes y con discrepancias figuran en el registro de GitHub Actions.

`src/data/festivalCatalogSeed.json` es la copia inicial generada por `importador/festival-catalog.js`; no se edita a mano. Si existe una edición con agenda en Excel, se sigue mostrando la edición de Excel.

## Publicación

Cada cambio enviado a `main` activa `.github/workflows/deploy.yml`. El flujo instala las dependencias, audita producción, ejecuta la verificación completa y publica `dist/` en `gh-pages`.

No deben añadirse al repositorio `dist/`, `node_modules/`, archivos `.env`, copias de seguridad ni resultados fallidos de importación.

## Estado móvil

La capa de servicios y la configuración de Capacitor se conservan como base técnica. La generación y evolución de los proyectos nativos Android/iOS queda pospuesta hasta completar la estabilización funcional y visual de la aplicación web.
