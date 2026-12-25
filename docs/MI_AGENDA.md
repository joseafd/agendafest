# AgendaFest — Diseño funcional de **Mi agenda**

**Diseño funcional aprobado por el usuario · 21 de diciembre de 2026 (decisión 35).** Desarrolla la [decisión 34](DECISIONES.md) y complementa [MIS_AMIGOS.md](MIS_AMIGOS.md) (decisión 33). La aprobación corresponde al diseño funcional, no a la implementación. No selecciona tecnología, no compromete servicios o costes, no amplía el piloto y no autoriza publicación.

**Terminología y maqueta aprobadas el 25 de diciembre (decisiones 44–45):** «Horarios» sustituye a «Programa» como denominación de la programación oficial del festival; «Mi agenda» mantiene las actuaciones seleccionadas y la planificación personal. Las referencias a «agenda oficial» o «programa completo» de este documento corresponden al apartado Horarios. La maqueta de dos niveles agrupa las ediciones por mes (Próximamente/Histórico), con tarjetas de fecha y recuento; al abrir una edición se muestra el itinerario de sus selecciones por día y hora confirmada, con filtro de día, avisos y regreso al resumen. El acceso a la selección en Horarios permanece. La navegación al horario completo y el modo específico en directo aún requieren revisión; no cambia el modelo de datos ni la prioridad de Mi agenda.

## 1. Objetivo

Mi agenda es la planificación musical personal del asistente, antes, durante y después del festival. No es otra copia de la programación oficial ni una relación de todas las bandas o festivales seguidos.

| Pilar | Aporta a Mi agenda | Sigue siendo independiente |
|---|---|---|
| Mis festivales | Fechas, recinto, cartel, reparto, horarios, cambios y ruta oficial de entradas | Seguir un festival no confirma asistencia ni añade conciertos |
| Mis bandas | Intereses musicales y propuestas de apariciones oficiales | Seguir una banda no significa querer verla en todas sus apariciones |
| Mi agenda | Selección explícita de actuaciones, planificación personal, resolución de solapes y continuidad | El usuario decide qué guarda y qué retira |
| Mis amigos | Asistencia declarada, coincidencias autorizadas y encuentros aceptados | No expone la agenda detallada sin permiso, ni la ubicación por defecto |

La experiencia esencial es local y no requiere cuenta, internet constante ni un proveedor adicional. La sincronización entre dispositivos y la coordinación social se incorporan según las fases A1–A3 de Mis amigos. Los datos públicos ya disponibles son la materia prima; no se consulta otra vez una fuente por usuario, favorito o apertura de pantalla.

## 2. Punto de partida real

Revisión de `develop` en `3237b9c`. Se conserva todo lo que funciona; no se crea una segunda implementación incompatible.

| Componente existente | Alcance constatado en el código | Oportunidad |
|---|---|---|
| `GlobalHome`, `ContinueAgendaSection` | Acceso rápido Mi agenda, selección de edición con conciertos guardados, tarjeta de continuidad, próxima actuación/en directo y conflictos | Convertir el acceso existente en una entrada global, sin eliminar los accesos por edición |
| `FestivalDashboard`, vistas por hora y escenario | Guardar actuaciones con horarios, filtrar favoritos, compartir/importar selección por edición mediante enlace | Mantener esta experiencia, integrar las selecciones tempranas y coordinar estados desde una sola fuente personal |
| `scheduleConflicts`, `FavoriteConflictDialog` | Detectar solapes en un día de la edición; sustituir, conservar ambos o cancelar al guardar | Reutilizar estas reglas, advertir cambios posteriores, validar cambio de jornada/zona para comparaciones globales |
| `PartialFestivalProgramme`, `BandFollowing` | Reparto día/escenario en carteles; permite seguir artistas sin guardar una actuación ficticia | Añadir una selección personal distinta del corazón, aunque no exista una actuación con horas |
| `FavoriteReminderManager`, `favoriteReminders`, `platform` | Aviso opcional 15 min antes de una actuación con horas; rama nativa y web con comprobaciones periódicas | Revisar hora del recinto y cambios de programación, limitaciones del navegador y entrega real en iOS/Android; no prometer notificaciones con la PWA cerrada |
| `storage`, `af_<editionId>_favorites` | Selecciones locales por edición y respaldo en memoria; sin sincronización entre dispositivos demostrada | Migración aditiva compatible y caché esencial con indicadores honestos |

No se ha comprobado en dispositivos físicos que toda la información necesaria esté disponible sin cobertura ni que los avisos se reciban con la aplicación cerrada. La fecha real de una actuación que cruza medianoche y la zona horaria del recinto requieren atención: el cálculo actual del recordatorio usa fechas locales del dispositivo, por lo que su corrección global no se presupone.

## 3. Modelo funcional y acciones

Tres intenciones que no deben confundirse:

1. **Seguir** (corazón): quiero conocer novedades del festival o de la banda.
2. **Guardar en Mi agenda** (acción de agenda, conservando el distintivo actual de actuación): quiero planificar esta aparición concreta. Se puede deshacer desde cualquier pantalla.
3. **Voy / Me interesa**: declaro mi intención de asistir a una edición; forma parte de Mis amigos desde A2. Guardar o seguir no la infiere.

El usuario no debería tener que escribir una banda, una fecha ni un escenario que ya conoce AgendaFest. En el cartel y en la ficha de banda puede guardar una aparición oficial; en la agenda completa puede guardar una actuación. Si una banda se presenta en varios festivales o en varias actuaciones del mismo festival, la elección debe ser inequívoca.

### Actualización de una selección

| Nivel de información oficial | Qué puede guardar el usuario | Cómo se presenta |
|---|---|---|
| 1 — Fechas y recinto | Edición como referencia de planificación (si se declara que va, cuando exista esa función); todavía no un concierto | Fechas de edición, sin inventar cartel ni día de actuación |
| 2 — Cartel | Aparición anunciada exacta | Banda y festival, «Día pendiente» |
| 3 — Día y escenario opcional | Aparición con día confirmado | Día y escenario cuando conste, «Horario pendiente» |
| 4 — Horarios reales | Actuación concreta | Inicio, fin, escenario, día de festival y hora local del recinto |
| 5 — Mapa | Lo anterior; encuentro con punto de reunión cuando exista A3 | Ubicación del punto del mapa, no GPS en directo |

La selección conserva una referencia estable. Para una aparición anunciada, usar edición, nombre oficial y fuente exactos; nunca solo el nombre ni solo la URL (Leyendas comparte URL para distintos artistas). Para una actuación con horario, usar edición + identificador inequívoco de actuación; la identidad de la banda sirve para relacionar información, no para mezclar actuaciones. Al publicarse un horario, trasladar una selección temprana a una actuación únicamente si la correspondencia es inequívoca y comprobada. Si hay varios pases o dudas, conservar la selección y pedir elegir; no seleccionar todos por defecto. Un cambio de horario/escenario actualiza los datos visibles sin perder la elección. La ausencia temporal en una consulta mantiene la última versión; una cancelación oficial se marca explícitamente, queda excluida de conflictos y avisos y permite retirarla de forma voluntaria.

## 4. Experiencia de uso y navegación

Diseño funcional aprobado, no maqueta de navegación definitiva: mismo patrón visual y etiquetas de la aplicación en ES/EN/FR. Evitar pantallas paralelas, números decorativos y duplicación de filtros.

### 4.1 Vista global: Mi agenda

- Acceso propio junto a los otros tres pilares, además de la tarjeta existente de continuidad cuando aporte valor.
- Vista inicial de **Próximamente**: ediciones con actuaciones o encuentros seleccionados y, cuando se implemente Mis amigos, ediciones con asistencia `Voy`. Fechas de edición ordenadas; dentro de ellas, selecciones con día/hora en orden cronológico. No inventar posición horaria para selecciones sin hora.
- Vista **Por festival / edición**: acceder a todos los planes personales de una edición; entrada directa a la agenda oficial para completar el plan.
- Vista **Histórico** (filtro): conserva las selecciones pasadas como planes, sin presentarlas como asistencia real ni añadirlas automáticamente a la próxima edición. El estado vacío global propone explorar festivales y guardar una actuación; no requiere registro.
- Sugerencias separadas y claramente no guardadas: bandas seguidas que figuran en ediciones seguidas, calculadas sobre la información local del catálogo. No hay altas automáticas. Valorar sugerencias agrupadas y limitadas para no inundar la vista.
- Un resumen de acceso rápido puede mostrar el próximo concierto con hora confirmada y los pendientes de horario, evitando una cuenta atrás basada en horas supuestas.

### 4.2 Vista personal de una edición

- Cabecera con día actual o próximo día disponible, filtros por día/escenario y acceso al cartel/programa completo. Dos formas coherentes: **Mi selección** y **Programa completo**. Con horarios reales se conservan las vistas por hora y escenario; con día asignado se usa la representación parcial existente.
- Las bandas con día confirmado pero sin hora se agrupan en su día, ordenadas por nombre (o criterio visible), sin eje horario falso. Las bandas sin día aparecen en «Pendientes de fecha» al final de esa edición. Escenario desconocido se etiqueta como pendiente.
- En el detalle de una selección aparecen banda, fecha, escenario, hora si consta, fuente oficial y estado; posibilidad de retirarla. Botón de seguir banda separado. Enlaces al festival, la banda y entradas oficiales de la edición, sin trackers.
- Durante el festival, destacar «Ahora» y «A continuación» únicamente con referencias temporales válidas; modo de lectura rápida con alto contraste, pulsación cómoda y texto legible. Horas del recinto claramente indicadas (incluido cambio de día civil tras medianoche).
- Si el usuario vuelve a abrir la agenda oficial de la edición, el estado de guardado y la selección personal deben coincidir con Mi agenda.

### 4.3 Ejemplo de recorrido (cartel parcial)

El cartel de Z! Live anuncia Amon Amarth para el 18 de junio y Silver Stage, sin horario en los datos revisados de referencia del piloto. El usuario guarda esa aparición. Mi agenda muestra el día, el festival, el escenario y «Horario pendiente», independientemente de si sigue a la banda. Cuando exista una hora oficial y se identifique la actuación inequívoca, el mismo elemento se completa. No se fija una hora de recordatorio antes de conocerla.

## 5. Solapamientos, cambios y recordatorios

| Situación | Respuesta funcional |
|---|---|
| Dos conciertos con horas confirmadas que se solapan | Aviso con minutos de coincidencia; conservar el diálogo existente: sustituir selecciones en conflicto, mantener ambas, cancelar. La decisión es del usuario |
| Dos bandas el mismo día pero sin hora | No declarar solape ni compatibilidad; indicar que el análisis está pendiente |
| Cambio de horario o escenario después de guardar | Mantener la selección y señalar el cambio relevante; recalcular conflictos y recordatorio válido; no borrar otra elección por iniciativa de la app |
| Festivales en fechas coincidentes y recintos distintos | Mostrar coincidencia de fechas como aviso de planificación si el usuario ha guardado citas o marcado asistencia; no afirmar que el desplazamiento es imposible ni inventar tiempos de viaje |
| Cancelación confirmada | Mostrarla en el elemento guardado y desactivar avisos/conflictos de esa actuación |
| Aviso antes del concierto | Reutilizar el recordatorio local, 15 min por defecto y voluntario mediante ajuste. Respetar permisos y comprobar zona horaria, cambio de jornada, edición + actuación y reprogramación. No avisar para hora desconocida, cancelación, selección eliminada o tiempo ya pasado |

Si el viaje cruza zonas horarias, visualización en hora del recinto con unidad explícita; comparación global de intervalos con instantes inequívocos. Para la primera entrega local, mantener el cálculo intrafestival ya existente y evaluar la comparación temporal entre ediciones; no trasladar a otros festivales una regla que solo funciona en el mismo día de programa.

Los avisos de nuevas bandas o cambios de programación con aplicación cerrada no son equivalentes a una notificación local de concierto. La fiabilidad física y las limitaciones de iOS/Android/PWA se validarán en su bloque; no se requiere enviar push comerciales ni activar proveedores para el núcleo local.

## 6. Mi agenda y Mis amigos

La agenda personal no necesita un backend social para empezar. Las capacidades sociales siguen las decisiones ya aprobadas:

- A1: sincronización opcional de selecciones entre dispositivos mediante cuenta de correo con enlace mágico; preservar favoritos ya guardados.
- A2: ver asistencia e intereses en común con amigos aceptados, según preferencias. La asistencia es explícita. No mostrar un plan detallado por defecto.
- A3: comparativa voluntaria por edición (por cartel, día o hora según información oficial), encuentros con respuestas rápidas y nota fija. Una propuesta recibida no se convierte en cita confirmada automáticamente. Una aceptación propia puede añadir el encuentro como elemento distinto de un concierto: lugar, día/hora si constan y estado de respuesta. Puede visualizarse en Mi agenda y Mis amigos sin duplicar la cita ni alterar el concierto.
- Baja de amistad, bloqueo y revocación prevalecen sobre compartir; los datos compartidos retirados se ocultan o purgan en la próxima conexión. La información ya descargada en un dispositivo desconectado no admite revocación instantánea; se muestra la antigüedad y se minimiza su caché. Los planes propios no se borran por una ruptura de amistad.
- No hacer públicas las agendas ni convertir la ubicación GPS en parte imprescindible. Ubicación voluntaria temporal sigue reservada a Fase B.

La aplicación ya permite compartir por enlace una selección de actuaciones con horarios de una edición. Distinguir esta copia explícita y reenviable, que debe mostrar qué contiene y no incluir información privada de amigos, del acceso revocable a una agenda social. No confundir importar/agregar una copia con sincronizarla. La importación conserva las opciones y confirmaciones existentes.

## 7. Sin cobertura, persistencia y mínimo consumo

- Preparar la consulta de las ediciones seleccionadas con el último programa válido, incluidas las actuaciones guardadas, sus datos esenciales, escenarios y encuentros previamente sincronizados. La app ha de poder abrirse y consultar el plan en modo avión después de haberlo cargado. Mostrar última actualización y elementos pendientes.
- Añadir/quitar selecciones propias offline; cambios locales visibles inmediatamente. Si hay cuenta y conectividad posterior, sincronizar por cambios de elemento, no subiendo la agenda entera. Un evento de retirada explícita no puede resucitar por una copia antigua. Si un alta y una baja de la misma selección compiten, aplicar una regla determinista verificable (pendiente de diseño técnico) sin borrar otras selecciones.
- No duplicar el catálogo por usuario en el futuro backend; mantener referencias pequeñas y reutilizar el seguimiento oficial, caché pública y consultas agregadas. Una agenda puede actualizarse cuando cambia la fuente o al reconectar, no por una petición a cada organizador por usuario.
- Migra las actuaciones guardadas por edición de la versión actual sin cambiar la identidad seleccionada ni perder historial. No borrar las claves anteriores durante una transición no validada; compatibilidad con los datos anteriores y rollback.
- Los límites del almacenamiento del navegador son reales: distinguir caché local persistente de respaldo de sesión y no afirmar disponibilidad offline si no se ha descargado contenido. Sesión cerrada y almacenamiento en dispositivo compartido: conservar o limpiar solo según la decisión del usuario, de acuerdo con Mis amigos.

## 8. Entrega por bloques

Los tres primeros bloques forman la base de agenda de la beta; la integración social requiere las fases de Mis amigos. El diseño está aprobado; la implementación de cada bloque requiere autorización expresa.

| Bloque | Entrega prevista | Criterio de aceptación |
|---|---|---|
| MA1 — Agenda unificada local | Vista global y por edición, reutilizar accesos, migración conservadora de favoritos con horarios, guardar/quitar aparición sin día o con día sin hora | Una persona sin cuenta guarda selecciones en dos ediciones, abre Mi agenda, recarga y conserva todas, incluida una sin horario; no toca Mis bandas |
| MA2 — Planificación verificable | Evolución de cartel a horarios, conflictos, cambios de programa, estado «ahora/próximo», recordatorio local y consulta esencial offline | Cambio inequívoco conserva selección, ambiguo solicita decisión, solape solo con horas válidas, cancelación no avisa, recorrido modo avión en iOS y Android reales |
| MA3 — Sincronización opcional (A1) | Integración con cuenta y sincronización de elementos; preservación y fusión segura | Dos dispositivos / navegadores, selección y baja offline, reconexión sin duplicados ni resurrección, borrado de cuenta sin pérdida silenciosa local |
| MA4 — Agenda social (A2–A3) | Coincidencias permitidas, agenda comparada opt-in y encuentros aceptados, consulta offline de datos permitidos | Dos amigos comparan planes, aceptan un encuentro, se modifica una agenda y se revoca compartir; sin accesos no autorizados |
| Evolutivo | Exportación unidireccional a calendario personal (.ics o mecanismo nativo a decidir), prioridad de actuaciones, alertas push de cambios, logística/tiempos de desplazamiento, conciertos independientes | Diseños propios, alcance y coste aprobados. No confundir exportación inicial con sincronización bidireccional de calendarios |

Sin iniciar proveedores ni generar suscripciones, monitores o gastos. Primero MA1 con fuentes existentes y pruebas del piloto; coordinar MA2–MA4 con diseño técnico de Mis amigos, no crear servicios duplicados. El eventual enlace oficial de entradas desde una edición/actuación es compatible con un modelo futuro de afiliación, pero no se registra conducta social ni se activa atribución o venta.

## 9. Validación y casos límite

- Dos ediciones distintas con una banda de mismo nombre y sin identidad verificada no se unen; dos artistas de Leyendas con una misma URL de cartel no comparten selección.
- Una aparición con dos pases oficiales posteriores plantea elección independiente: conservar la original pendiente, sin unificación por nombre.
- Seguimiento de banda/festival y asistencia `Voy` no añaden conciertos; quitar una selección no deja de seguir a la banda. Filtro global no altera el detalle ni las claves de agenda histórica.
- Día sin escenario; escenario sin hora; cartel aún sin día; ausencia de actualización; cambio oficial de fecha; cancelación; aparición en varios escenarios.
- Sesión programada de jueves que empieza a la una del viernes: instante correcto en la zona del recinto, sin doble recordatorio. Dispositivo en otra zona; ambos intervalos confirmados contiguos no se solapan; citas de dos ediciones se ven como tales.
- Si no hay horas, ausencia de solapamiento calculable no significa «Sin solapes». Si hay aviso para horario anterior, cancelarlo antes de reprogramarlo. Avisos voluntarios y ausencia de duplicados.
- Reapertura y edición offline, cambios independientes en dos dispositivos y retirada explícita que no resucita. Diferenciar caché no descargada, obsoleta y cuenta desconectada. Sin prometer revocación instantánea offline.
- Pruebas de comparación con agendas históricas de Excel, programación parcial de Graspop/Hellfest/Z! Live/Leyendas, carteles sin reparto y edición solo con fechas; verificar el catálogo real actualizado, sin asumir que una fusión de código equivale a importación efectiva.
- Misma etiqueta/estado en Mi agenda, ficha de festival y ficha de banda; los cuatro pilares permanecen independientes, accesibles y funcionan en tamaños móvil y escritorio.

## 10. Decisiones funcionales aprobadas

El usuario ha aprobado el diseño como conjunto, con estas concreciones explícitas:

| Decisión | Opción aprobada | Opción no priorizada |
|---|---|---|
| A. Selección antes de horarios | Guardar apariciones oficiales aun sin día confirmado; completarlas al publicarse reparto/horario inequívoco | Reservar Mi agenda a horarios completos, no recomendado porque gran parte de 2027 aún no tiene horas |
| B. Vista global | Incluir selecciones y encuentros propios/aceptados; ediciones con asistencia Voy cuando exista; sugerencias de bandas en un apartado separado, sin altas automáticas | Incluir automáticamente todos los festivales o bandas seguidos, no recomendado (confunde seguir con planificar) |
| C. Avisos y exportación | Recordatorio local voluntario de 15 min en MA2; exportación al calendario personal como evolutivo, sin importar contactos/calendarios ni sincronización bidireccional inicial | Diferir también los recordatorios o incluir exportación inicial si se prioriza expresamente |
| D. Alcance y comunidad | Núcleo local sin cuenta primero; sincronización y amigos en bloques compartidos; conciertos independientes quedan para una decisión futura | Ampliar desde el comienzo al catálogo de conciertos independientes y calendario externo, no recomendado por alcance y coste |

Aprobado y registrado por decisión 35. Siguiente: concretar la navegación y la arquitectura compartida con Mis amigos antes de iniciar MA1. No iniciar implementación ni despliegue sin la autorización correspondiente.
