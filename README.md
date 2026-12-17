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

`AgendaFest.xlsx` es la fuente de verdad para el cartel con agenda, los escenarios, las actuaciones y las firmas de cada edición. Los datos históricos de las bandas sirvieron para inicializar el directorio propio; editar ese directorio no cambia las actuaciones del Excel. Las fichas tempranas del catálogo son independientes. Las imágenes originales se guardan en `Recursos/`.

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

### Fichas de bandas

En **Fichas de bandas** consulta el directorio, corrige los datos y marca **Verificado y bloqueado** en cada campo que hayas comprobado. Puedes vincular otra aparición indicando la URL oficial y el nombre exacto de la banda en ese cartel. Coincidir solo por nombre no basta para unir dos fichas. Para crear una nueva es necesaria su primera aparición oficial.

Las fichas propias se guardan en `src/data/artistProfiles.json`, fuera del Excel y del seguimiento automático. Una aparición con horario o un cartel anunciado reutilizan los datos revisados cuando la identidad está vinculada; el día, la hora y el escenario siguen perteneciendo a cada actuación. Si una incorporación no se puede asociar por una referencia verificada, mantiene los datos de su cartel hasta que se vincule a una ficha. Guardar desde Studio escribe en local y no hace commit, push ni despliega: la corrección pasa a la web con la siguiente publicación autorizada. El migrador `tools/init-artist-directory.mjs` solo se ejecuta al inicializar desde los datos anteriores; no debe usarse para sustituir el directorio editado.

`node tools/review-artist-identities.mjs` muestra posibles duplicados de nombre sin editar ni vincular fichas. Para una unión verificada, `src/data/artistRedirects.json` conserva la resolución de los identificadores antiguos usados en Mis bandas; las actuaciones y sus favoritos no se reescriben.

### Alta de catálogo desde una URL

En **Catálogo automático · Alta por URL**, consulta la web oficial y, si los datos son correctos, pulsa **Publicar y seguir esta fuente**. No hacen falta horarios, imágenes ni una clasificación manual. El género sin respaldo se muestra como «sin clasificar». La publicación requiere `PUBLISH_ENABLED=true` y una sesión local de GitHub CLI con acceso al repositorio, o un `CATALOG_GITHUB_TOKEN` restringido a este repositorio con permiso de escritura en Actions.

El seguimiento diario de Hellfest, Graspop, Copenhell y Wacken consulta las fuentes oficiales y guarda el resultado en la rama `festival-catalog-state`, sin tocar `main`, Excel ni el monitor de Roadburn. La web consume ese catálogo y conserva la última copia válida. Si una fuente contradice fechas o lugar, se conserva lo publicado y se señala la consulta en GitHub. Las fuentes nuevas se admiten si publican datos estructurados verificables; una web con solo un cartel en imagen todavía no basta.

Para estos festivales se vigila también el cartel oficial. La primera consulta establece la lista de referencia sin generar avisos. Las altas posteriores muestran la fecha en que AgendaFest las detectó y enlazan a la ficha del artista en la web del festival. Una consulta parcial no borra el cartel ni confirma una cancelación; este seguimiento no importa días, escenarios ni horarios.

El mismo seguimiento consulta diariamente la **imagen oficial del cartel** para Resurrection Fest 2027, Hellfest y Graspop. La imagen se asocia a la edición exacta y se publica en el catálogo sin volver a desplegar la web. Se conserva la última referencia válida si la fuente falla, no confirma el año o, en el caso del Resu, vuelve a una revisión anterior. Si la imagen no carga, las fichas vuelven a la copia incluida o al cartel local de esa edición. Roadburn muestra su ilustración oficial identificada como tal, separada del cartel.

Para **Resurrection Fest 2027** se vigilan, además, los anuncios de artistas publicados como texto en el [archivo de noticias del festival](https://www.resurrectionfest.es/category/resurrection-fest/). Los 72 artistas iniciales están incluidos en la app; el registro del catálogo añade las incorporaciones inequívocas y solo retira artistas ante bajas explícitas de esa edición. El registro conserva la fuente oficial y no requiere editar Excel, abrir Studio ni volver a desplegar la web. Una lista incompleta, un cartel sin texto o un fallo de consulta no borran artistas; los anuncios ambiguos se señalan en el resultado del seguimiento. No se asignan horas, días ni escenarios a partir de este registro.

La ficha del Resu 2027 es el modelo visual de la plantilla común: cabecera, corazón compartido con Inicio, cuenta atrás al primer día según la zona del recinto, Entradas si hay fuente oficial de esa edición y los apartados Cartel, Bandas, Agenda, Novedades, Recinto e Histórico. La plantilla usa la paleta de Inicio; cada edición aporta su propio material. Cartel e Ilustración se abren en el visor interno, y las ediciones con horarios conservan sus vistas de bandas y agenda.

El Resu reproduce diez segundos en bucle y sin audio, adaptados del [vídeo de la portada oficial](https://www.resurrectionfest.es/), en un archivo de 666 KB. Roadburn, Hellfest y Copenhell 2027 usan el mismo reproductor con clips ligeros de sus propias portadas: [Roadburn](https://roadburn.com/), [Hellfest](https://hellfest.fr/en/) y [Copenhell](https://copenhell.dk/en/front-page/). Cada clip dura aproximadamente diez segundos y pesa menos de 750 KB. Los vídeos no se solicitan desde Inicio; solo se monta el de la ficha si la cabecera está visible y el dispositivo lo permite. Si falla, no hay conexión o están activos el ahorro de datos o la preferencia de movimiento reducido, se conserva la imagen fija. Graspop y Wacken conservan su fondo fijo mientras no se disponga de un clip directo apropiado; no se ocultan los reproductores de YouTube bajo la cabecera.

La vista de desarrollo consulta el mismo catálogo publicado que la web instalada. Si todavía no hay una copia válida, Bandas indica la carga o el error de conexión y permite reintentar sin salir de la ficha. Si ya hay datos válidos, se mantienen al fallar la consulta. El registro de Roadburn conserva asimismo la última lista válida cuando una consulta posterior solo trae noticias.

**Mis bandas** guarda el seguimiento en este navegador o instalación, separado de los conciertos de Mi agenda. Se usa la identidad del directorio cuando hay una asociación verificable; si falta, se guarda la referencia exacta de la edición y la fuente, sin unir homónimos. Inicio muestra hasta seis bandas y prioriza las altas recientes del catálogo. La lista completa y el explorador buscan por nombre y filtran por próximas ediciones, festival, país de origen y género. Los carteles sin horarios muestran las fechas del festival, no un supuesto día de actuación. El antiguo carrusel de festivales finalizados sale de Inicio; sus ediciones siguen en Explorar → Incluir finalizados.

Para retomar el proyecto, consulta [AGENTS.md](AGENTS.md) y el [estado y prioridades](docs/ESTADO.md).

La primera consulta de **Copenhell 2027** corrobora su [programa oficial](https://copenhell.dk/program/) con dos anuncios de la edición principal, ya que el listado no muestra el año. No toma artistas de *When Copenhell Freezes Over*. Las siguientes consultas leen la portada y el programa; si la web cambia de edición o deja de confirmar el programa, se conserva la última copia. La ficha de la banda usa la foto de su tarjeta exacta en el programa; las miniaturas solo se usan si la fuente ofrece una versión ligera. `node importador/copenhell-pilot.js` permite reproducir los anuncios sin guardar datos ni publicar.

Para **Wacken Open Air 2027**, cada consulta corrobora el listado público de conciertos con la [página de entradas de esa edición](https://www.wacken.com/en/tickets-shop/tickets-2027/) y sus anuncios. Solo se publican los artistas contrastados; los anuncios que identifican Wackinger Village permiten filtrar esa zona en AgendaFest. Se aprovechan la foto, el origen y los enlaces explícitos de la misma ficha, sin consultar Spotify ni importar horarios. No se usan las antiguas rutas con año 2026. El catálogo conserva este programa en un bloque opcional para mantener la compatibilidad con versiones anteriores de la app. `node importador/wacken-pilot.js` reproduce tres anuncios en local sin publicar.

Completar un perfil ya presente no genera un aviso de incorporación. La ficha pública usa los campos disponibles y el enlace del organizador; la importación no completa por nombre ni reemplaza datos bloqueados en Studio. La portada reserva la misma anchura para las fechas y las miniaturas, aunque no haya imagen. Copenhell tiene ilustración oficial; Wacken, el cartel publicado el 6 de diciembre. Esas dos imágenes son referencias verificadas, no fuentes de actualización automática del cartel gráfico.

El seguimiento completa hasta 20 fichas de bandas por festival y pasada: recupera género, país y enlaces publicados en la página exacta de cada artista. No busca por nombre en plataformas externas, no consulta Spotify ni copia biografías. Guarda la consulta y espera 45 días si ya hay datos, o 7 si la ficha sigue pendiente. Los datos revisados de AgendaFest tienen prioridad sobre la lectura automática. Ante un fallo o un identificador de Spotify contradictorio se conserva el último dato válido. Los recuentos de fichas consultadas, completadas, pendientes y con discrepancias figuran en el registro de GitHub Actions.

Los carteles e ilustraciones piloto se registran por edición en `src/data/festivalArtwork.ts`. El mosaico de artistas usa dos columnas en pantallas estrechas y cuatro a partir de 680 px. En **Hellfest**, el seguimiento obtiene las referencias de las fotos y los logos de los datos que la propia página del cartel utiliza, contrastando edición, nombre y ficha oficial. También se usa una selección de imágenes publicadas por los festivales (`src/data/officialFestivalPhotos.json`) vinculadas a cada aparición. Las tarjetas y las fichas muestran primero la foto; si falta o falla, el logo oficial y, por último, el rayo de AgendaFest. Studio gestiona la foto y el logo como campos independientes. Las miniaturas cargan solo al entrar en pantalla, y las imágenes bloqueadas no se sustituyen por otra foto.

`src/data/festivalCatalogSeed.json` es la copia inicial generada por `importador/festival-catalog.js`; no se edita a mano. Si existe una edición con agenda en Excel, se sigue mostrando la edición de Excel.

## Publicación

Cada cambio enviado a `main` activa `.github/workflows/deploy.yml`. El flujo instala las dependencias, audita producción, ejecuta la verificación completa y publica `dist/` en `gh-pages`.

No deben añadirse al repositorio `dist/`, `node_modules/`, archivos `.env`, copias de seguridad ni resultados fallidos de importación.

## Estado móvil

La capa de servicios y la configuración de Capacitor se conservan como base técnica. La generación y evolución de los proyectos nativos Android/iOS queda pospuesta hasta completar la estabilización funcional y visual de la aplicación web.
