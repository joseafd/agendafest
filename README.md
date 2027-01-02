# AgendaFest

AgendaFest es una aplicación para acompañar al aficionado antes, durante y después de un festival. Sus cuatro pilares de igual rango son **Mis festivales**, **Mis bandas**, **Mi agenda** y **Mis amigos**. Mi agenda reúne actuaciones y quedadas. La PWA permite consultar el catálogo, seguir festivales y bandas y planificar por edición y jornada. El [piloto](https://piloto.agendafest.app/) incorpora cuentas opcionales, sincronización, amistades, permisos por edición y quedadas. Consultar [ESTADO.md](docs/ESTADO.md) para distinguir la versión de desarrollo, el piloto y producción. Queda validar el recorrido completo sin cobertura en dispositivos reales y la entrega nativa en iOS y Android. Véase la [hoja de ruta vigente](docs/HOJA_DE_RUTA.md).

## Requisitos

- Node.js 22.12.0 o posterior (preferiblemente la última revisión LTS de Node 22 o superior; las dependencias ESM del importador requieren interoperabilidad con CommonJS).
- npm.

## Preparación y verificación

```bash
npm ci
npm --prefix importador ci
npm run verify
```

Para revisar la completitud de nuevas ediciones sin activar monitores ni modificar datos, usar `npm run audit:intake`. El procedimiento, las fuentes locales opcionales y los criterios de revisión están en [Alta de festivales](docs/ALTA_FESTIVALES.md).

La verificación ejecuta las pruebas de la PWA, arquitectura, interfaz e importador, además de compilar y comprobar el tamaño de los bundles. `npm run audit:prod` comprueba las dependencias de ejecución de ambos proyectos; la CI exige que no haya vulnerabilidades de gravedad alta o crítica.

El importador utiliza un lector HTML estático limitado (`importador/html-reader.js`) basado en `parse5`, su adaptador de árbol, `css-select`, `domutils` y `domhandler`. No ejecuta scripts ni descarga recursos. Las versiones directas están fijadas; se mantienen los overrides de `exceljs` y `qs`. No modificar las versiones sin comprobar el árbol resuelto, `npm run audit:prod` y las pruebas de extracción, seguridad y Excel.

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

Para retirar una actuación de una ficha de anuncio ya preparada, guarda la baja manual y vuelve a preparar la ficha. Studio pide el enlace del comunicado del mismo sitio oficial y la fecha. Una reincorporación necesita un comunicado posterior. Conserva la dirección del anuncio original para identificar el pase. Si la fuente cambia o hay dos pases indistinguibles, revisa la identidad antes de continuar. Interrumpir la confirmación conserva la ficha anterior. El borrador local y la ficha preparada son independientes. Preparar la ficha no la publica.


El importador local se inicia con:

```bash
npm run import-ui
```

El servicio solo escucha en el equipo local. Su configuración privada reside en `importador/.env`, que nunca debe incorporarse a Git.

### Fichas de bandas

En **Fichas de bandas** consulta el directorio, corrige los datos y marca **Verificado y bloqueado** en cada campo que hayas comprobado. Puedes vincular otra aparición indicando la URL oficial y el nombre exacto de la banda en ese cartel. Coincidir solo por nombre no basta para unir dos fichas. Para crear una nueva es necesaria su primera aparición oficial.

Las fichas propias se guardan en `src/data/artistProfiles.json`, fuera del Excel y del seguimiento automático. Una aparición con horario o un cartel anunciado reutilizan los datos revisados cuando la identidad está vinculada; el día, la hora y el escenario siguen perteneciendo a cada actuación. Si una incorporación no se puede asociar por una referencia verificada, mantiene los datos de su cartel hasta que se vincule a una ficha. En el campo Géneros se pueden indicar uno o dos valores separados por coma (por ejemplo, Post-metal, Doom metal). Se muestran y filtran ambos; al editar, Studio rechaza más de dos. No se reescriben los metadatos de fuente ni los géneros anteriores al aplicar este límite. Guardar desde Studio escribe en local y no hace commit, push ni despliega: la corrección pasa a la web con la siguiente publicación autorizada. El migrador `tools/init-artist-directory.mjs` solo se ejecuta al inicializar desde los datos anteriores; no debe usarse para sustituir el directorio editado.

`node tools/review-artist-identities.mjs` muestra posibles duplicados de nombre sin editar ni vincular fichas. `src/data/artistRedirects.json` conserva las redirecciones históricas; las nuevas redirecciones de lote se guardan en la propiedad `redirects` del propio `src/data/artistProfiles.json`, junto con la ficha que conservan. Así se guardan ambas partes en una sola sustitución del archivo y los identificadores antiguos (también los encadenados) siguen funcionando en Mis bandas. Las actuaciones y sus favoritos no se reescriben.

`npm --prefix importador run review:artists` contrasta las ediciones activas del catálogo público (incluidos Wacken, Roadburn y el Resu) con el directorio de Studio. También admite dos copias guardadas: `npm --prefix importador run review:artists -- catalogo.json roadburn.json`. El informe JSON sale por consola y **no guarda, fusiona ni publica**.

El nombre normalizado solo agrupa coincidencias. Una propuesta fuerte requiere dos perfiles sociales en común en todas las fichas del grupo y ningún conflicto de identidad o bloqueo. El informe indica de dónde sale cada enlace y qué ficha existente convendría conservar: primero la validada en Studio, luego la más completa. Una sola red, coincidencias parciales, enlaces reutilizados por nombres distintos, fuentes sin evidencia y contradicciones se dejan pendientes. Spotify sirve para detectar contradicciones, no para elevar una coincidencia a propuesta fuerte. El informe no cambia favoritos ni actuaciones, y no está programado en GitHub Actions.

`npm --prefix importador run review:artists -- --contrast` añade un contraste en vivo: lee las fichas exactas de Roadburn (hasta 50) y una muestra de Copenhell (hasta 10), y comprueba las propuestas fuertes en las fuentes que las respaldan. Los enlaces nuevos solo completan huecos en la copia de trabajo del informe; una discrepancia se señala sin sustituir el dato previo. El contraste separa las coincidencias reproducidas, las incompletas y las contradictorias. El Resu no aporta fichas enlazadas desde su cartel actual; no se usan las redes generales del festival ni se buscan equivalencias por nombre en redes o en Spotify.

**Conciliar identidades:** `npm --prefix importador run reconcile:artists` genera una vista previa de las uniones posibles y de las excepciones. Con `-- --apply` vuelve a contrastar las fuentes oficiales y ejecuta localmente solo las propuestas que superen todos los controles. Exige dos plataformas sociales distintas, idénticas en cada aparición exacta y sin contradicciones con el catálogo, las fichas propias o las cuentas de otras identidades. Conserva la ficha existente más completa y sus campos, solo completa huecos, vincula las fuentes y guarda redirecciones de identificadores retirados. No unifica fichas si la que se retiraría tiene bloqueos, horarios históricos o Spotify verificado, si hay fuentes adicionales no contrastadas, varios conciertos en la misma edición, cuentas reutilizadas o campos no equivalentes. Las excepciones figuran en el informe con su motivo y las referencias oficiales, separando las que requieren revisión (`review`) de las que esperan evidencia (`awaiting-evidence`) o se reintentarán en la siguiente ejecución (`retry`).

Antes de guardar un lote se crea una copia exacta del directorio en `importador/backups/artist-identities/`, con la evidencia, el resumen, las identidades afectadas y las excepciones. El directorio y sus nuevas redirecciones se sustituyen a la vez; Studio comparte el bloqueo de escritura y cualquier cambio concurrente invalida el lote. Para deshacerlo, desde la raíz ejecuta `node importador/artist-identity-reconcile.js --undo "RUTA_DE_LA_COPIA_JSON"`. Se rechaza la recuperación automática si hubo cambios posteriores, para no perder correcciones de Studio. Repetir un lote ya conciliado no añade referencias ni vuelve a retirar identidades. No realiza publicaciones, no modifica Excel o el catálogo, ni está programado en GitHub Actions.

### Alta de catálogo desde una URL

**Estado vigente (27/12/2026):** Studio mantiene dos flujos hasta aprobar su unificación. Catálogo automático / Alta por URL revisa edición, bandas, fotografías, identidades, biografías, noticias y recursos; la revisión de Rock Imperium y la nueva lectura de texto visible (Karmøygeddon) son pilotos locales no publicables desde esa consulta. Asistente de Alta Semiautomática inicia con una URL y deja cartel, logo, mapa, horarios y aftermovie manuales plegados como alternativa, con revisión y comparación Excel antes de confirmar. Studio debe servir para alta inicial y excepciones: el mantenimiento periódico actual es selectivo, no universal. No se exige web propia como criterio de producto: fuentes sociales oficiales y plataformas de entradas son alternativas a contrastar, cuya extracción específica depende del acceso y aún no está certificada aquí. Consultar [estado vigente](docs/ESTADO.md), [procedimiento](docs/ALTA_FESTIVALES.md) y [decisiones](docs/DECISIONES.md) antes de usar los flujos.

La vista previa de Studio consulta Spotify como fuente prioritaria de fotografías cuando hay credenciales locales y una identidad acreditada; muestra propuestas, tamaños y excepciones sin escribirlas ni publicar. Revisa el cartel completo dentro del límite de 600 consultas y 180 s antes de iniciar más peticiones, reutilizando resultados en memoria durante 15 minutos. La búsqueda nominal prioriza huecos fotográficos, separa coincidencias con foto, ambiguas y consultas pendientes, y solo ofrece enlaces para revisión. La vista previa muestra también las tres últimas noticias oficiales reconocidas y la completitud de los datos obtenidos, diferenciando los recursos pendientes de comprobación. La vista local de Bandas y el informe de alta muestran cobertura por edición, sin confundir URL disponible con carga acreditada. Véase [alta de festivales](docs/ALTA_FESTIVALES.md) para el alcance y las condiciones pendientes de uso público. Las fotografías protegidas en Studio prevalecen.

En **Catálogo automático · Alta por URL**, consulta la web oficial y, si los datos son correctos, pulsa **Publicar y seguir esta fuente**. No hacen falta horarios, imágenes ni una clasificación manual. El género sin respaldo se muestra como «sin clasificar». La publicación requiere `PUBLISH_ENABLED=true` y una sesión local de GitHub CLI con acceso al repositorio, o un `CATALOG_GITHUB_TOKEN` restringido a este repositorio con permiso de escritura en Actions.

El seguimiento diario de Hellfest, Graspop, Copenhell y Wacken consulta las fuentes oficiales y guarda el resultado en la rama `festival-catalog-state`, sin tocar `main`, Excel ni el monitor de Roadburn. La web consume ese catálogo y conserva la última copia válida. Si una fuente contradice fechas o lugar, se conserva lo publicado y se señala la consulta en GitHub. Las fuentes nuevas se admiten si publican datos estructurados verificables; una web con solo un cartel en imagen todavía no basta.

Para estos festivales se vigila también el cartel oficial. La primera consulta establece la lista de referencia sin generar avisos. Las altas posteriores muestran la fecha en que AgendaFest las detectó y enlazan a la ficha del artista en la web del festival. Una consulta parcial no borra el cartel ni confirma una cancelación. **Programación parcial en desarrollo:** Graspop y Hellfest incorporan el día y escenario confirmados de la misma ficha/listado, sin nuevas peticiones y sin inferir horas. El campo opcional `programme` de la aparición contiene `date` (fecha local de festival), `stage` (si existe) y `updatedOn` (fecha de la última asignación nueva o modificada); se conserva si la consulta omite datos. Hellfest valida año, encabezados de fecha y columnas por escenario; Graspop mantiene la corroboración de edición y portada y lee `artist__timing`. No genera altas de bandas por actualizar el día o escenario. AgendaFest muestra filtros por día/escenario en Agenda, y la fecha/escenario en Bandas y Mis bandas; no convierte la programación en actuaciones con horario, no calcula solapamientos ni modifica los favoritos de actuaciones de Excel. El resumen de consulta distingue asignaciones observadas y conservadas. Sin programación parcial se mantiene el estado de horarios pendientes. La funcionalidad requiere promoción autorizada y siguiente seguimiento programado para estar disponible en producción.

El mismo seguimiento consulta diariamente la **imagen oficial del cartel** para Resurrection Fest 2027, Hellfest y Graspop. La imagen se asocia a la edición exacta y se publica en el catálogo sin volver a desplegar la web. Se conserva la última referencia válida si la fuente falla, no confirma el año o, en el caso del Resu, vuelve a una revisión anterior. Si la imagen no carga, las fichas vuelven a la copia incluida o al cartel local de esa edición. Roadburn muestra su ilustración oficial identificada como tal, separada del cartel.

**Novedades:** el seguimiento diario consulta también los archivos oficiales de noticias de los seis festivales piloto y publica en el bloque opcional `news` del catálogo las tres noticias más recientes, sus títulos y enlaces originales, la foto de la tarjeta si existe y la fecha y hora de la última consulta válida. La plantilla común las muestra en cada edición y termina con el enlace al archivo oficial; las fotos se cargan solo al consultar este apartado y se prefieren las miniaturas disponibles. Si falla o devuelve información parcial una página, se conservan las noticias anteriores y su fecha. Para un nuevo festival, el lector puede descubrir un enlace inequívoco a noticias desde su navegación oficial y leer artículos estructurados con fecha; no inventa noticias cuando la fuente no es reconocible. Las noticias generales no modifican carteles ni horarios; las altas y bajas se conservan en el seguimiento, sin añadir bloques de incorporaciones ni anuncios del cartel a Novedades. La recuperación de las noticias no requiere volver a desplegar la web cada día.

Para **Resurrection Fest 2027** se vigilan, además, los anuncios de artistas publicados como texto en el [archivo de noticias del festival](https://www.resurrectionfest.es/category/resurrection-fest/). Los 72 artistas iniciales están incluidos en la app; el registro del catálogo añade las incorporaciones inequívocas y solo retira artistas ante bajas explícitas de esa edición. El registro conserva la fuente oficial y no requiere editar Excel, abrir Studio ni volver a desplegar la web. Una lista incompleta, un cartel sin texto o un fallo de consulta no borran artistas; los anuncios ambiguos se señalan en el resultado del seguimiento. No se asignan horas, días ni escenarios a partir de este registro.

La ficha del Resu 2027 es el modelo visual de la plantilla común: cabecera, corazón compartido con Inicio, cuenta atrás al primer día según la zona del recinto, Entradas si hay fuente oficial de esa edición y los apartados Cartel, Bandas, Agenda, Novedades, Recinto e Histórico. La plantilla usa la paleta de Inicio; cada edición aporta su propio material. Cartel e Ilustración se abren en el visor interno, y las ediciones con horarios conservan sus vistas de bandas y agenda.

El Resu reproduce diez segundos en bucle y sin audio, adaptados del [vídeo de la portada oficial](https://www.resurrectionfest.es/), en un archivo de 666 KB. Roadburn, Hellfest y Copenhell 2027 usan el mismo reproductor con clips ligeros de sus propias portadas: [Roadburn](https://roadburn.com/), [Hellfest](https://hellfest.fr/en/) y [Copenhell](https://copenhell.dk/en/front-page/). Cada clip dura aproximadamente diez segundos y pesa menos de 750 KB. Los vídeos no se solicitan desde Inicio; solo se monta el de la ficha si la cabecera está visible y el dispositivo lo permite. Si falla, no hay conexión o están activos el ahorro de datos o la preferencia de movimiento reducido, se conserva la imagen fija. Graspop y Wacken conservan su fondo fijo mientras no se disponga de un clip directo apropiado; no se ocultan los reproductores de YouTube bajo la cabecera.

La vista de desarrollo consulta el mismo catálogo publicado que la web instalada. Si todavía no hay una copia válida, Bandas indica la carga o el error de conexión y permite reintentar sin salir de la ficha. Si ya hay datos válidos, se mantienen al fallar la consulta. El registro de Roadburn conserva asimismo la última lista válida cuando una consulta posterior solo trae noticias.

**Mis bandas** guarda el seguimiento en este navegador o instalación, separado de los conciertos de Mi agenda. Se usa la identidad del directorio cuando hay una asociación verificable; si falta, se guarda la referencia exacta de la edición y la fuente, sin unir homónimos. Inicio muestra hasta seis bandas y prioriza las altas recientes del catálogo. La lista completa y el explorador buscan por nombre y filtran por próximas ediciones, festival, país de origen y género. Los carteles sin reparto muestran las fechas del festival. Si el día está confirmado en `programme`, Mis bandas presenta ese día y, si consta, el escenario, sin inventar una hora. El antiguo carrusel de festivales finalizados sale de Inicio; sus ediciones siguen en Explorar → Incluir finalizados.

Para retomar el proyecto, consulta [AGENTS.md](AGENTS.md), el [estado y prioridades](docs/ESTADO.md), las [decisiones aprobadas](docs/DECISIONES.md) y la [hoja de ruta vigente](docs/HOJA_DE_RUTA.md).

La primera consulta de **Copenhell 2027** corrobora su [programa oficial](https://copenhell.dk/program/) con dos anuncios de la edición principal, ya que el listado no muestra el año. No toma artistas de *When Copenhell Freezes Over*. Las siguientes consultas leen la portada y el programa; si la web cambia de edición o deja de confirmar el programa, se conserva la última copia. La ficha de la banda usa la foto de su tarjeta exacta en el programa; las miniaturas solo se usan si la fuente ofrece una versión ligera. `node importador/copenhell-pilot.js` permite reproducir los anuncios sin guardar datos ni publicar.

Para **Wacken Open Air 2027**, cada consulta corrobora el listado público de conciertos con la [página de entradas de esa edición](https://www.wacken.com/en/tickets-shop/tickets-2027/) y sus anuncios oficiales en `/en/news-infos/news-details/…/`. Solo se publican los artistas contrastados; los anuncios que identifican Wackinger Village permiten filtrar esa zona en AgendaFest. Se aprovechan la foto, el origen y los enlaces explícitos de la misma ficha, sin consultar Spotify ni importar horarios. No se usan las antiguas rutas con año 2026. El catálogo conserva este programa en un bloque opcional para mantener la compatibilidad con versiones anteriores de la app. `node importador/wacken-pilot.js` reproduce tres anuncios en local sin publicar.

Completar un perfil ya presente no genera un aviso de incorporación. La ficha pública usa los campos disponibles y el enlace del organizador; la importación no completa por nombre ni reemplaza datos bloqueados en Studio. La portada reserva la misma anchura para las fechas y las miniaturas, aunque no haya imagen. Copenhell tiene ilustración oficial; Wacken, el cartel publicado el 6 de diciembre. Esas dos imágenes son referencias verificadas, no fuentes de actualización automática del cartel gráfico.

El seguimiento completa hasta 20 fichas de bandas por festival y pasada: recupera género, país y enlaces publicados en la página exacta de cada artista. No busca por nombre en plataformas externas, no consulta Spotify ni copia biografías. Guarda la consulta y espera 45 días si ya hay datos, o 7 si la ficha sigue pendiente. Los datos revisados de AgendaFest tienen prioridad sobre la lectura automática. Ante un fallo o un identificador de Spotify contradictorio se conserva el último dato válido. Los recuentos de fichas consultadas, completadas, pendientes y con discrepancias figuran en el registro de GitHub Actions.

Los carteles e ilustraciones piloto se registran por edición en `src/data/festivalArtwork.ts`. El mosaico de artistas usa dos columnas en pantallas estrechas y cuatro a partir de 680 px. En **Hellfest**, el seguimiento obtiene las referencias de las fotos y los logos de los datos que la propia página del cartel utiliza, contrastando edición, nombre y ficha oficial. También se usa una selección de imágenes publicadas por los festivales (`src/data/officialFestivalPhotos.json`) vinculadas a cada aparición. Las tarjetas y las fichas muestran primero la foto; si falta o falla, el logo oficial y, por último, el rayo de AgendaFest. Studio gestiona la foto y el logo como campos independientes. Las miniaturas cargan solo al entrar en pantalla, y las imágenes bloqueadas no se sustituyen por otra foto.

`src/data/festivalCatalogSeed.json` es la copia inicial generada por `importador/festival-catalog.js`; no se edita a mano. Si existe una edición con agenda en Excel, se sigue mostrando la edición de Excel.

## Ramas y colaboración

AgendaFest sigue el protocolo de colaboración documentado en [AGENTS.md](AGENTS.md) para trabajar de forma indistinta entre ChatGPT, Antigravity u otros asistentes autorizados:

- `develop`: rama compartida de desarrollo.
- `main`: versión estable de producción (no se publica en ella sin autorización expresa).
- Ramas de estado automático (`festival-catalog-state`, `roadburn-monitor-state`): independientes del desarrollo; no deben ejecutarse monitores de producción desde `develop`.

**Trabajo por bloques:** pruebas dirigidas durante el desarrollo; verificación integral al cierre del bloque funcional (local o CI, sin repetirlas sin necesidad). Documentar hitos y decisiones nuevas, no cada intervención. Los controles automáticos de publicación se mantienen.

**Cambio de asistente:** al finalizar, basta con decir «Me paso a ChatGPT» o «Me paso a Antigravity» al asistente actual. Este aplica el procedimiento de traspaso de [AGENTS.md](AGENTS.md), sincroniza los cambios autorizados y comprobados en `develop` y confirma que está listo; el asistente de destino retoma desde GitHub. Nunca implica publicar en producción.

## Publicación

`.github/workflows/verify.yml` ejecuta la auditoría y `npm run verify` en Node 22 al subir a `develop` y en pull requests dirigidas a `main` o `develop`. Solo solicita permisos de lectura, no conserva las credenciales del checkout y no despliega. Los dos monitores solo ejecutan sus trabajos cuando la referencia es `refs/heads/main`, incluso si se solicitan manualmente desde otra rama.

La promoción se prepara mediante una pull request de `develop` a `main`, con verificación satisfactoria y autorización explícita del usuario antes de fusionar. La [regla de protección de producción](https://github.com/joseafd/agendafest/rules/29993023) está activa exclusivamente en `main`: exige pull request, `Verificar AgendaFest` de GitHub Actions y rama actualizada; impide el borrado y el force push y no tiene actores exentos. No exige una segunda cuenta revisora, para permitir el trabajo del propietario; la aprobación explícita del usuario antes de fusionar sigue siendo obligatoria por protocolo.

Cada cambio enviado a `main` activa `.github/workflows/deploy.yml`. El flujo instala las dependencias, audita producción, ejecuta la verificación completa y publica `dist/` en `gh-pages`.

No deben añadirse al repositorio `dist/`, `node_modules/`, archivos `.env`, copias de seguridad ni resultados fallidos de importación.

## Beta privada

[Ensayo de firma Android y archivo para iPhone](docs/BETA_PRIVADA.md) · [Auditoría de las siete fases](docs/AUDITORIA_BETA_20270101.md).

[Preparación de v010 y comprobaciones de Android 0.2.4](docs/PILOTO_V010.md)

## Android de pruebas

Descartar las versiones 0.2.0 y 0.2.1 de Android. Se podían quedar bloqueadas en la pantalla de carga al recuperar la sesión. La versión 0.2.4 se llama **AgendaFest Piloto** y utiliza `com.agendafest.app.piloto`. Puede convivir con la 0.1.0 sin cuentas. La instalación no importa preferencias ni sesiones. Con correo y código se accede a las **cuentas reales del piloto**. Los cambios sincronizados, invitaciones y permisos afectan también a la web. Usar cuentas de ensayo y no compartir códigos.

El generador recupera solo la URL y la clave pública de cliente del recurso de cuentas v009, cuya huella SHA-256 comprueba antes de extraer los valores. Si cambia o desaparece, la compilación se detiene hasta revisar el recurso. No se ejecuta código descargado. La sesión se cifra con una clave de Android Keystore y el puente se configura sin registros. La agenda sin conexión se mantiene en almacenamiento local de la aplicación. La firma de depuración es temporal. Android consulta el estado de la red para informar de la desconexión a la vista web. Una red disponible no garantiza que el servidor responda.

[iPhone 0.2.1 y TestFlight](docs/IOS_TESTFLIGHT.md) utilizan la misma configuración de cuentas y guardan la sesión nativa en Keychain. La variante de simulador de GitHub con prueba automática se descarta al terminar.

El [emulador Android](.github/workflows/android-emulator.yml) ejecuta una prueba instrumental sobre una compilación nueva en un dispositivo virtual desechable API 35. Corta la conexión antes de abrir la aplicación, fuerza dos arranques y comprueba en cada uno el formulario de acceso y el almacén de sesión con datos ficticios. El ensayo de Android comprueba también los cuatro pilares y la persistencia del favorito y del solape de cinco minutos entre Sylosis y Fury. El guion solo se incluye en el paquete de instrumentación. No ejecutar esta prueba sobre un teléfono con datos personales. No inicia sesión en el piloto ni valida el envío de códigos.

En una copia limpia de develop, con Node 22 y las dependencias del archivo de bloqueo instaladas mediante `npm ci`, se puede generar el proyecto temporal con `npm run android:prepare`. Cada ejecución crea una carpeta local independiente `.af-android-*`. La consola muestra dónde abrir el proyecto con Android Studio. La compilación requiere JDK 21 y el SDK de Android 36 con Build Tools 36.0.0. Configura `ANDROID_HOME` para ese SDK.

Para obtener la APK ejecuta `npm audit --omit=dev --audit-level=high` y, si pasa, `npm run android:apk`. La salida se guarda en `android-artifacts/AgendaFest-0.2.4-piloto.apk` con su archivo SHA-256. El flujo independiente de GitHub Actions se ejecuta en develop cuando cambia el generador o su flujo. Comprueba el paquete, la actividad de arranque, la firma y la integridad. Sus archivos caducan a los siete días. Usar solo una ejecución que haya superado también la verificación integral del mismo commit.

La clave de depuración puede cambiar entre ejecutores. Si una actualización instalable requiere desinstalar, se perderán las selecciones locales de esa instalación. Antes de probar una actualización, conservar las preferencias y acordar una firma estable para la beta.

Prueba inicial en dispositivo físico

1. Abrir la aplicación, consultar Karmøygeddon y marcar una banda favorita. Confirmar que no se incorpora automáticamente a la agenda.
2. Añadir una actuación, revisar el solape de Sylosis y Fury, cerrar la aplicación y abrirla en modo avión. Comparar horarios y elecciones con la sesión anterior.
3. Recuperar la conexión, comprobar que se mantiene la selección y revisar los avisos locales con permisos concedidos y denegados. Registrar modelo y versión del sistema.
4. Entrar por código con una cuenta de ensayo. Comparar favoritos y agenda en el navegador. Modificar una selección en modo avión y comprobar su sincronización al volver. No cerrar sesión con cambios pendientes.
5. Con una segunda cuenta de ensayo, comprobar Solo coincidencias, compartir agenda completa, revocar y verificar desde la otra cuenta. Las invitaciones apuntan al piloto web. No se registran enlaces nativos.
6. Cerrar la sesión y comprobar que la siguiente cuenta no recibe datos de la primera. Revisar la restauración de la sesión tras cerrar y abrir el proceso, incluida la renovación tras caducar el acceso.
