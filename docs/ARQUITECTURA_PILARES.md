# AgendaFest — arquitectura técnica de los cuatro pilares (propuesta)

22 de diciembre de 2026 · Complemento de NAVEGACION.md, MI_AGENDA.md y MIS_AMIGOS.md. Base de código: develop 20e3eb27; main b158e5ca (mismo árbol 343b745a). Bloque N autorizado e implementado en develop; el resto del diseño aún no implementado. Sin proveedor, coste, cuenta real ni cambios de producción. La validación del prototipo y cada bloque de implementación precisan decisión del usuario.

## 1. Navegación / composición
- Conservar React + TypeScript + Vite + Capacitor; no incorporar un framework adicional por la navegación. App mantiene una única carga/copia del catálogo y directorios. Extraer contenedor AppShell con HomeHeader y navegación principal compartida: Inicio, Festivales, Bandas, Agenda, Amigos. Barra inferior móvil con área segura y destinos táctiles ≥44 px; horizontal escritorio. Títulos completos. Menú solo para ajustes, idioma, noticias, instalación, créditos y compartir.
- Estado de navegación tipado: sección raíz, detalle (editionId o referencia exacta de banda), pestaña dentro de detalle, origen/retorno, filtros/scroll de sesión. Resolver enlaces existentes antes de crear rutas nuevas; mantener enlaces de favoritos por edición y arranque normal Inicio. Sin montar cinco copias del catálogo ni volver a consultarlo por navegación. Las fichas existentes y sus seis pestañas permanecen compartidas.
- Reutilizar GlobalHome (descubrimiento y siguiente selección), MyFestivalsSection + FestivalExplorer, MyBandsSection + BandCollection y las vistas de horario. Separar vista global Mi agenda; antes de A1, Mis amigos explica que no está disponible, sin botones de autenticación/invitación fingidos. Carga diferida de comunidad y detalles, conservar filtros al regresar. ES/EN/FR y foco/teclado/lector/retroceso/zoom.
- Prototipo HTML independiente, no parte del bundle: contiene cuatro festivales de muestra, recursos gráficos existentes, dos bandas y un estado social ficticio explícito. No sustituye las fichas ni activa servicios. Estado de sesión aislado; no usa almacenamiento real de AgendaFest. El prototipo no contiene todo el programa ni representa un fallo de las fuentes cuando omite un día.

## 2. Modelo y responsabilidades
| Registro | Clave estable | Datos mínimos / regla |
|---|---|---|
| Festival | festivalId | seguimiento distinto de asistencia |
| Edición | editionId | festivalId, fechas, recinto, zona IANA validada; nunca inferir zona del dispositivo |
| Identidad musical | artistId (si vinculada) | redirecciones conservadas; nombre no es clave de relación |
| Aparición oficial | editionId + referencia exacta de fuente (nombre exacto + URL normalizada con algoritmo existente) | fecha/escenario nullable, sourceRevision; no contiene hora inventada |
| Actuación horaria | editionId + actId vigente | inicio/fin local y fecha real + zona; conversión UTC solo con zona verificada |
| Seguimiento | festivalId o BandReference (artistId confirmado cuando resuelva) | intención de interés, no modifica agenda |
| Selección personal | selectionId estable | referencia de aparición/actuación, instantánea mínima de respaldo, estado resolved/pending/ambiguous/cancelled, revisión fuente; elegir una actuación explícita si hay ambigüedad |
| Asistencia | accountId + editionId | Voy / Me interesa / sin indicar; A2 |
| Relación | par canónico de accountId | aceptación mutua; bloqueo unilateral separado |
| Encuentro | meetingId | editionId, organizador, destinatarios/grupo, punto textual o plano oficial, hora opcional, respuesta por participante; A3 |

Catálogo e identidad son datos de lectura compartidos; las selecciones, seguimientos, asistencia y encuentros son datos personales. No replicar catálogo por usuario. Propuesta de capas: servicios existentes de catálogo/directorio → índice de ediciones/apariciones memoizado → repositorio personal tipado → selectores de vistas. Una transacción de selección produce una notificación a todos los consumidores; seguir o asistir nunca crea selecciones. Los rangos de fechas se mantienen en calendario de recinto; rendimientos medidos al integrar, no prometer velocidad por anticipado.

## 3. Migración y offline (MA1/MA2)
- Inventariar claves af_followed_festivals, legado af_followed_editions, af_followed_bands_v1 y af_<editionId>_favorites. Reutilizar readFollowedFestivals y resolución de bandFollowing; no reescribir fuentes. Persistencia MA1 mediante adaptador compatible con storage existente, una versión de esquema explícita; antes de migrar copiar registros, validar, migrar idempotentemente por clave exacta, comparar conteos y solo marcar versión tras lectura coherente. Preservar favoritas sin correspondencia como pendientes y permitir retirar; no fusionar por nombre. Mantener compatibilidad con enlaces existentes y evitar escritura doble incoherente; elegir una fuente canónica por tipo y acceso legado de lectura.
- Persistencia de selección como registro (no sobrescribir agenda entera). Evaluar IndexedDB/adaptador nativo para transacciones/outbox cuando MA2/A1 lo requiera; no afirmar persistencia si solo funciona el respaldo en memoria. Si cuota o I/O falla, avisar y mantener sesión, no declarar guardado durable.
- Offline: caché de interfaz y últimas fuentes públicas válidas mediante mecanismos PWA/Capacitor a verificar, más selección mínima y actualización incremental. Fecha última descarga, estado de datos no descargados/obsoletos, no confundir falta de red con cancelación. Prueba real en iOS/Android antes de prometer avisos o uso en recinto.
- Resolver asignación nueva solo con correspondencia exacta inequívoca; múltiples actuaciones => pedir elección. Días/escenarios sin horas permiten selección pero no cálculo de solapes. Detectar intervalos reales, incluidos cruces medianoche y cambios de horario, utilizando zona del recinto validada y pruebas. Recordatorio 15 min voluntario MA2, permisos y comprobación en dispositivos.

## 4. Contrato de sincronización opcional (A1 / MA3)
Propuesta agnóstica al proveedor, no servicio desplegado. Cuenta opcional por enlace mágico (correo no visible a terceros). Separar identidad de autenticación y perfil público mínimo. Datos locales sin cuenta utilizables íntegramente; no pedir login para navegar.
- Cliente conserva registro de operación por entidad: opId idempotente, tipo, entityId, intención upsert/delete, baseRevision, payload mínimo. Cola local y ack; servidor asigna revisión monotónica por cuenta/entidad, rechaza operaciones no autorizadas, aplica restricciones de unicidad y entrega cambios por cursor. Eliminaciones usan tombstone para evitar resucitar registros en otro dispositivo; reglas de retención y reconciliación al caducar cursor deben definirse antes de implementar. Conflictos simultáneos de la misma entidad no se resuelven por reloj manipulable del cliente; diferenciar primera fusión aditiva de cambios posteriores, validar política de resolución y exponer conflicto cuando sea necesario.
- Primer login: mostrar qué se sincronizará, fusión aditiva por identificador estable, deduplicación, nueva lectura y confirmación; cerrar sesión no borra silenciosamente planes. En dispositivo compartido opción de limpiar copia de cuenta y caché social. Borrado real de cuenta revoca sesiones, invitaciones y datos personales, con procedimiento para artefactos compartidos/copias y prueba verificable.
- Catálogo público: reusar caché y actualización actual, petición condicional si fuente la admite. Social: cargar solo sección/contexto autorizado, paginar y acotar; suscripciones en tiempo real no por defecto. Sin notas de amigos o datos privados en repositorio ni telemetría de ubicación.

## 5. Comunidad segura (A2–A3)
Servidor autoritativo: acceso por autenticación y relación aceptada, ausencia de bloqueo, preferencias vigentes y pertenencia/destinatarios; comprobar en cada operación, no solo en UI. Invitaciones aleatorias de un solo uso/caducidad, revocables, límites de abuso. No búsqueda pública por correo/alias en beta. Asistencia y bandas comunes compartidas con amigos según decisión 33; detalle de agenda opt-in, permitir revocación por edición. Comparar solo artistId resuelto o misma referencia de aparición exacta. Bloqueo/denuncia y permisos de encuentros con grupos comunes. Caché social separada por cuenta, invalidar al revocar/recuperar conectividad y caducidad; no prometer revocación instantánea de una copia sin conexión. Ubicación temporal Fase B: destinatarios explícitos, caducidad y eliminación de coordenadas, sin monitorización permanente ni monetización.

## 6. Presupuesto y monetización
No contratar backend por anticipado ni fijar coste sin contrastar volumen (MAU, relaciones, operaciones, almacenamiento, correo de autenticación y egreso), límites, región/retención, seguridad, coste por exceso y salida/exportación. Antes de A1 comparar alternativas y verificar precios/condiciones oficiales entonces, estimar piloto/beta/crecimiento. Enlace oficial de entradas permanece en cada edición; futura atribución opcional por acuerdo, configuración por edición y comprobación de destino; sin seguimiento de ubicación/amistades ni pago integrado en este alcance.

## 7. Bloques y puertas de aceptación
| Bloque | Entrega | Criterio |
|---|---|---|
| N | AppShell y rutas/destinos reutilizando vistas | mismo catálogo y favoritos; regreso al contexto, enlaces anteriores, ES/EN/FR, móvil 320/390 px y escritorio sin solapes; Amigos honestamente no disponible |
| MA1 | repositorio de selección y vista global | guardar/retirar desde ficha y programa, sincronía de estados, aparición sin hora y actualización inequívoca; legado y favoritos intactos |
| MA2 | cambios, conflictos, avisos y offline | cruces de zona/medianoche, sin horas ficticias, aviso voluntario, prueba sin señal en móvil real |
| A1/MA3 | cuenta y sincronización | primer login aditivo, segundo dispositivo, concurrencia, borrado y revocación; autorización previa de proveedor y costes |
| A2 | amistades y asistencia | invitación QR/enlace, permisos en backend, bloqueo y coincidencias sin homónimos |
| A3/MA4 | grupos, agenda compartida y encuentros | encuentro único visible en agenda/amigos, aceptación, privacidad granular y último estado offline |

Pruebas dirigidas + CI integral por bloque conforme AGENTS; promoción solo por PR y autorización después de CI. No tocar monitores o enriquecimiento para implementar navegación. No se afirma que el prototipo valide el diseño en dispositivos físicos ni que estas propuestas estén implementadas.
