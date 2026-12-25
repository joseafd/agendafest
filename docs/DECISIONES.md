# Decisiones de AgendaFest

Este documento reúne únicamente las **decisiones aprobadas** respaldadas por [ESTADO.md](ESTADO.md) y [AGENTS.md](../AGENTS.md). Las propuestas recomendadas, casos pendientes de evidencia y funcionalidades aplazadas se listan por separado para evitar confundirlas con decisiones aprobadas.

Al aprobar una decisión relevante en una sesión posterior, regístrala aquí con su fecha, alcance y estado (local, publicada o comprobada en producción).

## Decisiones aprobadas

### Producto y arquitectura

1. **Enfoque del producto y entrega final** — *Ampliado por decisiones 31 y 34*
   AgendaFest ayuda a quien asiste al festival a descubrir un festival, seguirlo y organizar su agenda. La entrega final son aplicaciones para iOS y Android; la PWA web es un canal adicional. Principio: máximo rendimiento y mínimo esfuerzo, automatizando la alimentación desde fuentes oficiales y reservando al administrador las excepciones reales.

2. **Separación de entidades de dominio** — *Vigente*
   Se separan festival, edición, actuación e identidad de banda. Las fichas de bandas son independientes de las actuaciones. Seguir una banda (**Mis bandas**) no añade ninguna actuación a **Mi agenda** ni equivale a guardar una actuación. Los datos históricos y el seguimiento de fuentes no se mezclan entre ediciones.

3. **Fuentes oficiales, Excel y protección de datos** — *Vigente*
   La entrada de datos parte de fuentes oficiales verificables. `AgendaFest.xlsx` sigue siendo la fuente de verdad para agendas con horarios, y no se editan a mano los archivos generados desde Excel ni el catálogo inicial generado (`src/data/festivalCatalogSeed.json`). No se inventan horarios, días, escenarios ni bajas; una baja requiere un anuncio explícito. Ante fallo de fuente, consulta incompleta o copia atrasada, se conserva el último dato válido.

4. **Studio local y campos bloqueados** — *Vigente*
   AgendaFest Studio permanece en local en esta fase. Los campos verificados y bloqueados en Studio tienen prioridad y la automatización no debe sobrescribirlos.

### Plantilla común e interfaz

5. **Plantilla común basada en Resurrection Fest 2027** — *Publicada y comprobada (`c58859a`, `bfe716d`, `44f9476`)*
   El usuario eligió Resurrection Fest 2027 como modelo de plantilla común para todas las ediciones presentes, históricas y futuras (no se usa Roadburn como modelo alternativo). Cada festival aporta datos y recursos propios sin duplicar la interfaz por festival. La cabecera incluye logotipo, sede y país, cuenta atrás local al primer día, corazón compartido con Inicio y enlace oficial de entradas cuando está comprobado, junto con seis pestañas: **Cartel**, **Bandas**, **Agenda**, **Novedades**, **Recinto** e **Histórico**. Solo se conservan vistas específicas para programas con horarios reales y noticias históricas.

6. **Cartel, visor interno y Agenda** — *Publicada y comprobada (`bfe716d`, `44f9476`)*
   - La pestaña **Cartel** abre el cartel o ilustración en un visor interno con ampliación del 100 % al 400 %, sin texto «Ampliar cartel», sin enlaces externos y sin los rótulos «Horarios no disponibles» ni «Ilustración oficial». El visor identifica la imagen como «Imagen» cuando no es un cartel.
   - «Horarios no disponibles» se muestra exclusivamente en **Agenda** cuando faltan horarios, sin el botón redundante «Ver bandas».

7. **Cabeceras de vídeo ligeras y diferidas** — *Publicada y comprobada (`c58859a`)*
   Las cabeceras reproducen clips propios en bucle y sin audio (~10 s, < 750 KB) solo cuando la cabecera está visible y el dispositivo lo permite, sin precarga desde Inicio y manteniendo imagen fija de respaldo (Resurrection Fest, Roadburn, Hellfest y Copenhell). No se ocultan reproductores de YouTube bajo la cabecera; Graspop y Wacken mantienen fondo fijo mientras no se disponga de un clip directo apropiado.

8. **Pestaña Bandas unificada y mosaico** — *Publicada y comprobada (`48652061314`, `bfe716d`)*
   `FestivalPreviewLayout` usa un único componente `AnnouncedBandList` (recuento total, búsqueda, selector Cuadrícula/Lista, paginación de 40 tarjetas, sin enlaces externos en la cabecera; conserva filtros confirmados por fuente como la zona en Wacken). El mosaico muestra dos columnas por debajo de 680 px y cuatro a partir de 680 px. En móvil, el corazón superpuesto no lleva disco de fondo y conserva 44 px de área táctil.

9. **Presentación de fichas de bandas y medios** — *Publicada y comprobada (`48827943293`, `48879511390`)*
   - Prioridad visual de medios: `foto oficial → logo de la banda → rayo de AgendaFest`.
   - El vídeo de la ficha muestra una miniatura y solo monta el reproductor al pulsarlo, sin botón externo «Abrir en YouTube» cuando existe reproductor.
   - Los países de origen y géneros se muestran con la inicial en mayúscula y el resto en minúsculas, sin alterar equivalencias ni datos guardados.

10. **Mis bandas, Explorar e Inicio** — *Publicada y comprobada (`48672831577`, `48827943293`, `48841036353`)*
    - Inicio muestra hasta seis bandas (priorizando altas recientes cuando el catálogo aporta fecha de detección) y hasta seis tarjetas por carrusel. Se retiran los botones duplicados del festival preferido y el carrusel de finalizados de Inicio (las ediciones finalizadas siguen accesibles en **Explorar → Incluir finalizados** y en **Histórico**).
    - El corazón funciona de forma directa en Inicio, Explorar bandas y carteles, separado de guardar actuaciones en Mi agenda.
    - Los filtros de bandas admiten selección múltiple (cualquiera dentro del mismo filtro, todas entre filtros), índice A–Z/# y seis equivalencias básicas de género comprobadas (`punk rock`, `nu metal`, `post-hardcore`, `post-black metal`, `metal alternativo`, `death metal melódico`), sin transformar `alternative` genérico ni mezclar `nu-metalcore`.

### Identidades y automatización

11. **Criterio estricto de identidad de bandas y conciliación** — *Publicada y comprobada (lote `687cdeb`)*
    - Nunca se fusionan fichas solo por coincidencia de nombre.
    - Una propuesta fuerte o conciliación automática requiere dos plataformas sociales distintas e idénticas en fuentes oficiales exactas, sin contradicciones, cuentas reutilizadas ni campos incompatibles.
    - No se retiran fichas con bloqueos en Studio, Spotify verificado o actuaciones históricas. Se conservan las redirecciones de identificadores antiguos (incluidas encadenadas) en el propio `src/data/artistProfiles.json` junto con las redirecciones históricas de `src/data/artistRedirects.json`.
    - La conciliación por lotes es local, requiere copia de seguridad previa fuera de Git y no es una tarea recurrente activa. Las excepciones se clasifican en `review`, `awaiting-evidence` o `retry`.

12. **Piloto de seis festivales e independencia del catálogo** — *Publicada y comprobada*
    El piloto automático actual cubre seis ediciones de 2027: Resurrection Fest, Roadburn, Hellfest, Graspop, Copenhell y Wacken. La actualización del cartel y datos del catálogo se publica en ramas de estado independientes (`festival-catalog-state` y `roadburn-monitor-state`) sin necesidad de redesplegar la web. No se mezclan eventos paralelos (p. ej. *When Copenhell Freezes Over*) ni rutas de años anteriores. La reparación de rutas oficiales de Wacken en desarrollo mantiene el mismo criterio de corroboración y no autoriza altas, fusiones ni publicación por sí sola.

13. **Noticias oficiales en Novedades** — *Publicada y comprobada (`11f53f2`, `d52e562`)*
    - *Publicado y comprobado:* el seguimiento diario guarda hasta tres noticias oficiales por festival en el bloque opcional `news` del catálogo, separado del registro de altas/bajas de bandas, sin copiar imágenes al repositorio y mostrando fecha de publicación solo si la fuente aporta año o fecha completa.
    - *Publicado y comprobado en los seis festivales:* la plantilla común elimina los bloques finales «Anuncios del cartel» y las incorporaciones agrupadas por fecha de detección cuando hay un archivo oficial disponible, terminando con «Ver todas las noticias oficiales». El registro de altas y bajas se conserva en el seguimiento.

### Prioridades y colaboración

14. **Secuencia de prioridades anterior** — *Sustituida el 20 de diciembre de 2026 por decisión 31*
    Primero se consolida el piloto de seis festivales, la calidad de las identidades y la validación en dispositivos reales (iPhone y Android). No se inicia la beta nativa, no se amplía masivamente el catálogo y no se activan avisos push antes de cerrar el piloto.

15. **Protocolo de colaboración entre asistentes de IA** — *Publicado en `main` (`d52e562`)*
    AgendaFest puede desarrollarse indistintamente mediante ChatGPT, Antigravity u otros asistentes autorizados. GitHub y la documentación vigente del repositorio prevalecen sobre el historial de conversaciones. `main` es producción estable, `develop` es la rama compartida de desarrollo y las ramas de estado automático son independientes. No se publica en `main`, no se ejecutan monitores de producción desde `develop`, no se usan operaciones destructivas de Git ni se hace commit/push sin autorización expresa.

16. **Controles de colaboración y promoción** — *19 de diciembre de 2026; publicado y comprobado por PR 1; protección de `main` activa*
    Verificación automática con permisos de lectura y sin despliegue al subir a `develop` o abrir una pull request a `main` o `develop`. Los monitores solo ejecutan sus trabajos desde `main`. La promoción se realiza mediante pull request, verificación satisfactoria y autorización expresa antes de fusionar. La regla [29993023](https://github.com/joseafd/agendafest/rules/29993023) exige pull request, comprobación `Verificar AgendaFest` de GitHub Actions y rama actualizada; bloquea force push y borrado en `main`, sin exenciones. No exige otro revisor para permitir la gestión por el propietario; la autorización expresa del usuario sigue siendo obligatoria. Los controles de código se publicaron por PR 1; no se han ejecutado monitores desde otras ramas para comprobar la guarda.

17. **Traspaso simplificado entre asistentes** — *19 de diciembre de 2026; vigente*
    No se trabaja simultáneamente. «Me paso a ChatGPT» o «Me paso a Antigravity» activa el protocolo de cierre y transferencia de `AGENTS.md` y autoriza exclusivamente sincronizar en `develop` los cambios ya acordados y comprobados. El asistente receptor retoma desde GitHub; la promoción a producción sigue requiriendo autorización expresa.

18. **Desarrollo por bloques y reducción de trámites** — *19 de diciembre de 2026; publicado y vigente*
    La aprobación de un bloque comprende sus pasos técnicos ordinarios y la sincronización de cambios propios acordados y comprobados en `develop`; consultar cambios de alcance, riesgos, bloqueos y publicación. Pruebas dirigidas durante el trabajo y verificación integral al cierre funcional, local o CI sin duplicación manual. Actualizar ESTADO.md en hitos o traspasos materiales; registrar solo decisiones nuevas. No repetir comprobaciones sin motivo. Se mantienen los checks automáticos, las reglas de protección, la autorización explícita de fusión a `main`, la independencia de los monitores y el traspaso de una sola frase. No cambia la prioridad funcional ni autoriza la beta o ampliación del piloto.

19. **Segundo lote de seis identidades del piloto** — *19 de diciembre de 2026; publicado y comprobado por PR 3*
    Conciliar Children of Bodom, Finntroll, Jinjer, Napalm Death, Slomosa y Witch Fever, corroboradas en dos plataformas sociales idénticas por cada aparición oficial y sin bloqueos del planificador. Mantener redirecciones y referencias previas, copia de recuperación fuera de Git y verificación de reversibilidad. No incluye las cinco excepciones específicas, las 68 coincidencias sin evidencia ni una conciliación recurrente. Publicado con autorización expresa mediante PR 3.

20. **Revisión manual de excepciones de identidad** — *19 de diciembre de 2026; publicada y comprobada por PR 3*
    Resolver Bad Religion, Neurosis, Cage Fight y Primordial con evidencia oficial específica; conciliar Novelists exclusivamente entre Graspop y Hellfest. Preservar la aparición de Novelists en Resu como identidad independiente hasta acreditar la referencia exacta. La excepción manual no relaja reglas automáticas ni permite fusionar por nombre, retirar referencias de actuaciones o modificar bloqueos. Publicado conjuntamente con el lote 19 mediante PR 3 y autorización expresa.

21. **Coherencia visual de los visores y fichas de bandas** — *19 de diciembre de 2026; publicada y comprobada por PR 4 y PR 5*
    Reutilizar la paleta clara y tipografía de AgendaFest en el visor del cartel y ficha de artista; favorito de banda en la esquina superior derecha del marco de su imagen (mismas clases y estética de las tarjetas; publicado por PR 5), fondo verde petróleo de la imagen de detalle para foto, logotipo o rayo de sustitución (publicado y comprobado por PR 5), sin encabezado «Información de la banda» ni sección «Ediciones anteriores». Conservar las actuaciones históricas y las vistas de festival. Admitir hasta dos géneros por ficha y filtro, editables en Studio sin reescribir datos anteriores. Mantener separada la acción de guardar una actuación. Mostrar banderas gráficas locales de España, Reino Unido y Francia en el selector de idioma, sin dependencia de emojis y conservando la interacción accesible.

22. **Coherencia de tarjetas gráficas** — *20 de diciembre de 2026; publicada por PR 6 y comprobada en escritorio*
    En cuadrículas y carrusel de bandas, separar nombre de imagen, marco redondeado en verde petróleo para todo recurso, corazón arriba a la derecha y eliminar flecha de apertura en cuadrícula. Dos columnas en móvil, tres desde 680 px; preservar lista y carrusel como tales. En tarjetas de actuaciones con horarios, conservar escenario, hora y rayo para guardar actuación, situado a la izquierda. En tarjetas de Próximos festivales y Mis festivales, corazón sobre el cartel arriba a la derecha y área táctil de 44 px; lista de Explorar festivales sin cambios. No modifica datos ni comportamiento del seguimiento.

23. **Color unificado de favoritos** — *20 de diciembre de 2026; aprobado para desarrollo, pendiente de publicación*
    Verde menta de la cabecera del festival en corazones activos sobre imágenes de bandas y festivales, verde oscuro de acento sobre fondo claro en listas. Sin rosa, cambios de posición, área táctil ni comportamiento. La decisión posterior 25 determina el uso de logotipo como respaldo cuando no exista vídeo directo adecuado.

24. **Uso de aftermovies de ediciones anteriores en cabeceras** — *20 de diciembre de 2026; aprobado por el usuario; automatización según decisión 25*
    El usuario confirma autorización para usar aftermovies de festivales con una edición anterior. Extraer clips de 10 segundos sin sonido, comprimidos, en bucle, con logotipo de respaldo, carga diferida y respeto al ahorro de datos y movimiento reducido. Priorizar metraje real del festival, evitando rótulos. Registrar fuente y edición; no incorporar un reproductor de YouTube oculto. No se incorpora vídeo sin un recurso auténtico verificado.


25. **Obtención automática de vídeo y logotipo como respaldo** — *20 de diciembre de 2026; aprobada por el usuario, implementada en desarrollo, pendiente de publicar*
    No pedir al administrador archivos MP4. Buscar automáticamente aftermovies de ediciones anteriores en las fuentes oficiales; generar clips ligeros de 10 segundos sin audio cuando haya un archivo directo autorizado e inequívoco. Si no se localiza o no puede reproducirse, mostrar el logotipo del festival sobre el fondo corporativo, no su cartel; si no hay logotipo verificable, mostrar el nombre. Conservar los clips válidos y registrar la fuente. Primera automatización adicional limitada a Graspop y Wacken, los únicos del piloto sin clip; sin reproductores externos ni extracción de plataformas cerradas. No se autoriza ampliar el piloto ni publicar en producción.

26. **Primer bloque de enriquecimiento de Copenhell** — *20 de diciembre de 2026; aprobado para desarrollo local*
    Inventario combinado de las seis ediciones y adaptador Copenhell en modo propuesta sobre copias de estado y fixtures locales, sin modificar datos, identidades, Excel, Studio ni monitores. No autoriza consulta adicional real, activación recurrente ni publicación. Véase [ENRIQUECIMIENTO.md](ENRIQUECIMIENTO.md).

27. **Extracción narrativa y propuestas de biografías de Copenhell** — *20 de diciembre de 2026; aprobada para desarrollo local*
    Leer exclusivamente la descripción de la ficha oficial inequívoca y extraer hechos explícitos para preparar género, país y biografías breves propias. No inventar, copiar prosa promocional ni aplicar automáticamente propuestas; conservar bloqueos, identidad y datos anteriores. Esta fase local usa reglas deterministas y plantillas sin API externa; no autoriza activar monitores o publicar.

28. **Contraste de fuentes abiertas en modo simulación** — *20 de diciembre de 2026; aprobado para desarrollo local*
    Reutilizar el importador existente; validar candidatos de MusicBrainz y Wikidata para apariciones de Copenhell ya vinculadas, con evidencia de dos redes por fuente, sin considerar referencias cruzadas como independencia. Priorizar información oficial, preservar bloqueos y discrepancias y proponer únicamente datos ausentes, hasta dos géneros y biografía factual. No activar APIs, consultas recurrentes ni aplicar propuestas, no ampliar piloto ni publicar.

29. **Adquisición incremental del enriquecimiento Copenhell** — *20 de diciembre de 2026; aprobada para desarrollo local.* Separar adquisición de revisión, usar caché persistente por QID/MBID, presupuesto y pausas, sin consultas repetidas, búsquedas por nombre ni aplicación automática de propuestas. Mantener el piloto y las comprobaciones exactas, sin activar monitores ni publicar en producción. Política inicial y límites en [ENRIQUECIMIENTO.md](ENRIQUECIMIENTO.md).

30. **Descubrimiento automático de identificadores** — *20 de diciembre de 2026; aprobado para desarrollo local.* Descubrir QID/MBID por anclas sociales exactas de una aparición elegible (dos plataformas), sin búsquedas por nombre; verificar la entidad y discrepancias antes de emitir propuestas. Reutilizar caché, presupuesto y bloqueo vigentes. Sin consultas programadas ni cambios de datos. Ver [ENRIQUECIMIENTO.md](ENRIQUECIMIENTO.md).

31. **Reorientación estratégica y hoja de ruta** — *20 de diciembre de 2026; aprobada para documentación y planificación; implementación por bloques.*
    - Tres ejes de producto principales en la formulación original (redefinidos a cuatro por la decisión 34): **Mis festivales, Mis bandas y Mis amigos**; comunidad y experiencia compartida son parte del objetivo de beta, no un añadido posterior. Diseñar cuentas, sincronización, relaciones, intereses, asistencia y encuentros en paralelo con la agenda. Localización exclusivamente voluntaria, temporal, revocable y dirigida a personas elegidas. El diseño técnico, proveedores, alcance exacto de beta y costes deberán validarse antes de implementar.
    - Simplificar fichas: identidad y participación correctas, priorizar fotografía/logo, hasta dos géneros y enlace musical válido; país y redes verificadas cuando existan; biografía breve (2–3 frases), sin exigirla a todos; año de formación descartado como objetivo. No ampliar enriquecimiento ni resolver coincidencias ambiguas sin necesidad y evidencia; mantener código, bloqueos y datos existentes, sin activar el flujo experimental.
    - Los seis festivales del piloto son referencia de fiabilidad, no límite. Priorizar nuevas ediciones de 2027 con distribución oficial de bandas por día o, mejor, horarios y escenarios; evaluar una primera tanda de 2–3 candidatos. No inventar días, escenarios ni horas, ni confundir una lista diaria con un horario. Ampliación selectiva, no masiva; altas y cambios de monitores requieren bloque aprobado.
    - La futura monetización se tendrá en cuenta desde el diseño, especialmente enlaces oficiales de entradas compatibles con eventual afiliación o acuerdos (ninguno confirmado). No se activa publicidad, pago, atribución ni comercialización en este bloque documental.
    - Secuencia, criterios y pendientes en [HOJA_DE_RUTA.md](HOJA_DE_RUTA.md). Sustituye la decisión 14 y los aplazamientos generales de comunidad y ampliación selectiva; no modifica los controles de colaboración o publicación, ni autoriza una beta o despliegue por sí sola.

32. **Selección del piloto ampliado y programación parcial 2027** — *20 de diciembre de 2026; selección aprobada por el usuario; importación pendiente.* Incorporar Z! Live (Zamora, 17–19 junio) y Leyendas del Rock (Villena, 11–14 agosto); ampliar la información de Graspop y Hellfest (17–20 junio), ya pertenecientes al piloto, sin duplicar ediciones. Ocho festivales objetivo; seis ya monitorizados. Priorizar fecha y escenario oficial cuando conste, con hora nula hasta confirmación. Fuentes: [Z! Live](https://zliverock.com/), [Leyendas](https://www.leyendasdelrockfestival.com/line-up/), [Graspop](https://www.graspop.be/en/line-up/list) y [Hellfest](https://hellfest.fr/en/line-up). No confundir distribución parcial con horarios definitivos ni sustituir agendas históricas, referencias o favoritos. Fuentes gráficas requieren extracción contrastada antes de publicar; conservar último estado válido y no activar monitores manualmente. Registrar selección y evidencia en [HOJA_DE_RUTA.md](HOJA_DE_RUTA.md); la promoción a main exige autorización expresa.

33. **Diseño funcional de Mis amigos** — *20 de diciembre de 2026; diseño funcional aprobado; pendiente diseño técnico e implementación.* Se aprueba la especificación funcional en [MIS_AMIGOS.md](MIS_AMIGOS.md) como pilar de igual rango orientado a la experiencia compartida en festivales (no red social genérica; cuatro pilares según decisión 34):
    - Uso básico sin cuenta intacto; cuenta opcional por **correo con enlace mágico** al iniciar (sin exigir login social ni *Sign in with Apple* en el arranque).
    - **Amistades 1 a 1 en A2** y **grupos/cuadrillas por edición en A3**; alta en beta únicamente por **enlace de invitación o código QR** revocable (búsqueda exacta por `@alias` pospuesta a fase evolutiva).
    - Visibilidad inicial al aceptar amistad: **asistencia (`Voy` / `Me interesa`) y bandas en común**; la **agenda detallada** permanece oculta por defecto y se activa mediante interruptor (global o por edición). Asistencia es independiente de seguir el festival.
    - Encuentros en A3 con lugar textual (o pin si existe mapa Nivel 5), **respuestas rápidas (`Voy` / `Llego tarde` / `No puedo`)**, nota fija breve y compartir enlace externo (sin micro-comentarios ni chat interno en la beta).
    - Privacidad, bloqueo unilateral, denuncia, borrado real de cuenta y funcionamiento offline-first desde el diseño. Ubicación temporal voluntaria, caduca y revocable (Fase B), nunca pública ni monetizable.
    - No selecciona todavía proveedor backend, no autoriza implementación, contratación de servicios ni despliegue.

34. **Mi agenda como cuarto pilar de AgendaFest** — *21 de diciembre de 2026; aprobada para estrategia y documentación; diseño funcional aprobado posteriormente por decisión 35, implementación por bloques pendiente.*
    - Los cuatro pilares de igual rango son **Mis festivales, Mis bandas, Mi agenda y Mis amigos**. La agenda no es una prestación subordinada al festival: es la planificación musical personal y social que conecta los otros tres. Cada uno tiene acceso y propósito propios; la navegación concreta se definirá en su bloque.
    - **Mi agenda** debe permitir consultar la planificación cronológica de las ediciones de interés, seleccionar expresamente actuaciones, organizar por festival/día/escenario y, con horarios oficiales comprobados, detectar solapamientos. No añadir actuaciones al seguir una banda o festival ni inferir asistencia; diferenciar programa oficial y selecciones personales. La información básica seguirá disponible sin cuenta; la sincronización y la agenda compartida respetarán las decisiones de privacidad de Mis amigos.
    - Orientación funcional a evaluar: consulta sin cobertura, avisos de actuaciones, incorporación de encuentros aceptados y exportación al calendario personal. La posible ampliación a conciertos independientes del festival se estudiará como evolución, sin comprometer el alcance del piloto.
    - La beta objetivo incluirá una base funcional en los cuatro pilares; se recomienda definir funcionalmente Mi agenda antes de concretar la navegación y la arquitectura compartida con Mis amigos. Se mantienen los requisitos funcionales aprobados de Mis amigos (decisión 33), la distinción de entidades (decisión 2), selección del piloto, control de fuentes y política de despliegue. No autoriza desarrollar nuevas funciones, elegir proveedores, ampliar catálogo, modificar el código o publicar.

35. **Diseño funcional de Mi agenda** — *21 de diciembre de 2026; aprobado por el usuario; implementación pendiente.* Especificación [MI_AGENDA.md](MI_AGENDA.md).
    - Guardar explícitamente una aparición oficial exacta incluso sin día ni hora. Completarla con datos confirmados si la correspondencia es inequívoca; si hay varias actuaciones posibles, conservar la selección pendiente y pedir elección. No crear horarios ficticios.
    - Vista cronológica global y por edición: actuaciones guardadas y encuentros propios/aceptados; incluir ediciones declaradas «Voy» cuando exista esta función. Las sugerencias de bandas seguidas quedan separadas y nunca se convierten en selecciones automáticamente.
    - Detectar solapamientos únicamente con horas verificadas, conservar elecciones y la última información válida ante fallos; informar cambios y bajas confirmadas. Mantener el núcleo local sin cuenta y consulta esencial sin cobertura.
    - Recordatorio local voluntario de 15 minutos (MA2), sujeto a permisos, hora oficial y verificación de zonas horarias en móviles reales. Exportación al calendario personal como posible evolución, sin importación de calendarios/contactos ni sincronización bidireccional inicial.
    - Sincronización opcional con cuenta mediante A1; agenda social y encuentros con A2–A3 y privacidad de la decisión 33. Agenda detallada privada por defecto; conciertos independientes quedan para una decisión futura, sin ampliar el catálogo aprobado.
    - Planificar MA1 (selecciones y vista personal), MA2 (horarios, cambios, solapes, avisos y offline), MA3 (sincronización A1) y MA4 (agenda social A2–A3). Antes de MA1, concretar navegación y arquitectura compartida. Cada bloque requiere autorización expresa; no se eligen proveedores, comprometen costes, implementan funciones, ejecutan monitores ni publica por esta decisión.

36. **Dirección de navegación de cuatro pilares** — *22 de diciembre de 2026; validada para preparar prototipo y diseño técnico; implementación pendiente.* Cinco accesos (Inicio más cuatro pilares), barra inferior móvil/horizontal escritorio, reutilizar exploradores y fichas con títulos completos; conservar seis pestañas de edición, separar seguimiento/selección/asistencia y dar destino propio a agenda global. Amigos sin acciones falsas antes de A1. Mantener contexto, accesibilidad y estética. La validación de la maqueta y autorización por bloques quedan pendientes. Arquitectura técnica propuesta en [ARQUITECTURA_PILARES.md](ARQUITECTURA_PILARES.md); no selecciona proveedor ni compromete costes, no autoriza cambios en monitores, implementación o publicación.

37. **Separación de histórico personal y bandas en cuadrícula** — *22 de diciembre de 2026; corrección solicitada por el usuario.* Seguir un festival mantiene el seguimiento de próximas ediciones, no marca automáticamente ediciones finalizadas. Histórico bajo Mis festivales separado de Seguidos y de la agenda histórica; se guardan/retiran ediciones pasadas individualmente. Cuadrícula de fotos por defecto en listados de bandas, manteniendo lista opcional; día confirmado en una línea, escenario confirmado debajo, hora real conservada cuando existe. Sin modificar datos de cartel, agenda ni identidad.

---

38. **Sustitución de Kobe por Rock Imperium como caso complementario** — *23 de diciembre de 2026; desarrollo de revisión.* Mantener Alcatraz y sustituir Kobe por Rock Imperium 2027 a petición del usuario. Trabajar con programación parcial confirmada sin horas ni escenarios inventados; no ampliar el catálogo definitivo ni activar monitores. La validación de horarios reales se realizará con otra fuente cuando estén disponibles.

39. **Aplazamiento temporal de la incidencia Cheerio/domutils** — *23 de diciembre de 2026; aprobado para desarrollo, publicación bloqueada.* No forzar versiones incompatibles ni alterar controles. Revisar semanalmente en el seguimiento ordinario y resolver mediante una versión estable compatible, auditoría limpia y regresión integral antes de plantear publicación; no automatizar la revisión sin autorización.

40. **Prioridad inmediata: consolidar Mi agenda antes de Mis amigos** — *23 de diciembre de 2026; secuencia solicitada por el usuario.* Primero revisar el estado de AgendaFest en local y redondear las funciones y experiencia de Mi agenda existentes. Aplazar el nuevo bloque de diseño técnico e implementación de Mis amigos hasta que se acuerde el cierre de la revisión de agenda. Los cuatro pilares, decisiones 33/34/35 y dependencias MA3/A1 y MA4/A2–A3 permanecen; no se exige completar sincronización social sin el bloque técnico correspondiente. La revisión identifica carencias y prioridades; cualquier ampliación, implementación o publicación seguirá requiriendo autorización. No activar servicios externos, monitores o proveedores.

41. **Control de alta de festivales y cuadrícula fotográfica** — *23 de diciembre de 2026; revisión y corrección autorizadas por el usuario.* Comprobar la información disponible de todos los apartados de la plantilla, no solo el cartel; usar las fotografías válidas de las fichas también en la cuadrícula, con miniaturas preferentes, y tres últimas noticias oficiales cuando existan. Recuperar la presentación fotográfica de referencia del verano sin cambiar la paleta actual ni superponer el texto. El informe de alta distingue datos faltantes de ausencia de fuente comprobada ([procedimiento](ALTA_FESTIVALES.md)); no implica ampliar catálogo, activar monitores, publicar ni iniciar Mis amigos.

41. **Spotify como fuente prioritaria de fotografías** - *24 de diciembre de 2026; integración local aprobada.* Reutilizar la consulta de Studio del verano, mediante ID del perfil acreditado, respetando los campos de fotografía bloqueados o suprimidos. Seleccionar foto y miniatura del mismo perfil; recurrir a la foto oficial, logotipo e icono si no hay imagen de Spotify. Los homónimos o búsquedas por nombre son propuestas para revisión, nunca fusiones ni asociaciones automáticas. La prueba real de cinco perfiles fue positiva. Incorporación al catálogo y activación pública pendientes de comprobar la cobertura, las condiciones de la API y su atribución; no habilitar monitores ni publicar en este bloque.

42. **Plantilla visual uniforme de Bandas** - *24 de diciembre de 2026; corrección solicitada por el usuario.* Tomar Hellfest como referencia de las tarjetas de cuadrícula de todos los festivales sin distinguir según procedencia de la foto: controles de agenda y favorito dentro de las esquinas superiores, nombre, día y escenario en líneas independientes. Reservar un espacio común para controles y atribución sin superponerse a las imágenes candidatas de Spotify. Mostrar datos pendientes cuando no consten, respetar el contenido original y conservar las vistas de programas con horarios reales. No implica cambios en las identidades, el catálogo ni la planificación personal.

43. **Agenda del festival: diseño fotográfico del verano con paleta vigente** - *24 de diciembre de 2026; corrección expresamente autorizada.* Recuperar la presentación del programa oficial con días y escenarios en filas horizontales, tarjetas fotográficas y controles en las esquinas, nombre, horario y escenario en líneas separadas. Adaptar los colores al diseño actual (petróleo, menta y superficies claras). En ediciones con horarios reales, conservar el planificador previo como vista alternativa; sin horas publicadas, indicar datos pendientes. No modificar Bandas ni Mi agenda personal; acordar posteriormente la distinción de ambas agendas. No implica publicación o cambios de datos.

44. **Programa y Mi agenda: denominaciones diferenciadas** - *25 de diciembre de 2026; aprobado el cambio de denominación.* Reservar «Programa» para la programación oficial completa dentro de cada festival, con la cuadrícula fotográfica y sus filtros; «Mi agenda» para la planificación personal desde la navegación principal y accesos propios. Mantener el corazón de seguimiento separado de la acción de guardar una actuación. Traducciones coherentes EN/FR; conservar claves, funciones y datos. La maqueta de Mi agenda y el detalle de la navegación entre ambas vistas quedan para decisiones posteriores. No implica publicación.

45. **Maqueta de Mi agenda y cambio de Programa a Horarios** - *25 de diciembre de 2026; aprobados expresamente.* Sustituir la denominación de programa oficial del festival por «Horarios» (Schedule/Horaires). Mi agenda se muestra en dos niveles: tarjetas de ediciones con selecciones, agrupadas por mes y separadas en Próximamente e Histórico; itinerario personal de la edición con selector de día, orden por horas reales y estados pendientes claros. Mantener gestión de selecciones, fuentes, conflictos, cambios y cancelaciones, sin duplicar la programación completa. Conservar el acceso al planificador de la edición. No inventar asistencia, horas ni solapes. La navegación directa a Horarios completos y el modo en directo específico se revisarán posteriormente; no implica publicación ni Mis amigos.

## Propuestas, recomendaciones y temas aplazados (no aprobados para implementar)

Los siguientes puntos figuran en [ESTADO.md](ESTADO.md) como pendientes, recomendados o aplazados y **no deben tratarse como decisiones aprobadas de implementación**:

- **Contador y orden «Seguidores en AgendaFest»:** registrado como criterio recomendado, sin implementar ni aprobar como entrega activa. No debe depender de la API de seguidores de Spotify ni mostrarse como ceros sin medición real.
- **Avisos push de bandas favoritas y novedades de festivales seguidos:** pendientes de su bloque funcional (requieren identidad fiable, alta oficial inequívoca y cero duplicados).
- **Mi agenda, sincronización de favoritos, agenda sin cobertura, comunidad/Mis amigos y beta nativa iOS/Android:** objetivos activos de la hoja de ruta. Mi agenda está reconocida como pilar propio (decisión 34) y su diseño funcional está aprobado (decisión 35, [MI_AGENDA.md](MI_AGENDA.md)). El diseño funcional de Mis amigos está aprobado (decisión 33, [MIS_AMIGOS.md](MIS_AMIGOS.md)); pendientes el diseño técnico (backend, sincronización, permisos y costes), la aprobación de bloques de implementación y la validación.
- **Studio remoto, reorganización del histórico, favicon y promoción:** aplazados.
- **Vinculación de Novelists en Resurrection Fest (Viveiro):** pendiente de referencia inequívoca; no aprobada. Los demás casos revisados quedan aprobados únicamente en el alcance de la decisión 20.
- **68 coincidencias adicionales de nombre sin evidencia suficiente:** en espera de evidencia oficial.
- **Ampliación masiva del catálogo:** no autorizada. La selección concreta de Z! Live y Leyendas del Rock y ampliación de Graspop/Hellfest consta en decisión 32; aún no se han importado ni publicado.
- **Activar conciliación de identidades como tarea recurrente:** no autorizado.
