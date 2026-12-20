# Enriquecimiento automático de fichas de bandas — propuesta técnica

Fecha: 20 de diciembre de 2026. **Primer bloque A aprobado e implementado en develop en modo propuesta local.** No autoriza activar monitores, ampliar el piloto, conciliar identidades recurrentemente ni publicar.

## Objetivo y alcance

Completar únicamente campos ausentes y correctamente identificados para las seis ediciones activas. La intervención humana se reserva para conflictos relevantes; falta de información no equivale a error ni obliga a introducirla a mano. Los 696 registros auditados son apariciones, no bandas únicas. La auditoría inicial de fuentes no mide la ficha final combinada.

## Reutilizar, no duplicar

- `catalog-artist-profiles.js`: extracción estricta de fichas oficiales de Hellfest y Graspop, cola con antigüedad (45 días si hay perfil, 7 si no), máximo actual de 20 consultas por edición, límite temporal y parada tras fallos. Rellena huecos de los perfiles del catálogo conservando datos publicados.
- `artist-source-contrast.js`: lectores existentes de enlaces de Roadburn y Copenhell con comprobación de URL, título exacto y canonical, aislamiento respecto a navegación y redes del propio festival. Reutilizar las validaciones, sin activar el contraste recurrente ni la conciliación.
- `catalog-copenhell.js`, `catalog-wacken.js`, `officialArtistMedia.mjs`: fotos y hechos ya corroborados, con rutas permitidas.
- `announcedBandProfiles.ts`, `artistDirectory.ts`: presentación con prioridad de Studio, supresión explícita y comprobación de Spotify; no crear un segundo directorio.
- `open-metadata.js` contiene consultas por Spotify a Wikidata/MusicBrainz y selección de vídeos de YouTube del importador antiguo. No conectarlo directamente al seguimiento: SAMPLE puede ocultar ambigüedad, seleccionar la primera relación no prueba unicidad y la clasificación por nombre no basta para atribuir un vídeo. Será una fase independiente si se aprueba después de reforzar la verificación.

## Flujo y política de campos

1. Inventario local de cobertura efectiva incluyendo 696 apariciones, enlazadas únicamente por claves oficiales exactas o identidades verificadas existentes; reproducir la resolución de perfiles de la app. Contar por edición y campo: disponible, ausente, suprimido/bloqueado, conflicto. Separar ausencia de foto de error de carga. No consultar proveedores en este paso.
2. Priorizar género (hasta dos en presentación), país de origen, fotografía/logo verificables, enlaces oficiales. No deducir género de festival, nacionalidad de dominio ni identidad de coincidencia nominal. La información explícita y sin contradicciones en la ficha oficial exacta puede completar su propia aparición. Reutilizar datos de otra aparición solo si la identidad ya está vinculada conforme a las reglas vigentes; nada de nuevas fusiones.
3. Completar solo huecos: conservar valores anteriores válidos, marcadores de supresión y bloqueos Studio; ante dos valores distintos sin equivalencia comprobada, conservar y clasificar conflicto. No convertir una desaparición temporal de un enlace en baja. Ignorar los marcadores heredados inválidos no bloqueados, según PR 14; conservar borrados explícitos. No sustituir automáticamente una foto bloqueada; mantener foto → logo → rayo.
4. Metadatos de procedencia por campo: identificador de edición/aparición, URL oficial exacta, fecha de consulta, campo, valor normalizado, resultado y motivo. Proponer un bloque opcional compatible con datos antiguos en el registro de estado existente, sin crear otra rama, sin escribir en Excel ni Studio. Validar formato y tamaño; datos de terceros tratados como no fiables. No exponer HTML ni credenciales. Mantener último perfil reconocido en caso de fallo, no guardar un candidato como dato verificado.
5. Noticias y altas/bajas: completar un dato no es un anuncio de banda, ni cambia calendario, favoritos o identificadores. No generar avisos. Proceso idempotente, con límites y caché/fecha de consulta por fuente, cola incremental; evitar reconsulta innecesaria y detener ante fallos repetidos.
6. Biografía: inicialmente mantener la registrada y ausente si no existe. No copiar textos promocionales completos ni inventar contenido. En una segunda fase separada, proponer resúmenes propios de hechos contrastados y registrar procedencia/licencia cuando corresponda, con revisión solo de casos ambiguos. Para medios, reutilizar enlaces permitidos/documentados y no descargar fotos de terceros sin comprobar permiso.

## Secuencia de implementación propuesta

**A. Primer bloque recomendado:** inventario de cobertura combinada y adaptador de Copenhell (61 apariciones). Reutilizar la estructura del catálogo y el lector oficial, validar fixtures de páginas representativas; si el país o género no constan explícitamente, no inventarlos. Prueba simulada/local, sin red ni ejecución de monitores reales; generar primero informe de candidatos y resultados por campo con entradas de prueba. No tocar el workflow ni activar nuevas consultas.

**B. Roadburn** (51): reutilizar el lector de enlaces; su feed y cliente actuales no transportan perfiles, así que haría falta evolución opcional compatible y pruebas de lectura de estados anteriores. Aplazar hasta validar PR 12 en ejecución programada real y aprobar el cambio.

**C. Wacken y Resurrection**: conservar el perfil actual y usar únicamente fuentes oficiales inequívocas. Wacken depende de recuperar su consulta principal; no buscar alternativas por nombre. En Resu, una noticia común de cartel identifica la aparición pero no valida datos biográficos: exigir una ficha o referencia específica confirmada. Hellfest y Graspop ya obtienen género/país; priorizar ausencias puntuales y respetar los límites existentes.

**D. Fuentes abiertas y biografías**, si siguen faltando datos: valorar MusicBrainz/Wikidata solo con identificadores inequívocos y corroboración de la propia aparición, sin coincidencias ambiguas, y condiciones de uso y límites comprobados. No activar búsquedas genéricas ni confiar automáticamente en resultados múltiples.

## Uso del primer bloque (sin red)

Desde la raíz, con dependencias de desarrollo e importador instaladas y copias guardadas de los estados:

```bash
node tools/review-artist-coverage.mjs catalogo.json roadburn.json 2026-12-20
```

El cuarto argumento opcional es el fichero JSON local `[{ "url": "URL exacta del cartel Copenhell guardado", "html": "HTML de la ficha" }]`. La fecha es la revisión, no una fecha de descarga verificada. El informe se emite por stdout; no consulta Internet, no aplica propuestas, no escribe las ramas de estado. El lector de hechos de género/país se limita a etiquetas explícitas de un listado de definiciones de la ficha, probado con HTML sintético, pendiente de comprobar con muestras oficiales reales. Los candidatos y los motivos de retención son propuestas, no datos publicados. Métricas de cobertura calculadas con el mismo resolvedor de ficha (no prueba de carga de enlaces o imágenes).

## Segundo bloque: descripciones oficiales (propuesta local)

El contraste de ocho fichas reales mostró género N/A, ausencia de país estructurado y texto descriptivo. La inspección del DOM de [Brutus](https://copenhell.dk/artist/brutus-2/) confirmó `main > article`, cabecera y canonical, tres párrafos en `.wysiwyg` y ningún `dt`.

El mismo comando local admite los HTML como antes. El nuevo lector solo analiza el bloque narrativo único de una ficha exacta corroborada. Extrae nacionalidad expresamente ligada al nombre, estilos en listas explícitas de un vocabulario acotado y año de fundación inequívoco. Se abstiene en los estilos desconocidos o más de dos, los hechos contradictorios y las menciones incidentales. La biografía propuesta usa una plantilla española con dos o más hechos; registra campo, índice de párrafo y regla, sin reproducir el texto editorial de origen. No se emplean modelos generativos ni llamadas externas; el enfoque determinista limita la cobertura pero reduce coste y errores.

El informe etiqueta las nuevas propuestas narrativas como `candidate-review`; distingue bloqueos, conflictos y datos anteriores y usa las equivalencias existentes del usuario. La descripción nunca se añade al catálogo ni a Studio desde esta herramienta. No se confunde una prueba con HTML mínimo reconstruido con una ejecución sobre HTML original. La automatización de consulta y la aplicación de propuestas siguen pendientes de aprobación explícita.

## Tercer bloque: contraste de fuentes abiertas (simulación aprobada)

Se incorpora `reviewOpenMetadata` a `open-metadata.js`, mediante un adaptador aislado del flujo antiguo. No usa su selección por nombre ni SAMPLE, no se conecta a APIs, no escribe caché ni datos. El comando existente admite en cada entrada del manifiesto una propiedad opcional `openMetadata`:

- `musicbrainz`: lista de cero o un objeto artista de respuesta MusicBrainz (id, type Group, relations URL, country, genres, life-span).
- `wikidata`: lista de cero o una entidad con id y claims (P2003, P2013, P2002, P7085, P495, P136, P571, P2031, P434, P1902).
- `wikidataLabels`: mapa opcional de entidades de género consultadas por QID, con id coincidente y labels.en.value. Los vocabularios de país y género son acotados, no un catálogo universal.

Se exige HTML oficial validado y referencia exacta a una única ficha existente (no se crean vínculos), al menos dos redes diferentes coincidentes por proveedor, sin conflictos de Spotify, identificadores cruzados o cuentas compartidas en el directorio. La corroboración es evidencia para revisión, no prueba de independencia entre proveedores, ni convierte Spotify heredado en verificado. Se detiene ante resultados múltiples o inválidos. Si todos los campos efectivos ya existen o están protegidos no se procesan fuentes externas. Se conservan datos previos y fuente oficial, no se eligen dos estilos arbitrarios de una lista mayor. Una fecha de inicio de actividad no establece por sí sola el año de formación; si discrepa de la fecha de creación se retiene el resultado para revisar.

El informe opcional `openMetadata` incluye identificadores, enlaces, evidencias por campo, valores discrepantes y estados. Las biografías son frases propias; una contradicción externa puede retener una propuesta narrativa local, nunca promoverla. Las propuestas quedan sin aplicar. La simulación se limita a país, género y biografía; las redes son evidencia de identidad, no nuevas propuestas de enlaces, y no incluye vídeos ni fotos. Adquisición de respuestas originales, selección incremental y caché por identificador con límites de consulta, condiciones de uso y validación de cobertura siguen pendientes; no activar búsquedas ni monitores.

Pruebas: 16/16 del importador, incluidas las cuatro anteriores. CLI en copias guardadas (696 apariciones) con HTML mínimo y entidad Wikidata reconstruidos a partir de evidencias públicas de Brutus, no descargas API originales: dos perfiles sociales coincidentes, país disponible, género y fechas discrepantes, biografía retenida. No se consultó MusicBrainz en directo. Sin cambios de catálogo ni producción.

## Aceptación y métricas

- 100 % de valores aplicados vinculados a una fuente oficial exacta y con procedencia registrada; cero escrituras en bloqueados/suprimidos, cero fusiones y cero cambios en actuaciones o altas.
- Pruebas: ficha exacta, nombre/canonical incorrecto, enlace del festival en vez de banda, múltiples valores, fuente no accesible, campo ausente, bloqueo y borrado, marcador 124, repetición sin duplicados, lectura retrocompatible y límite de dos géneros vigente.
- Indicadores por edición y campo: cobertura inicial/final combinada, candidatos aceptados/retenidos, conflictos, fuentes no accesibles, consultas y duración, sin objetivos porcentuales inventados antes de medir. La mejora debe demostrarse con registros reales autorizados; no considerar éxito un valor meramente no vacío.
- Cierre funcional: pruebas dirigidas, CI integral de develop, revisión del informe y autorización expresa de publicación por PR. Activación de consultas adicionales y promoción de alcance requieren aprobación; mantener PR 12/13 y monitores vigentes sin interferencias mientras esperan validación.
