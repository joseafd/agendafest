# AgendaFest — Hoja de ruta vigente

Aprobada para planificación y documentación el 20 de diciembre de 2026; redefinida a cuatro pilares el 21 de diciembre (decisión 34). No equivale a aprobación de despliegue ni a la implementación de todos los bloques. Sustituye la secuencia restrictiva anterior; los registros históricos se conservan. Véanse [decisiones](DECISIONES.md), [estado](ESTADO.md) y [normas de trabajo](../AGENTS.md).

## Norte del producto

Aplicación móvil para el asistente a festivales antes, durante y después. Entrega final iOS/Android; PWA como canal adicional. Alimentación oficial automatizada, rendimiento, mantenimiento humano por excepciones. El criterio de prioridad es el valor real para el asistente, no la sofisticación técnica.

| Pilar | Antes | Durante | Después |
|---|---|---|---|
| **Mis festivales** | Descubrir, carteles, fechas, entradas, novedades, seguimiento | Programa oficial, horarios, escenarios, información del recinto, consulta con mala cobertura | Histórico y próxima edición |
| **Mis bandas** | Descubrir, escuchar, filtrar, seguir, recibir novedades | Identificar las actuaciones de las bandas seguidas | Próximos conciertos y festivales |
| **Mi agenda** | Planificar cronológicamente entre festivales, seleccionar conciertos y organizar días | Plan personal por edición/día/escenario, detectar solapamientos con horas reales, avisos y encuentros, consulta sin cobertura | Consultar la planificación anterior y preparar nuevas citas |
| **Mis amigos** | Conectar, compartir intereses y saber quién asistirá | Compartir agenda, quedar, puntos de encuentro y localización voluntaria | Mantener contactos y planificar nuevas citas |

**Mi agenda** tiene el mismo rango y un propósito propio: convertir la información oficial y los intereses musicales en planificación personal, con encuentros compartidos cuando el usuario lo autorice. El calendario global debe ser distinto del cartel/programa de cada edición. Seguir un festival o una banda no equivale a guardar una actuación ni a confirmar asistencia. No inventar horarios o solapamientos; mantener los favoritos y agendas existentes. Consulta sin cuenta para lo básico, sincronización opcional y agenda detallada privada por defecto. MA2 contempla un aviso local voluntario de 15 minutos. La PWA permite exportar conciertos con horario y se ha aprobado la exportación individual de quedadas con antelación configurable (decisión 81). Quedan por validar la importación y la alerta en dispositivos reales. Los conciertos independientes siguen fuera del alcance aprobado.

Mis amigos no es una red social genérica: el foco es la experiencia compartida en festivales. La beta objetivo tendrá una base funcional en los cuatro pilares. Perfil, solicitudes/amistad, asistencia compartida, intereses, agendas y propuestas de encuentro constituyen el primer alcance a analizar. Descubrimiento de personas afines, ubicación temporal, grupos y mensajería requieren especificación propia; comunidad pública es evolutiva. Bloqueo, denuncia, visibilidad, minimización de datos y seguridad desde el diseño. Compartir ubicación solo por consentimiento expreso, temporal, revocable y con personas elegidas; nunca seguimiento permanente o exposición pública por defecto. No confundir punto de encuentro con GPS ni prometer localización en ausencia de conectividad.

## Datos: mínimos suficientes y fiables

- Imprescindibles: identidad de banda y participación oficial en la edición correcta.
- Alta prioridad: foto/logo (rayo de respaldo), hasta dos géneros comprobados, enlace musical válido y verificable.
- Media: país, redes oficiales y biografía propia breve (2–3 frases cuando existan hechos suficientes). No bloquear una ficha por carecer de estos datos.
- Descartado: año de formación como objetivo de producto. Discografía exhaustiva y componentes no forman parte del alcance inicial.
- No fusionar por nombre, inventar o sustituir campos bloqueados. Mantener el último dato válido ante fallos.
- Pausar nuevas líneas de enriquecimiento, incluida la ampliación de Wikidata/MusicBrainz. Conservar caché, adquisición y descubrimiento de IDs en develop; CI aprobada no acredita eficacia en producción. No activarlos ni desplegarlos por rutina.

## Catálogo 2027: ampliación selectiva

Resurrection Fest, Roadburn, Hellfest, Graspop, Copenhell y Wacken siguen siendo el conjunto de referencia para fiabilidad del seguimiento. Ya no son el límite del catálogo. Evaluar primero dos o tres candidatos adicionales, priorizando fuentes oficiales verificables que permitan automatizar y ediciones más maduras. No exigir web propia: también existen festivales gestionados en RRSS o plataformas oficiales de entradas. El acceso y la extracción de cada fuente deben comprobarse (decisión 59); mantener aportación manual como excepción y no activar nuevos servicios por esta anotación.

| Nivel | Evidencia oficial | Función que permite probar |
|---|---|---|
| 1 | Edición, fechas, recinto | Catálogo y favoritos |
| 2 | Cartel de bandas | Exploración y seguimiento |
| 3 | Bandas por día | Planificación diaria, sin inventar horas |
| 4 | Horarios y escenarios | Agenda personal y solapamientos |
| 5 | Mapas y servicios | Experiencia en recinto |

Los niveles 3 y 4 son prioritarios. El nivel 5 complementa, no sustituye los anteriores. Registrar fuente, edición, zona horaria, fecha de consulta, cobertura, limitaciones y método de actualización. Distinguir distribución diaria de horario real, incluida la programación que cruza medianoche. No inferir bajas por omisiones ni publicar datos no verificados. Respetar la fuente de verdad vigente de horarios (Excel) hasta aprobar un mecanismo compatible de importación automática. No editar manualmente archivos generados.

### Selección aprobada el 20 de diciembre de 2026

Ocho festivales objetivo: los seis existentes más Z! Live y Leyendas del Rock. Graspop y Hellfest se actualizan, no se duplican. La selección no equivale a importación o alta activa.

| Festival | Fechas 2027 | Fuente contrastada | Programación disponible / limitación |
|---|---|---|---|
| Z! Live | 17–19 junio | [Artistas](https://zliverock.com/artistas/), [cartel oficial](https://zliverock.com/wp-content/uploads/escenarios_zlive_1350_1080-1.jpg) | 30 nombres oficiales; reparto diario y por Silver/Copper Stage anunciado el 18 dic; cartel gráfico requiere contraste; sin horas verificadas |
| Leyendas del Rock | 11–14 agosto | [Cartel final](https://www.leyendasdelrockfestival.com/line-up/), [anuncio oficial](https://www.leyendasdelrockfestival.com/cartel-completo-leyendas-del-rock-2027/) | Cartel completo y reparto diario; fuente gráfica, validar cada asignación; escenarios y horas no comprobados |
| Graspop | 17–20 junio | [Lista](https://www.graspop.be/en/line-up/list), [vista diaria por escenario](https://www.graspop.be/en/line-up/thursday/stages), [fechas oficiales](https://www.graspop.be/en/info/festival-essentials) | Día + escenario textual; 5 escenarios; pie de página aún indica 2026, contrastar edición y fecha; sin horas verificadas |
| Hellfest | 17–20 junio | [Line-up 2027](https://hellfest.fr/en/line-up) | Día y escenario; 10 etiquetas de escenario en fuente; sin horas verificadas |

Criterio técnico: usar un formato común de programación parcial, fecha confirmada y escenario opcional separados de inicio/fin. Una banda se puede seguir y el usuario puede planificar por día sin presuponer la hora. No calcular solapes sin horarios reales. No sustituir actuaciones históricas de Excel ni crear nuevos IDs de identidad por nombre. Comprobar ediciones sin reparto, con reparto y con horarios. Para carteles gráficos, extraer una propuesta e inspeccionar cada asignación frente al original, registrar fuente/edición, detectar actualizaciones; no confiar exclusivamente en OCR ni montar infraestructura masiva. 

## Secuencia de bloques y resultados verificables

| Fase | Entrega | Criterio de avance |
|---|---|---|
| 1. Estabilización | Conservar el piloto y contener el enriquecimiento | Consultas válidas distinguibles de parciales; preservar último dato, cero duplicidades atribuibles al flujo, documentar incidencias y demora de altas reales |
| 2. Catálogo 2027 | Evaluar y dar de alta selectivamente festivales avanzados | Fuente oficial contrastada por edición; día confirmado separado de horario; estado y agenda coherentes |
| 3. Experiencia móvil y Mi agenda | Diseño funcional de Mi agenda aprobado; desarrollo por bloques autorizados y experiencia de Mis festivales, Mis bandas y Mi agenda con datos efectivos | Recorrido en iPhone y Android reales: favoritos, música, cartel, planificación cronológica y por edición/día, horarios cuando existan, ausencia de solapamientos ficticios, actualización y consulta esencial sin cobertura |
| 4. Identidad y comunidad | Diseño y posteriormente base de cuentas, sincronización y amigos | Validar con dos usuarios reales o de prueba: solicitud/aceptación, visibilidad de asistencia, agenda compartida y encuentro; controles de privacidad y ausencia de accesos no autorizados |
| 5. Beta nativa | iOS y Android con los cuatro pilares básicos | Instalación y recorrido funcional en ambos sistemas; incidencias críticas resueltas; criterios de lanzamiento aprobados |
| 6. Consolidación | Comunidad, avisos personalizados y localización | Alta oficial inequívoca genera un solo aviso; encuentros y ubicación elegida funcionan con permisos y expiración; prueba de uso real |
| 7. Crecimiento | Catálogo, promoción y vías de monetización | Medir recurrencia, uso de agenda/comunidad y conversión solo cuando existan servicios y acuerdos válidos |

Las fases no son compartimentos rígidos, pero la prioridad inmediata acordada el 23 de diciembre (decisión 40) es revisar el estado local y consolidar Mi agenda antes de iniciar un nuevo bloque técnico de Mis amigos. Se mantienen los cuatro pilares y las dependencias MA3/A1 y MA4/A2–A3. La verificación física móvil no se sustituye por CI o emulación. Las fases son objetivos, no fechas de compromiso ni autorización automática de implementación.

### Revisión del 2 de enero de 2027 tras v010

[Balance actualizado de las siete fases](REVISION_V010.md). Se mantienen las prioridades. Los recuentos de identidad anteriores son históricos. El piloto ya incorpora 006 con la decisión 82. Las pruebas aisladas de comunidad no cierran los criterios de dispositivos reales ni de distribución.

### Revisión del 1 de enero de 2027

El piloto ha avanzado en las fases 3 y 4 con autorización posterior al plan del 28 de diciembre. Hay pruebas con dos cuentas de amistad, permisos y retirada de acceso, coincidencias, propuestas, respuestas y solapes. La planificación y los permisos se mantienen separados. Las pruebas en navegador y la verificación automática de la PWA no cierran la fase 3. Sigue pendiente el recorrido físico de iPhone y Android, incluida la prueba de actualización, arranque en frío sin cobertura y recepción de avisos en el calendario del dispositivo.

Siguen abiertos el inventario actualizado de identidades dudosas y el ensayo completo de Studio en las dos vías, con fallo de fuente, rectificación y reapertura. Las cifras del diagnóstico del 28 de diciembre son históricas. Las fases 5 a 7 no se consideran entregadas. Este balance conserva el plan y sus criterios de avance, sin autorizar catálogo nuevo, activación de servicios o promoción a producción.

### Plan de consolidación propuesto · 28 de diciembre de 2026

Objetivo inmediato para la beta de la PWA: poder reconocer a una banda, seguirla, elegir una actuación y recuperar el plan en el recinto con mala cobertura. Esta secuencia actualiza la del 23 de diciembre. No autoriza implementación ni publicación.

1. **Probar la versión publicada en un móvil antes de retocar el diseño.** Empezar en iPhone con Safari y desde la pantalla de inicio. Repetir en Android con Chrome y la PWA instalada. En Karmøygeddon 2027, abrir Line Up, marcar un favorito, comprobar que la agenda sigue vacía para esa banda y añadir su concierto. Usar Sylosis y Fury (5 min de solape) para probar cancelar, conservar ambos y sustituir. Comparar Cronología, Lista y Mi agenda, incluido el cambio de día pasada medianoche. Cerrar y abrir de nuevo, activar modo avión tras cargar el programa, distinguir contenido visitado y sin cargar y probar una actualización desde la versión anterior. Registrar dispositivo, versión, pasos, resultado y gravedad. Bloquean la beta la pérdida de elecciones, los horarios incorrectos y la imposibilidad de consultar el plan precargado.
2. **Resolver la identidad de las bandas antes de ampliar las importaciones.** Revisar primero las referencias de Copenhell y Wacken, después Leyendas del Rock, Z! Live y Roadburn. Incorporar la comprobación al alta en Studio. Vincular por evidencia contrastada, conservar homónimos y dejar los casos inciertos pendientes. Mantener identificadores estables, redirecciones, favoritos y actuaciones independientes. Comprobar que seguir a una banda en varios festivales no añade conciertos y que elegir una actuación no selecciona las demás. Cierre con inventario de casos resueltos, descartados y pendientes justificados, sin fusiones por nombre ni pérdida de selecciones.
3. **Cerrar Studio con una edición de prueba sin publicarla.** Recorrer las dos entradas (URL y semiautomática) con material oficial sucesivo de una misma edición, desde anuncio en redes y cartel hasta días, escenarios, horas y una rectificación o cancelación. Conservar el borrador ante un 503 y reanudar sin duplicar registros. Tras resolver la última incidencia, mostrar el resultado, los recuentos, qué queda por hacer y la acción siguiente. Diferenciar revisión, guardado local, preparado para publicar y publicado. Cierre al reabrir y repetir la carga sin duplicados, con campos bloqueados intactos y cambios de agenda trazables. Usar Karmøygeddon como control completo y una edición histórica como control de regresión.
4. **Consolidar el diseño a partir de las incidencias del móvil.** Corregir bloqueos en cuanto se detecten. Compartir la plantilla de foto, controles y estados entre Bandas, Line Up y Mi agenda. Verificar posición, tamaño, halo de favorito, agenda activa, lectura de horarios, solapes y estados sin datos, en carga o sin conexión. Revisar también las fichas de festival y navegación. Cierre al repetir la misma matriz móvil en pantalla pequeña y grande sin bloqueos ni diferencias injustificadas.

En el plan del 28 de diciembre se pedía revisar la evidencia antes de extender el catálogo, retomar MA3/MA4 o iniciar Mis amigos. Las decisiones posteriores autorizaron el piloto social. La prueba de la PWA no sustituye la validación futura de las apps nativas.

#### Diagnóstico de bandas del 28 de diciembre

Reconstrucción local de Explorar bandas con `buildBandLibrary`, sin preferencias personales, con 16 ediciones y las referencias de los catálogos de festivales y Roadburn. Las 759 identidades del directorio tienen nombres normalizados distintos. Se generan 984 fichas al sumar 225 referencias sin vincular (84 Wacken, 55 Copenhell, 52 Leyendas, 21 Z! Live y 13 Roadburn). Una referencia sin vincular puede ser un artista nuevo.

Al agrupar por `artistSearchKey` aparecen 65 grupos candidatos (133 fichas). En 57 interviene Wacken o Copenhell y en 55 existe ya una identidad del directorio. Revisar, por ejemplo, Kanonenfieber en Karmøygeddon, Wacken y Copenhell, y Split Dogs en Resurrection y Copenhell. Revisar por separado los identificadores de Spotify compartidos por DEBLER y DEBLER SIDDHARTA, y por DOWN TO SUFFER y JORDI WILD DJ SET. Ni el nombre ni un identificador externo en conflicto bastan para fusionar fichas.

### Cambios de última hora · primera fase y alcance pendiente

La decisión 67 prioriza la web oficial. La primera fase contempla ventanas de consulta, bajas contrastadas y cambios de horario en Karmøygeddon 2027. Medir en el piloto el retraso web, la descarga por la app y los conflictos de agenda. La lectura automática de redes y el envío de notificaciones quedan fuera de esta fase.

Caso de referencia de la decisión 66. Durante el festival, la consulta diaria del catálogo puede llegar después del concierto. Separar la detección del aviso, la confirmación del cambio y su entrega al asistente. Medir por separado la demora de cada paso.

- **Origen.** Identificar previamente los canales oficiales de cada edición. Admitir un comunicado del organizador en redes, incluso una historia o una imagen de horarios, sin esperar una noticia web. Cuando haya acceso autorizado, proponer la detección automática. Como alternativa inmediata, permitir a un responsable aportar enlace, imagen o texto en Studio. Registrar emisor, publicación, hora local, edición y evidencia antes de que caduque. Una captura sin origen comprobable, un comentario o la mera desaparición de una banda requieren contraste.
- **Alcance.** Un aviso de la banda sobre su propia baja no acredita cómo queda el resto del programa. Si el organizador confirma una cancelación y anuncia que revisará los horarios, indicar qué tramo está en revisión solo si lo delimita. No mover actuaciones por proximidad, rellenar huecos ni calcular duraciones sin respaldo. Si hay contradicciones, mostrar el último dato confirmado con una advertencia y elevar el caso a revisión.
- **Revisión conjunta.** Comparar la nueva parrilla con la última versión confirmada por edición, jornada, escenario y actuación, incluidas las actuaciones tras medianoche. Distinguir una imagen parcial de una parrilla completa. Mostrar en Studio los valores anteriores y nuevos. Resolver identidades ambiguas y bloqueos antes de aplicar el conjunto afectado. Conservar evidencia e historial de rectificaciones. Una copia antigua, una noticia repetida o el vencimiento de una historia no deben deshacer un cambio.
- **Asistente.** Actualizar Line Up, Cronología, Lista y Mi agenda con la misma versión. Mantener favoritos y elecciones, identificar bajas, evitar seleccionar sustitutos automáticamente y recalcular tanto solapes nuevos como resueltos. Ajustar o retirar recordatorios afectados. Al volver a la app, destacar en un único aviso los cambios personales, empezando por los adelantos, con hora anterior, nueva hora, escenario y fuente. Mostrar los demás cambios en la ficha del festival. Las notificaciones fuera de la app requieren su propio bloque.
- **Cobertura.** Conservar el último programa descargado con hora de sincronización visible. Al recuperar conexión o volver al primer plano, comprobar novedades y resumir cambios pendientes sin duplicarlos. No dar por entregado un aviso sin conexión.

**Prueba de aceptación propuesta para el Resu con datos ficticios.** Un aviso social de las 10:00 cancela A y deja el resto pendiente. A las 10:15 una imagen sustituye a A por D, adelanta B de 19:00 a 18:20 y cambia C de escenario. El nuevo horario de B es de 18:20 a 19:10 y coincide con otra elección de 18:00 a 18:40 en otro escenario. Verificar que la primera comunicación solo cancela A y la segunda detecta 20 minutos de solape, conserva C y deja D sin seleccionar. Repetir con un móvil desconectado, una noticia web posterior que repite la imagen y una rectificación que elimina el solape. Comprobar también que una actuación ajena al recorte permanece intacta. Copenhell sirve de control de baja individual documentada.

### Antecedentes del 23 al 27 de diciembre de 2026

Revisar primero AgendaFest en local y consolidar Mi agenda, cuya navegación, MA1 y MA2 ya están publicadas con las limitaciones registradas en [ESTADO.md](ESTADO.md). Comprobar la experiencia de selección, planificación por edición/día, actualización de horarios reales, solapamientos, persistencia y consulta sin cobertura en dispositivos reales; acordar las carencias y correcciones antes de implementar nuevos bloques. No iniciar el diseño técnico de Mis amigos o activar proveedores hasta nueva autorización. Se conserva el diseño funcional de [Mi agenda](MI_AGENDA.md) y [Mis amigos](MIS_AMIGOS.md) y la dependencia de MA3/A1 para sincronización y MA4/A2-A3 para agenda social. En paralelo, seguimiento ordinario del piloto sin lanzar monitores manualmente ni publicar sin autorización; la incidencia de seguridad Cheerio/domutils fue resuelta y publicada el 25/12 (PR 23), sin que ello autorice nuevas publicaciones.

**Actualización 27/12:** cerrar primero la revisión real de Karmøygeddon (41 actuaciones y horas/escenarios oficiales) tras el piloto Rock Imperium (33 fichas locales completadas). Usar el caso para probar solapamientos y cambios de programación sin alterar favoritos o selecciones. Consolidar Studio para alta inicial y revisión de excepciones, con mantenimiento automático de fuentes verificables como objetivo separado: hoy solo hay seguimiento selectivo, la ampliación y unificación de asistentes requieren sus bloques. No dar de alta masivamente los candidatos antes de validar Studio.

## Monetización: orientación futura

Considerar desde el diseño enlaces oficiales de venta de entradas que puedan admitir eventual afiliación y medición agregada de conversiones; no presupone acuerdos ni ingresos. Otras vías a evaluar: acuerdos con organizadores, promoción identificada, alojamientos, merchandising, patrocinio y funciones prémium. Preferencia inicial por acceso gratuito y evitar publicidad invasiva; validar el modelo y las condiciones antes de activarlo. No vender ni usar la ubicación de los usuarios como vía de monetización. No incorporar trackers, pagos o proveedores por esta decisión documental.

**AgendaFest para Organizadores (idea a evaluar, 27/12):** festivales pequeños que operan exclusivamente en redes sociales pueden necesitar una página oficial propia. Reutilizar la información verificada del catálogo y valorar una ficha pública, identidad visual/página personalizada, dominio propio, gestión de novedades/horarios, estadísticas agregadas y comunicación con asistentes. No basar el modelo únicamente en afiliación de entradas, porque no todos los organizadores la ofrecen. No se aprueban funcionalidades, precios ni acuerdos en este punto.

**Complementos de utilidad para el asistente (ideas, 27/12):** reparto de gastos entre amigos y recordatorio de la fecha límite de devolución de saldo cashless una vez finalizado el festival, basados en las condiciones oficiales de cada edición. Conversor tokens/divisa solo cuando se use ese sistema; pagos con pulsera o tarjeta y modalidades distintas no deben forzarse a tokens. No iniciar desarrollo, cobrar ni integrar proveedores hasta cerrar Studio y Mi agenda y aprobar su alcance.

## Método y límites

Mantener controles de AGENTS.md: trabajo por bloques en develop, documentación de decisiones, CI sin despliegue y autorización expresa de promoción a main mediante PR. Ramas de estado independientes; no lanzar monitores manualmente sin autorización. No publicar ni contratar servicios por aprobar esta hoja de ruta. 
