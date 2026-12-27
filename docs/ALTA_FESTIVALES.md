# Alta y revisión de festivales

## Preparar el anuncio para la app

Después de guardar en Studio, verifica que el enlace es público, pertenece al organizador y acredita esa edición. Pulsa «Preparar ficha para AgendaFest» y confirma los datos. Se actualiza el archivo de anuncios revisados del proyecto para el siguiente despliegue autorizado. Guardar un avance por sí solo no lo incorpora a la app. Cada nueva revisión requiere repetir la preparación si debe llegar al catálogo.

Se incluyen el nombre, año y enlace, además de la localidad, fechas de inicio y fin confirmadas, bandas y distribución disponible. Los adjuntos, notas internas y horas parciales no se publican por esta vía. Mantén el identificador de festival y año para conservar el seguimiento. Los programas definitivos se incorporan por Excel.

## Guardar y continuar una edición

1. En el asistente selecciona «Nueva edición», indica el enlace oficial y pulsa «Analizar fuente». Si solo tienes el anuncio, puedes «Abrir sin extracción» y escribir el nombre y año. Deja vacíos los datos desconocidos.
2. Pulsa «Guardar avance en Studio». El programa se guarda en este equipo, en importador/drafts, separado de los archivos temporales, de Excel y de la web pública. Cancelar la revisión no elimina el último avance guardado.
3. Para continuar, selecciona la edición y ábrela sin extracción o cambia el enlace y analiza otra fuente. Revisa los cambios propuestos. Puedes añadir actuaciones independientes, actualizar los datos de programación de una fila concreta o ignorar una propuesta. La omisión de una banda no equivale a cancelación. Los adjuntos nuevos sustituyen a los del mismo tipo. Si cambian las imágenes de horarios, aporta el juego completo.
4. Guarda el avance tras revisar los campos. Cuando esté completo, actualiza la comparación, revísala y confirma por separado la escritura en Excel. Usa la fecha oficial de la jornada aunque el concierto termine después de medianoche.

## Alcance vigente y continuidad (27/12/2026)

Studio se utiliza para el alta inicial y para resolver excepciones, no para repetir manualmente cada actualización ordinaria. La fuente puede ser la web oficial, una cuenta/página oficial de RRSS, la plataforma oficial de entradas o documentación del organizador cuando no exista web propia. Las tres últimas modalidades requieren verificar qué acceso y extracción están realmente disponibles; no se presupone que cualquier red o plataforma sea legible por el sistema. No saltar restricciones de acceso. La actualización futura de una edición debe consumir datos oficiales verificados y conservar la última copia válida, las selecciones y los campos protegidos. El seguimiento actual es selectivo, no universal.

Hay dos flujos separados hasta aprobar su unificación:

- **Catálogo automático · Alta por URL:** consulta y revisión de la edición, cartel/programación, fotografías Spotify, identidades, BIO, noticias y calidad. Los lectores de revisión de Rock Imperium y texto visible (Karmøygeddon) no pueden publicar esas consultas. La lectura genérica anterior exigía JSON-LD; se añade un lector prudente de fechas ordinales visibles en inglés, página práctica y horarios diarios con cruces de medianoche. Falta validar en vivo ese lector con Karmøygeddon, no confundirlo con el otro asistente.
- **Asistente de Alta Semiautomática:** entrada por URL sin valor prefijado; cartel, logo, mapa, horarios y aftermovie en apartado manual opcional plegado con contador de selección. La importación obtiene una propuesta que debe revisarse y compararse con Excel antes de confirmar. Por la restricción actual de la API, los archivos manuales se aportan antes de iniciar el procesamiento; poder completarlos tras descubrir la carencia es una mejora pendiente, no implementada.

**Criterios operativos actuales (decisiones 50–59):** Spotify es la primera fuente de foto; una coincidencia nominal única válida acepta la propuesta visual, no acredita identidad. Si varias fotos, elegir y poder rectificar; si falta foto, aportar cuenta Spotify o imagen HTTPS, incluso una sustitución explícita de foto protegida donde esté permitido, manteniendo el bloqueo. Una cuenta social artística exacta y exclusiva sin contradicción basta para confirmar identidad; admitir alias contrastados. Mostrar por defecto las excepciones reales y no reiniciar filtro al resolverlas; alta nueva no es incidencia. Comparación previa/actual campo a campo (foto, BIO, enlaces, redes, origen y género), elección y edición con CONFIRMAR/NO CONFIRMAR, sin motivo textual obligatorio; guardado explícito, sin fusionar por nombre. Reconocer equivalencias de idioma, acentos y capitalización sin sobrescribir meras variantes ni acreditar identidad por ello. El marcador TikTok `124` se descarta como dato heredado inválido, no como una identidad conflictiva. La BIO válida del directorio se reutiliza; para carencias, orden de fuentes web oficial, Wikipedia, texto oficial del festival y redacción asistida por IA basada en hechos contrastados, uno o dos párrafos, español, común al artista (no a la edición) y sin exigir año de formación. Mantener noticias oficiales hasta tres y recursos como comprobados/pendientes/no disponibles según evidencia real.

**Pruebas reales:** Rock Imperium 33/33 fichas locales con fotos, BIO, origen, género y enlaces Spotify, tres noticias y cero incidencias en revisión offline; usuario confirmó «todo OK», 23 imágenes verificadas independientemente y diez no verificables en conexión del agente, no certificadas como rotas. Karmøygeddon: 41 actuaciones, dos escenarios y horarios oficiales; captura del Asistente semiautomático en `PENDIENTE_REVISION`, RRSS y vídeo 41/41 según logs del usuario. Aún no se acredita alta confirmada ni carga de las fotografías/recursos; completar el procedimiento y validar solapamientos, no duplicar el festival en las dos vías. El directorio local conserva cambios todavía no sincronizados (ver [ESTADO.md](ESTADO.md)).

## Pantalla de revisión por excepciones (27/12/2026)

**Ajuste tras la revisión del usuario:** se elimina la selección conjunta obligatoria. Una foto con cuenta Spotify única y exacta, miniatura válida y sin bloqueo/conflicto/ID compartido se acepta automáticamente como foto propuesta en Studio; si varias cuentas coinciden, se puede elegir la adecuada y cambiar la elección. La aceptación de la imagen no acredita la identidad del artista; no se modifica el informe de ID acreditados del servidor. La pantalla separa las altas nuevas, que no son incidencias, de las posibles fichas previas. En Comprobar y completar ficha se lee el registro existente por ID, se comparan los datos actuales y propuestos en dos columnas y se ofrece CONFIRMAR / NO CONFIRMAR, sin exigir un motivo de texto (decisiones 55–56). Solo el guardado explícito persiste el vínculo y los campos elegidos mediante el escritor revisionado; no se guardan automáticamente los datos ni las fotos propuestas. Las tarjetas administrativas ya no muestran fechas/escenarios de actuación. Las elecciones no guardadas se mantienen durante la consulta, sin saltar de filtro; pueden reiniciarse al consultar otra vez o recargar. Las fotos e identidades guardadas se conservan en consultas posteriores si la fuente vinculada es exacta y la cuenta es exclusiva, sin acreditar una identidad por mera coincidencia de nombre.

Alta por URL presenta cuatro bloques: datos y recursos de edición (estado comprobado/pendiente y métricas), bandas y fotografías en cuadrícula, novedades oficiales e incidencias de foto, identidad y calidad. El informe técnico completo permanece desplegable; las cifras de campos en la fuente no equivalen a los datos del directorio. La vista inicial prioriza las excepciones reales; el filtro permite mostrar todas las bandas o un subconjunto de fotografías aceptadas, ambiguas, sin foto, pendientes o identidades por comprobar. Las miniaturas conservan el encuadre y enlace a Spotify, y se muestran alternativas válidas cuando no hay una foto acreditada disponible.

## Contraste de cuentas oficiales en la revisión de Studio

Cuando la aparición ya tiene una web oficial recogida en los datos, Studio intenta leer su HTML estático (hasta 12 dominios propios, 4 consultas paralelas y sin iniciar nuevas consultas tras 30 segundos). Exige identificación exacta en título o encabezado y acepta exclusivamente enlaces directos a artistas Spotify; no descarga música, no sigue enlaces salientes y no adivina dominios. La cuenta se acredita solo si un único ID de la web figura entre los resultados Spotify con nombre exacto, dentro del mismo presupuesto de consultas que las fotografías. Se mantienen los bloqueos, conflictos y ambigüedades. Un ID acreditado por web no garantiza que exista una ficha previa: solo se propone vincularla al directorio si el ID coincide o una única ficha histórica de Hellfest/Graspop corrobora la misma web/cuenta (máximo seis consultas adicionales a esas fichas, sin más consultas Spotify). Una cuenta sin imagen aporta enlace musical, no foto. Los resultados son temporales; esta comprobación no se ejecuta en monitores ni publica datos. Las webs dinámicas, inaccesibles, no registradas o no inequívocas quedan para revisión, no son ausencia confirmada de artista o fotografía.

El alta no termina al leer el cartel. Debe comprobarse qué información recibe realmente el asistente en la plantilla común, con datos fechados y evidencia oficial. Una carencia deja la ficha en revisión; un dato no publicado no se inventa. No activar monitores ni promocionar a producción por realizar la auditoría.

## Control integrado de Studio (24/12/2026)

En **Catálogo automático – Alta por URL**, una consulta muestra las fechas y el lugar contrastados, recuento del cartel, cobertura de los campos de banda obtenidos de la fuente (país, género, biografía, enlace musical, web, vídeo, día y escenario), lista de apariciones pendientes por campo, y estado de los recursos de edición (cartel, logo, entradas, aftermovie, recinto e histórico). El informe no confunde lo no consultado con lo inexistente ni sustituye la auditoría de la ficha efectiva: no hay todavía un lector universal de todos esos recursos ni de los carteles de cualquier festival nuevo. No se inventan horarios ni datos ausentes.

La consulta recupera hasta tres noticias del archivo oficial, con fecha cuando esté disponible, distinguiendo resultado completo, parcial, archivo no identificado y error. Se muestran los enlaces de las noticias y del archivo; una fuente que falla no bloquea la inspección del cartel o de Spotify. En la app, una revisión manual más reciente y al menos igual de completa prevalece sobre una copia automática antigua; una revisión manual con tres noticias tampoco se pierde por una respuesta parcial. Con igual fecha y cobertura se mantiene la prioridad automática.

El presupuesto de 25 consultas de diagnóstico queda sustituido en Studio por una consulta por aparición como máximo (tope de 600 por revisión, 180 s antes de iniciar más peticiones), sin duplicar identidades ni búsquedas nominales dentro de la edición. Caché efímera en memoria: 15 minutos, máximo cuatro ediciones; no guarda credenciales ni datos de Spotify en archivos. Si se alcanza el tope de tiempo o se interrumpe por error de acceso/red/429, se distinguen los pendientes; una nueva consulta dentro de la vigencia reutiliza los resultados válidos. Las miniaturas por ID acreditado se muestran sin recorte y con enlace al perfil Spotify; las coincidencias nominales siguen siendo propuestas de revisión, no asociaciones automáticas. La ausencia de Spotify no impide comprobar los demás campos. No hay persistencia ni incorporación automática a la app pública, ni descarga de fotografías.

### Auditoría de completitud del catálogo guardado

Los datos siguientes proceden de las 939 apariciones guardadas (23/12, consulta de auditoría 24/12), no de una nueva lectura de todos los archivos oficiales. Incluyen los dos pilotos de revisión. Noticias: ocho ediciones tienen tres; Z! Live tiene dos anuncios comprobados y Alcatraz uno, sin archivo fechado localizado. La web oficial de Rock Imperium mantiene sus tres últimas noticias (22/12, 01/12, 26/11); la [portada de Z! Live](https://zliverock.com/) anuncia compra a plazos y enlaza su venta oficial, sin fecha; la [portada de Alcatraz](https://www.alcatraz.be/en/) anuncia entradas por día y no muestra un archivo fechado. No se rellenan los huecos con noticias de terceros ni se datan anuncios sin fecha.

| Campo de banda | Pendientes de 939 |
|---|---:|
| Foto (con lote de revisión provisional) | 36 |
| País | 255 |
| Género | 341 |
| Enlace musical | 290 |
| Biografía | 878 |
| Vídeo | 388 |
| Web | 708 |

País, género y enlace musical son los siguientes huecos relevantes; no convertir la biografía exhaustiva en bloqueo del alta. Especialmente: género en Copenhell (59), Wacken (90), Leyendas (52), Resurrection (67) y Roadburn (48). El informe detecta carencias, no acredita ausencia en las fuentes. La auditoría usa el mismo selector de noticias de la app y añade una tabla de campos por edición. Verificación integral local satisfactoria (`npm run verify`, 225 pruebas UI, una opcional omitida; 53 catálogo importador, build y bundle); auditoría 6/6 con snapshots y 161/161 propuestas admitidas. La consulta real completa y la revisión visual de Studio en Windows siguen pendientes. No se guardan ni publican las propuestas de Spotify ni se ejecutan monitores.

### Control preventivo de calidad (25/12/2026)

Alta por URL incorpora un informe por aparición y campo en «Completitud de la consulta de alta». Distingue problemas de la fuente y del directorio realmente vinculado; nunca usa una ficha candidata por nombre para rellenar datos. Los recuentos agrupan por el problema de mayor gravedad, mientras que los detalles muestran todas las incidencias, incluso cuando una aparición tiene varias. «Sin alertas» no significa que la ficha esté acreditada.

- **Error:** placeholder 124, enlace cuyo formato no admite AgendaFest, Spotify compartido entre identidades, texto inequívocamente ajeno o huella de una biografía ya descartada en la [auditoría de metadatos](AUDITORIA_METADATOS_20261225.md). Las huellas se limitan a los nombres correspondientes y no reproducen el texto rechazado.
- **Advertencia:** posible truncación, sujeto inicial que coincide con otra banda del directorio, biografía repetida o foto compartida. Requiere contraste humano, no autoriza una fusión.
- **Pendiente:** falta de origen, género, biografía, foto o Spotify; se indica la ausencia protegida si corresponde. No se exige longitud mínima en este control.

El editor muestra las incidencias y rechaza introducir o marcar como verificado un campo con error. No impide corregir otro campo de una ficha antigua con incidencias ni modifica automáticamente los campos protegidos. La importación tradicional con Excel presenta las incidencias en su comparación, permite editar o vaciar los valores propuestos y vuelve a comprobarlos en el servidor antes de guardar. Detecta además ID Spotify repetido en nombres distintos del cartel (no penaliza las actuaciones repetidas de una misma banda) e ID incoherente con su URL. No altera el Excel existente por vaciar una propuesta; el mecanismo de comparación y persistencia conserva el dato anterior según sus reglas. El control de alta por URL es de solo lectura y no bloquea la incorporación del cartel por datos complementarios pendientes.

Control determinista, sin consultas ni costes externos añadidos. No comprueba que una URL siga activa, ni si una foto representa realmente a los músicos, ni valida por sí solo todos los hechos de una biografía. No modifica los lectores automáticos de catálogo ni activa monitores. La importación tradicional conserva su criterio histórico de completitud en el Excel, independiente de este control preventivo. Pendiente comprobación visual del flujo real en Studio.

## Control de alta

1. Identidad de festival y edición, fecha, municipio, recinto y fuentes oficiales. Cartel, logotipo, enlace de entradas, aftermovie anterior (clip de 10 s sin audio si existe una fuente autorizada; si no, logotipo). Recinto: información práctica y plano de esa edición, si existe. Histórico: ediciones incorporadas o enlace oficial, sin crear ediciones ficticias.
2. Line-up: contrastar el recuento y cada aparición (nombre + fuente de artista o anuncio). Revisar día, escenario y horas por separado; solamente conservar los publicados. No confundir una asignación de día con un horario.
3. Banda: país, géneros, biografía, foto, logo, vídeo y enlaces oficiales cuando se verifican. La cuadrícula selecciona miniatura/foto disponible, luego otras fotos válidas, logotipo y finalmente icono. No usar una creatividad de festival como identidad canónica ni saltar bloqueos de Studio. Mantener carga diferida y datos locales generados intactos.
4. Novedades: tres últimas noticias oficiales disponibles, en orden reciente, con enlaces, fecha si está publicada y miniatura si está comprobada. Si no se localiza archivo fechado, mostrar únicamente anuncios oficiales verificados y explicarlo; nunca inventar tres noticias. La fecha de revisión manual no es la de publicación.
5. Distinguir cobertura comprobada, faltante por completar y publicación aún no confirmada. Antes de dar por cerrada el alta: revisión visual escritorio/móvil, apertura de fotos y enlaces, favoritos y selección personal, vistas de ediciones actuales, históricas y nueva de prueba. Aislar excepciones en lugar de exigir metadatos imposibles.

## Fotografías de Spotify (24/12/2026, revisión local)

**Evolución del control en Studio (26/12/2026).** La consulta muestra cobertura actual (URL alternativa válida, no descarga comprobada), propuestas nuevas por ID acreditado y candidatas por nombre de forma excluyente. No contabiliza placeholders ni URLs no válidas; distingue bloqueos, conflictos y consultas pendientes. El filtro por defecto muestra solo propuestas y excepciones, y permite ver el conjunto completo; las candidatas nominales presentan una miniatura y enlace al artista en Spotify, nunca se asocian automáticamente. Si no está configurado Spotify, la comprobación de las fotos existentes continúa sin peticiones externas. La vista es temporal y no otorga autorización de uso público.

**Prueba de alta real local: Rock Imperium 2027.** Alta por URL con `https://www.rockimperiumfestival.es/es/`. El lector de revisión contrasta el anuncio de fechas/recinto y la imagen oficial de la promotora con el SHA-256 de la descarga oficial revisada el 27/12/2026 (853 × 1216), contrastada visualmente con el original del archivo personal (1638 × 2048). Si los bytes no coinciden, no reutiliza la distribución: informa del hash observado para revisión. Si coinciden, recupera las 33 apariciones revisadas y sus días (4/10/10/9), sin añadir escenarios u horas y sin dar de alta fichas. El informe de noticias se obtiene del lector existente; una lectura parcial no equivale a ausencia. El piloto no puede publicar ni activar seguimiento desde la consulta. Diagnóstico de solo lectura con el mismo flujo: `node importador/review-intake.cjs https://www.rockimperiumfestival.es/es/` desde la raíz; solo imprime recuentos, no tokens ni URLs de fotos. El replay local con el original y HTML simulado pasó, pero ENOTFOUND impide la consulta real en el entorno del asistente. La primera consulta real de Windows confirmó el anuncio pero detectó una huella distinta; se descargó el cartel oficial y se cotejaron las 33 bandas y sus días (4/10/10/9), sin cambios. La nueva huella es `38b778e61314c02809181c91127b6dc6d69cba8708ebbdca85be921e16131762`. Validar en Windows la repetición de la consulta, el resultado de Spotify y la pantalla de Studio antes de dar el procedimiento por terminado.

**Resultado de la consulta real (27/12/2026).** 33 actuaciones, Spotify configurado y 33 consultas completadas: 26 propuestas fotográficas por nombre (no acreditadas), 3 ambiguas y 4 sin resultado fotográfico; 18 identidades por revisar, 15 sin correspondencia y 33 fichas pendientes de calidad. Noticias inicialmente no disponibles. Con el HTML descargado del [archivo oficial](https://www.rockimperiumfestival.es/es/category/noticias/), se identifica la estructura WordPress sin `main`, la fecha explícita y las miniaturas `1x`; el lector específico recupera las tres noticias (22/12, 01/12, 26/11) con imagen, ordenadas por fecha. Replay de HTML y JPEG auténticos (anuncio simulado) y 36/36 pruebas dirigidas. Sin repetir Spotify ni dar de alta fichas; pendiente comprobar noticias en directo y Studio visualmente.

**Identidad y mínimos (27/12/2026).** Studio reutiliza un ID Spotify ya acreditado si la ficha oficial contiene dos cuentas artísticas de plataformas distintas coincidentes y únicas, sin contradicción ni bloqueo de identidad; no utiliza el nombre como prueba. El resultado nominal señala el ID ya acreditado en el directorio, pero sigue siendo candidato. Se documentan seis casos específicos del cartel Rock Imperium contrastados en fuentes oficiales: Marilyn Manson (tres álbumes coincidentes con Graspop), Igorrr (Gautier Serre y álbum en web propia), Cryptopsy (Flo Mounier y álbum con Season of Mist; género/origen corroborados en Hellfest), Overkill (Bobby Ellsworth y D. D. Verni en Hellfest), Calva Louise (integrantes y álbum en web propia), Helloween (gira oficial 4/7 Cartagena). Se exige la aparición y día exactos, el ID interno y Spotify ya acreditados y la referencia anterior; no se modifica el directorio. La revisión de calidad se ejecuta tras Spotify y muestra los cuatro mínimos prioritarios (identidad de directorio, foto/logo disponible o propuesta por ID, género, enlace musical); la biografía y el origen son complementarios, sin ocultar alertas. Replay sin Spotify: 6 acreditadas/12 por revisar/15 sin correspondencia; 5 fotos alternativas, 6 fotos/logos, 33 géneros, 8 enlaces musicales y 6 con los cuatro mínimos. 54 pruebas dirigidas superadas. Pendiente validación real y visual, sin persistencia ni publicación.

Prioridad acordada: foto de Spotify del artista acreditado, foto existente de fuente oficial, logotipo e icono. La foto y su miniatura proceden del mismo perfil. Las fotos bloqueadas o explícitamente suprimidas en Studio siempre prevalecen. El cartel sigue siendo la fuente de las apariciones y no se modifica ninguna identidad por coincidencia de nombre.

En Studio (`npm run import-ui`), **Catálogo automático - Alta por URL** consulta Spotify después de comprobar el cartel. Reutiliza el ID verificado de la ficha vinculada y los enlaces de Spotify explícitos en el cartel/ficha oficial. El módulo `catalog-spotify-photos.js` selecciona tamaños, conserva las alternativas, evita llamadas duplicadas en el lote y detiene las consultas ante error de acceso o límite. Presupuesto histórico de la primera revisión (sustituido por el control integrado anterior): hasta 25 peticiones de artista/búsqueda y 45 s antes de iniciar nuevas peticiones; las consultas oficiales del cartel son independientes. Una búsqueda nominal prioriza las apariciones sin foto alternativa y solo propone enlaces de revisión, nunca selecciona automáticamente una foto ni fusiona identidades. El detalle de la vista previa distingue foto disponible por ID, coincidencia única con foto, varias coincidencias, coincidencia sin foto, sin coincidencia exacta y consulta pendiente o fallida. No se interpreta un presupuesto agotado como ausencia de fotografía. El fallo de Spotify no impide revisar el alta.

La prueba real ejecutada por el usuario el 24/12 obtuvo HTTP 200 para autenticación y para cinco IDs contrastados: Arch Enemy, Converge, Cryptopsy, Angelus Apatrida y A.A. Williams; tres imágenes devueltas por perfil. La prueba **no** acredita cobertura general ni permiso de uso público. La propuesta queda en memoria, no se escribe en Excel, directorio o catálogo, no se muestra aún en la app y no se transmite a GitHub al efectuar un alta. El siguiente paso es una revisión local de cobertura/incorporación, antes de habilitar persistencia o automatización pública, con la [modalidad de acceso](https://developer.spotify.com/blog/2026-12-08-updates-to-spotify-for-developers) y [atribución](https://developer.spotify.com/personal/documentation/web-api/reference/get-an-artist?library=true) verificadas. No se modifican los workflows ni se activan monitores.

### Resultado de la recuperación real (24/12/2026)

Lote ejecutado en el Windows del usuario sobre los diez carteles auditados, incluidas las dos ediciones de revisión: 793 peticiones, sin error ni diferidas. 210/939 apariciones con foto por ID acreditado, 665 con candidato nominal con foto (532 únicos entre los resultados devueltos y 133 con varios resultados), 55 sin candidato exacto, 1 candidato sin foto, 3 conflictos y 5 apariciones protegidas. La búsqueda limitada no demuestra unicidad global en Spotify. No se asignaron fotos ni se unieron identidades.

Contraste con los 197 huecos de la auditoría efectiva (misma copia de cartel y directorio):

| Edición | Sin foto previa | Candidato único con foto | Varios candidatos (alguno con foto) | Sin candidato fotográfico | Protegidas |
|---|---:|---:|---:|---:|---:|
| Leyendas del Rock | 53 | 36 | 14 | 3 | 0 |
| Resurrection Fest | 59 | 44 | 9 | 6 | 0 |
| Roadburn | 35 | 22 | 3 | 10 | 0 |
| Z! Live | 21 | 12 | 7 | 2 | 0 |
| Rock Imperium | 25 | 18 | 3 | 4 | 0 |
| Copenhell | 1 | 1 | 0 | 0 | 0 |
| Graspop | 1 | 0 | 0 | 0 | 1 |
| Hellfest | 2 | 0 | 0 | 1 | 1 |
| Wacken | 0 | 0 | 0 | 0 | 0 |
| Alcatraz | 0 | 0 | 0 | 0 | 0 |
| Total | 197 | 133 | 36 | 26 | 2 |

Los 210 candidatos por ID acreditado ya tenían algún candidato de imagen previo: aportan una fuente homogénea, no nuevos huecos cubiertos. Si los 133 candidatos únicos son correctos, la cobertura potencial es 875/939 (93,2 %); con los otros 36 resueltos, 911/939 (97,0 %). Los dos huecos protegidos son las apariciones de Converge en Graspop y Hellfest; el marcador VERY SPECIAL GUEST no es una identidad confirmada. La búsqueda exacta no encuentra algunas variantes de nombre o actuaciones conjuntas, sin que eso pruebe que no existen en Spotify. No se han cargado ni comprobado visualmente todas las imágenes. Verificación del contraste: 6/6 pruebas dirigidas, sin cambio funcional. Informes y caché temporal en `importador/temp/` (ignorados por Git), sin credenciales ni datos de Spotify en el repositorio. La incorporación requiere validar las propuestas, mantener los bloqueos y confirmar la modalidad de uso público y la atribución.

### Cobertura de la cuadrícula con el lote local (24/12/2026)

El usuario confirma que al abrir el enlace de revisión ve más fotografías en Leyendas. Nuevo contraste reproducible con el mismo resolver de la cuadrícula: 133/133 candidatas admitidas, sin reemplazar ninguna de las 742 fotos previas. En modo local, la cabecera de Bandas indica el recuento de la edición completa, independientemente de filtro, búsqueda y paginación.

| Edición | Apariciones | Fotos previas | Candidatas nuevas | Disponibles en datos | Sin foto |
|---|---:|---:|---:|---:|---:|
| Leyendas del Rock | 60 | 7 | 36 | 43 | 17 |
| Resurrection Fest | 72 | 13 | 44 | 57 | 15 |
| Roadburn | 51 | 16 | 22 | 38 | 13 |
| Z! Live | 30 | 9 | 12 | 21 | 9 |
| Rock Imperium | 33 | 8 | 18 | 26 | 7 |
| Copenhell | 61 | 60 | 1 | 61 | 0 |
| Graspop | 110 | 109 | 0 | 109 | 1 |
| Hellfest | 307 | 305 | 0 | 305 | 2 |
| Wacken | 95 | 95 | 0 | 95 | 0 |
| Alcatraz | 120 | 120 | 0 | 120 | 0 |
| **Total** | **939** | **742** | **133** | **875** | **64** |

Los 64 huecos incluyen 36 con varias candidaturas, 26 sin candidato fotográfico y 2 protegidos. El informe separa disponibilidad de URL, identidad validada y carga efectiva de imagen. No se ha comprobado la carga real de todas las imágenes en el navegador; el usuario solo ha confirmado visualmente la mejora de Leyendas. No se publican datos ni se afirman identidades por coincidencia nominal. Spotify exige enlace y atribución junto con sus imágenes sin alterar y distingue acceso personal de acceso para producto público; no se presume la autorización de este último. [Referencia de artista](https://developer.spotify.com/personal/documentation/web-api/reference/get-an-artist?library=true) y [modalidades](https://developer.spotify.com/).

## Informe reutilizable sin escritura ni red

**Revisión visual local de candidatos:** las 133 propuestas únicas que cubren huecos se preparan en `importador/temp/spotify-photo-review.json`, fuera de Git y con 24 h de vigencia desde la recuperación. Ejecutar `npm run dev -- --port 5174 --strictPort` y abrir `http://localhost:5174/?pilotos2027=1&spotifyReview=1`. En Bandas, cada foto provisional lleva atribución/enlace a Spotify y el aviso «foto por revisar»; se conserva el encuadre original y se separan los controles de favoritos/agenda de la imagen. Solo se muestra si coincide la edición y la fuente exacta y sigue sin foto, sin bloqueos o contradicciones. La ficha utiliza la resolución mayor del mismo candidato. No se cambia ninguno de los datos publicados. Los 133 registros se contrastaron con el directorio y los carteles guardados, y el endpoint local devolvió HTTP 200; falta verificar la carga visual en el navegador del usuario. La URL normal del proyecto no activa este modo. El archivo temporal no se empaqueta ni se sube; si caduca debe renovarse la revisión.

`auditFestivalIntake` y `auditAnnouncedIntake` en `src/services/festivalIntakeAudit.ts` utilizan el mismo directorio y resolución de fotografía de la cuadrícula. Devuelven recuentos, listas de campos pendientes y una cola `review` con los mínimos que requieren revisión (cartel, logo, entradas, recinto, novedades, imagen/logo, género y enlace musical). Biografía, foto, vídeo, web, fechas y escenarios se contabilizan aparte; la ausencia de horarios no impide mostrar un cartel confirmado. No acredita que una URL cargue, que el cartel sea exhaustivo ni que una ausencia equivalga a falta de publicación. `npm run audit:intake` audita los dos pilotos de revisión; admite además sendas copias locales de los JSON de estado de catálogo y Roadburn, sin ejecutar monitores. Resurrection se obtiene de la base y los cambios validados del catálogo. Por ejemplo en PowerShell:

```powershell
$env:AGENDAFEST_INTAKE_SNAPSHOT='D:\ruta\festival-catalog.json'
$env:AGENDAFEST_ROADBURN_SNAPSHOT='D:\ruta\roadburn-2027.json'
npm run audit:intake
Remove-Item Env:AGENDAFEST_INTAKE_SNAPSHOT,Env:AGENDAFEST_ROADBURN_SNAPSHOT
```

Para reproducir el contraste del lote local ya recuperado (sin repetir consultas a Spotify), establecer también `$env:AGENDAFEST_SPOTIFY_REVIEW_SNAPSHOT='D:\ruta\spotify-photo-review.json'` antes del comando. Incluye los pilotos locales, recuento por edición, nombres pendientes y propuestas no aplicadas. El informe admite snapshots históricos para análisis; su ejecución no renueva la vigencia del lote visual. Eliminar esa variable al terminar.

## Primera auditoría — 23/12/2026

Estado de catálogo leído de `festival-catalog-state` y directorio local; incluye el campo separado de Wacken, el feed de `roadburn-monitor-state` y el registro de Resurrection. Las cifras son candidatos de imagen resueltos, no peticiones HTTP ni fotos visualizadas. Los dos nuevos festivales siguen siendo exclusivamente pilotos de revisión.

| Edición | Bandas | Imagen candidata | Sin país | Sin género | Sin día | Sin escenario | Noticias disponibles |
|---|---:|---:|---:|---:|---:|---:|---:|
| Copenhell | 61 | 60 | 59 | 59 | 61 | 61 | 3 |
| Graspop | 110 | 109 | 1 | 1 | 0 | 0 | 3 |
| Hellfest | 307 | 305 | 3 | 2 | 0 | 0 | 3 |
| Leyendas del Rock | 60 | 7 | 52 | 52 | 0 | 32 | 3 |
| Z! Live | 30 | 9 | 22 | 22 | 0 | 0 | 1 anuncio |
| Wacken | 95 | 95 | 2 | 90 | 95 | 95 | 3 |
| Resurrection Fest | 72 | 13 | 67 | 67 | 72 | 72 | 3 |
| Roadburn | 51 | 16 | 49 | 48 | 51 | 51 | 3 |
| Alcatraz (revisión) | 120 | 120 | 0 | 0 | 0 | 0 | 1 anuncio |
| Rock Imperium (revisión) | 33 | 8 | 0 | 0 | 0 | 33 | 3 |

Balance: 939 apariciones anunciadas, 742 con candidato fotográfico (79 %), 197 sin foto; cuatro de estas últimas disponen de logotipo y 193 carecen de ambos candidatos en los datos auditados. El informe también identifica ausencias de biografía, vídeo, enlace musical y web sin exigir información que no esté publicada. No representa 939 artistas distintos: una banda puede actuar en varios festivales.

Priorizar Resurrection, Leyendas, Roadburn, Z! Live y Rock Imperium por sus huecos fotográficos; Copenhell/Wacken por datos básicos. La web de Leyendas aporta el cartel general; las páginas individuales de Z! Live inspeccionadas (Arch Enemy, Nestor, Ironwill) muestran carteles promocionales de la edición, con composición y logotipo, no retratos independientes. No se ha aprobado su uso como alternativa a la foto canónica. Rock Imperium también tiene creatividades promocionales oficiales separadas, no retratos canónicos; no se han añadido al directorio. Se ha constatado que su plano oficial aún dice «Próximamente». Alcatraz no ofrece archivo fechado identificado; se incorporó el anuncio oficial de entradas por día. Los dos pilotos disponen de enlaces de entradas, información del recinto e histórico oficial, y aftermovie externo; no de clip local de fondo. No se han incorporado nuevas ediciones históricas.

Los datos de noticias de los dos pilotos fueron revisados manualmente en las páginas oficiales el 23/12/2026; no se han activado monitores. Falta comprobar visualmente todos los recursos y completar las carencias disponibles en fuentes oficiales. La auditoría de completitud no es una barrera automática de publicación: es un control de revisión previo al cierre del alta.

## Contraste de coincidencias ambiguas - 24/12/2026

De las 36 apariciones con varios candidatos y al menos una foto, se contrastaron 28 (25 nombres distintos) frente a referencias externas de identidad: 17 apariciones mediante artista, sello o festival, 6 mediante prensa/entrevista/promotor y 5 mediante fuentes secundarias contrastadas que requieren confirmación adicional. Las imágenes proceden exclusivamente de la recuperación de Spotify ya efectuada; no se vuelven a consultar ni se renueva la vigencia del lote local. Las 28 propuestas se añaden a la vista previa por edición y aparición exacta, sin fusionar perfiles ni modificar datos persistentes o bloqueos.

| Edición | Apariciones | Antes de este contraste | Revisión actual | Pendientes |
|---|---:|---:|---:|---:|
| Leyendas del Rock | 60 | 43 | 55 | 5 |
| Resurrection Fest | 72 | 57 | 66 | 6 |
| Roadburn | 51 | 38 | 40 | 11 |
| Z! Live | 30 | 21 | 23 | 7 |
| Rock Imperium | 33 | 26 | 29 | 4 |
| Otros cinco festivales | 693 | 690 | 690 | 3 |
| Total | 939 | 875 | 903 | 36 |

Wayfarer dispone de un perfil enlazado desde la [ficha oficial de Roadburn](https://roadburn.com/band/wayfarer/), distinto de los candidatos nominales cacheados; requiere consulta puntual por ID. No se asigna candidato a Rainover (identidad de la formación anunciada en disputa), Elizabeth Amoedo, Ironwill, Lecks Inc., Sobredosis, Leize ni K-OS (no hay enlace acreditado al perfil correcto). Se conservan 26 huecos sin candidato fotográfico y dos apariciones protegidas. La evidencia individual permanece en `importador/temp/spotify-ambiguity-evidence-2027.json`, excluida de Git. La auditoría dirigida del lote de 161 propuestas concluye con 6/6 pruebas correctas y ninguna propuesta no aplicada: 903/939 (96,2 %) con URL disponible en los datos, no con carga de imagen en navegador acreditada. No se autoriza incorporación permanente, publicación ni ejecución de monitores.
