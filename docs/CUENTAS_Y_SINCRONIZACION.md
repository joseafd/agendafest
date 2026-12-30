# Cuentas opcionales y sincronización de AgendaFest

Análisis del 29 de diciembre revisado el 30 de diciembre de 2026 para el alcance de la decisión 77. Complementa [Arquitectura de los pilares](ARQUITECTURA_PILARES.md) y [Mis amigos](MIS_AMIGOS.md). No se ha abierto ningún proyecto externo. Los costes son escenarios de planificación en dólares estadounidenses antes de impuestos.

El [diseño del piloto](PILOTO_CUENTAS.md) concreta las claves, los permisos, la identificación y los pasos previos a la activación del servicio. Para dimensionar las altas, aplicar también el límite horario de autenticación.

## Recomendación

Mantener el catálogo público y Studio separados de las cuentas. Probar PostgreSQL gestionado en una región de la UE, con Supabase Auth por enlace de correo, y un servicio de correo transaccional propio del proyecto. La agenda privada debe funcionar aunque falle el proveedor. Antes de contratar, probar el volumen del festival, las políticas entre usuarios y la restauración de una copia. Alternativa evaluada, Firebase Auth con Firestore.

| Criterio | Supabase | Firebase |
|---|---|---|
| Piloto | Free incluye 50.000 usuarios activos mensuales, 500 MB de base y 5 GB de transferencia saliente. Pausa tras una semana de inactividad. | Firestore incluye una base con 1 GiB, 50.000 lecturas y 20.000 escrituras diarias y 10 GiB de salida al mes. |
| Acceso por correo | El servidor incluido solo admite direcciones autorizadas y actualmente dos mensajes por hora. Usar SMTP externo y revisar también el límite de Auth, inicialmente 30 por hora si se configura desde el panel. | Spark envía cinco correos diarios de inicio por enlace. Blaze admite 25.000 al día. Generar enlaces y enviarlos son operaciones con límites diferentes. |
| Relaciones y permisos | Restricciones únicas y transacciones en PostgreSQL. Políticas por fila y vistas de datos mínimos. | Documentos con reglas por usuario. Presupuestar lecturas de comprobación, consultas, índices y actualizaciones de vistas compartidas. |
| Sin conexión | Adaptador con cola explícita y cursores sobre el almacenamiento local. | Persistencia web opcional. Resolver escrituras concurrentes del mismo documento exige precaución, ya que prevalece la última escritura. |
| Crecimiento | Pro desde 25 USD al mes con el primer proyecto, 100.000 usuarios activos al mes, 8 GB de disco y 250 GB de salida. | Blaze factura según región, operaciones, almacenamiento y tráfico. Medir la distribución real de lecturas antes de estimar el gasto. |

La ventaja de PostgreSQL para esta beta es concentrar invitaciones, amistades, bloqueos y permisos por edición en una transacción. Firebase sigue siendo viable si se prioriza el soporte de sincronización del cliente. El límite de correos de Spark afecta al método de acceso elegido.

Para el piloto sin inversión, consultar la [auditoría de infraestructura](INFRAESTRUCTURA_COSTE_CERO.md). Amplía los supuestos de disco y correo y distingue la posibilidad de usar Free de la conveniencia de pagar por continuidad.

## Presupuesto reproducible

Hipótesis por persona activa al mes, no mediciones de producción. Dos correos, 20 sesiones, 20 lecturas y 4 escrituras por sesión, 2 MB de salida y 100 KB de datos persistentes por cuenta. Un mes de 30 días y unidades decimales. Se excluyen vídeos y fotos del catálogo. La estimación de disco supone tantas cuentas totales como activas y debe sustituirse por el total histórico real, índices, copias, eventos de borrado y margen.

| Escenario | Activos | Correos/mes | Lecturas y escrituras diarias medias | Disco / salida mensual | Base estimada Supabase + Resend |
|---|---:|---:|---:|---:|---:|
| Piloto cerrado | 100 | 200 | 1.333 / 267 | 10 MB / 0,2 GB | 0 USD si se respetan los límites y se acepta la pausa |
| Beta | 1.000 | 2.000 | 13.333 / 2.667 | 100 MB / 2 GB | 25 USD con correo gratuito o 45 USD con correo Pro |
| Crecimiento | 10.000 | 20.000 | 133.333 / 26.667 | 1 GB / 20 GB | Desde 45 USD, antes de ampliar cómputo |

Resend gratuito incluye 3.000 envíos al mes con 100 al día. Pro parte de 20 USD por 50.000 al mes y cobra 0,90 USD por millar adicional. En Supabase Pro, los excesos publicados son 0,00325 USD por usuario mensual, 0,125 USD por GB de disco y 0,09 USD por GB de salida sin caché. Los importes de la tabla son bases, sin dominio, impuestos, funciones adicionales, soporte, monitorización ni entornos extra.

**Prueba de pico.** Si 300 asistentes piden acceso en 15 minutos, se necesitan 20 envíos por minuto de media. La cuota diaria gratuita de correo se agota y el límite inicial por hora de Auth también. Antes de una beta pública, probar los dos límites, entregabilidad y reenvíos con cuentas de ensayo. No exigir un nuevo acceso para consultar el plan precargado en el recinto. Medir mensajes por minuto, errores, latencia, cola pendiente y coste por mil asistentes. Alertar al 70 % y 90 % del presupuesto. Evitar consultar todas las agendas del festival para mostrar una coincidencia.

### Decisión técnica pendiente y sensibilidad del coste

Mantener Supabase con PostgreSQL y Resend como primera opción de ensayo. El argumento es la capacidad de resolver en una transacción la aceptación de una invitación, la relación, los permisos y las revocaciones. No se ha medido una ventaja de precio frente a Firebase. Con los supuestos de 1.000 activos, Supabase Free y Resend Free cabrían por volumen medio. Los 25 USD presuponen elegir Pro para evitar la pausa y disponer de copias diarias. Los 45 USD incluyen también el correo Pro para absorber picos. No reservar capacidad basándose solo en usuarios mensuales.

| Prueba de sensibilidad | Resultado calculado | Implicación |
| --- | --- | --- |
| 1.000 activos, dos mensajes al mes, reparto uniforme | 67 mensajes al día de media | Dentro de 100 diarios, pero el promedio oculta ráfagas. |
| 300 solicitudes en 15 minutos más 20 % de reenvíos | 360 correos, 24 por minuto de media | El plan gratuito de Resend no cubre esa jornada. Ajustar también el límite horario de Auth para cubrir la ventana completa y el resto de solicitudes. |
| 10.000 activos abren la app en cinco minutos, una consulta agrupada por apertura | 33,3 consultas por segundo de media. Cuatro consultas por apertura darían 133,3 | Ensayar ambas cargas y una reconexión simultánea. Medir antes de aumentar la máquina. |
| 10.000 activos y 100.000 cuentas históricas a 100 KB | 10 GB estimados antes de índices | Supera los 8 GB incluidos aunque sobren usuarios activos. Verificar disco, índices y política de ampliación. |
| Firestore con 10.000 activos y consumo uniforme durante 30 días | 4 millones de lecturas y 800.000 escrituras. Tras la cuota diaria quedarían 2,5 millones y 200.000 de pago | Con las tarifas de referencia mostradas de 0,03 y 0,09 USD por 100.000, las operaciones sumarían 0,93 USD. Es un subtotal ilustrativo, no un presupuesto regional ni el coste total de Firebase. |

En Firestore calcular por día la suma de los excesos sobre las cuotas, sin trasladar sobrantes. Con esas mismas operaciones repartidas en solo cuatro días se facturarían 3,8 millones de lecturas y 720.000 escrituras, unos 1,79 USD con las tarifas indicadas. Añadir lecturas de reglas, índices, reconexiones, funciones, autenticación, transferencia, copias y almacenamiento según región y configuración. Recalcular ambas alternativas con una traza equivalente antes de contratar. [Precios por región de Firestore](https://cloud.google.com/firestore/pricing).

### Adaptación al proyecto

El almacenamiento actual de storage.ts puede continuar en memoria cuando localStorage falla. Esa sesión no equivale a una escritura duradera. El adaptador propuesto debe distinguir cambios en memoria, confirmados en el dispositivo y confirmados por el servidor. Si no puede persistir la cola, avisar y conservar el origen sin marcar la migración como completada.

Separar lectura pública del cartel, datos propios y proyecciones sociales permitidas. Calcular coincidencias por edición sobre referencias estables. Traer solo diferencias al abrir la edición, volver a primer plano o recuperar red. Agrupar las consultas de la pantalla y escalonar los reintentos. Reservar la actualización inmediata para cambios que afecten a una quedada abierta. No descargar una agenda oculta para filtrar después en el móvil.

## Contrato de datos propuesto

| Entidad | Clave y regla |
|---|---|
| Perfil | ID interno de cuenta. Alias, nombre y avatar opcional. El correo se queda en autenticación. |
| Seguimientos y agenda | Usuario y festival o artista acreditado para seguimientos. Usuario, edición y actuación para horarios. Para carteles incompletos conservar la referencia de aparición hasta disponer de una correspondencia única. Nunca unir por nombre. |
| Asistencia | Usuario y edición, con Voy, Me interesa o Sin indicar. Independiente de los seguimientos y de la agenda. |
| Amistad e invitación | Una pareja ordenada por IDs. Invitación revocable, uso único y caducidad propuesta de 48 horas. Consumir y aceptar en una transacción. |
| Privacidad y bloqueo | Propietario, destinatario, edición y permiso. Denegación y bloqueo prevalecen. Por defecto, amistad aceptada comparte asistencia visible y bandas en común. La agenda permanece privada. |
| Quedadas | ID estable, edición, organizador, destinatarios, lugar y hora local con zona o referencia a actuación. Una respuesta por destinatario. Revisar cambios de hora con el organizador. |
| Operaciones | Usuario, dispositivo, identificador único de operación, entidad, revisión base, cambio y revisión del servidor. Los reintentos devuelven la confirmación previa. |

### Recorrido de sincronización

1. **Sin cuenta.** Conservar el acceso local. No subir favoritos, horarios, contactos ni ubicación. La cuenta es opcional.
2. **Entrada con cuenta.** Recuperar automáticamente sus datos y reanudar únicamente su cola. Una cuenta nueva empieza vacía. Los datos anónimos de prueba quedan fuera. No pedir migración ni confirmación de titularidad de esos datos.
3. **Edición local.** Registrar cambio y operación pendiente juntos en una transacción de IndexedDB mediante el adaptador de almacenamiento. Aislar cuentas. El servidor comprueba permisos, revisión e idempotencia. Confirmar por operación y descargar diferencias por cursor. Reintentar con espera progresiva.
4. **Conflicto.** Fusionar entidades independientes. Ante dos cambios incompatibles sobre el mismo registro, devolver la versión actual y pedir elección. Un borrado confirmado no se deshace por un dispositivo antiguo. Propuesta de 30 días para marcas de borrado. Con cursor caducado, releer una instantánea y reconciliar aparte la cola pendiente.
5. **Sin cobertura.** Mostrar la última actualización y diferenciar una respuesta pendiente de otra recibida. Invitaciones y alta de quedadas requieren red. Al reconectar, comprobar bloqueos, expiraciones y permisos antes de mostrar o enviar datos compartidos. Retirar las copias revocadas. Ningún dispositivo desconectado conoce una revocación remota al instante.
6. **Salida y borrado.** Al salir retirar de la vista el perfil y limpiar credenciales y datos de terceros. Aislar los cambios pendientes hasta que vuelva su titular. Permitir quitar la copia del dispositivo sin borrar la cuenta. Al borrar la cuenta revocar sesiones, permisos, relaciones e invitaciones y eliminar datos propios sincronizados. Documentar la caducidad de copias antes de abrir la beta.

### Seguridad y salida del proveedor

Proponer Frankfurt para el proyecto principal. Revisar antes del alta los contratos de tratamiento, subencargados, ubicaciones de copias y correo y plazos de retención. La región de la base por sí sola no acredita el tratamiento completo. Separar datos privados de recursos públicos. Las rutas privadas de API, autenticación e invitación deben excluirse de la caché general del trabajador de servicio, incluso si se sirven desde el mismo origen. Evitar registrar enlaces de acceso, códigos o datos de agenda en analítica.

Aplicar autorización en servidor a cada consulta, con políticas por fila y sin claves privilegiadas en clientes. Los enlaces de acceso solo vuelven a destinos autorizados. Separar enlaces de amistad y autenticación. Devolver únicamente coincidencias permitidas, sin listas completas, recuentos ocultos ni inferencias de tiempo libre. Limitar solicitudes y habilitar bloqueo y denuncia. No incluir GPS en esta fase.

Mantener migraciones SQL versionadas, exportación de datos propios y copias restaurables en un PostgreSQL de ensayo. Separar el ID interno del identificador del proveedor de autenticación. Probar restauración y reasociación de cuentas antes de aceptar dependencia del proveedor.

### Criterios de paso

- **A1**. Dos dispositivos y una cuenta, sin duplicados al reintentar, sin pérdida tras interrupción y sin resucitar borrados. Probar cierre de sesión en dispositivo compartido, exportación y borrado.
- **A2**. Tres cuentas de prueba. A y B son amigos, C no tiene permiso. C no obtiene agenda, recuentos ni respuestas. Dos usos simultáneos de una invitación solo crean una amistad. Bloquear retira el acceso incluso por enlace directo.
- **A3**. Comparación de agendas limitada a la edición autorizada, homónimos separados y respuesta sin señal enviada una sola vez. Un bloqueo sobrevenido impide reenviar la respuesta. Cambio de hora sin duplicar la cita.
- **Antes de contratar**. Validar picos, reglas de retención y coste máximo con tráfico sintético autorizado. No se ha iniciado ninguna de estas pruebas con servicios externos.

## Ensayo local de migración y sincronización

Primera entrega de la fase local, 30 de diciembre de 2026. No existe aún registro en la aplicación. La identificación por usuario y dispositivo de las pruebas separa estados y no sustituye a la autenticación. No hay servidor externo, carga automática al arrancar, cambios de proveedor ni escrituras sobre la agenda original.

### Auditoría de datos personales

| Datos | Origen | Criterio de importación |
| --- | --- | --- |
| Festivales seguidos | af_followed_festivals | ID de festival. Si falta la clave, usar la relación conocida entre edición antigua y festival. Una lista vacía explícita prevalece. |
| Ediciones | af_explicit_followed_editions y af_followed_editions | Conservar la edición aunque no haya correspondencia actual. Marcar los casos heredados sin festival para revisión. |
| Preferencia | af_preferred_festival | Referencia singular, independiente de la asistencia. |
| Bandas | af_followed_bands_v1 | Directorio acreditado cuando esté disponible. En otro caso, referencia de artista, aparición con fuente o actuación concreta. No fusionar por nombre. |
| Cartel sin horario | af_agenda_announced_v1 | Validar la versión, conservar referencia a la fuente y el nombre normalizado. Con enlace confirmado, agrupar por actuación de esa edición. |
| Conciertos con horario | af_&lt;edición&gt;_favorites | Mantener por edición y actuación, incluidas ediciones ausentes del catálogo activo. Aplicar solo sustituciones ya acreditadas. |

Las apariciones canceladas, suspendidas o provisionales permanecen en la copia de origen para revisión y quedan fuera de las selecciones activas. La vista previa se detiene si falla la lectura, se detecta almacenamiento solo en memoria o un formato inválido. Se excluyen cachés del catálogo, filtros, avisos del dispositivo, idioma, sesión y credenciales. El respaldo local incluye las claves originales seleccionadas. No se envía al simulador de servidor.

### Componentes y pruebas

- personalImport.ts conserva el ensayo técnico previo para auditoría. La decisión 78 retira su interfaz y lo excluye del inicio de sesión.
- personalSync.ts modela selecciones, revisiones por registro, borrados conservados y operaciones pendientes identificadas individualmente. El primer volcado es aditivo. En caso de divergencia se mantiene visible el dato confirmado y se conserva la alternativa local hasta elegir. Los reintentos usan la misma operación.
- personalStore.ts escribe el estado y la cola en una transacción por usuario y dispositivo en IndexedDB. El resultado solo se devuelve tras confirmar la transacción. No mantener la transacción abierta durante el acceso a red.
- tests/ui/personalSync.test.ts contiene 14 casos, incluido un servidor simulado en memoria con aislamiento entre cuentas, reintentos, desconexión, borrado desde otro equipo y ambas decisiones ante cambios incompatibles. Ejecutar con npm run test:ui -- tests/ui/personalSync.test.ts.
- En una base temporal de Edge se comprobó reapertura con cola y respaldo, reversión de una transacción interrumpida, escrituras desde dos conexiones, cambio de cuenta y retirada selectiva de una réplica. Son pruebas en un equipo de escritorio.

### Sesiones y recuperación

Solo en desarrollo, abrir **Mis amigos → Probar sesiones y recuperación**. Entrar como Ana, guardar un concierto, cerrar sesión y entrar como Luis. El concierto pertenece solo a Ana. Borrar la copia del dispositivo cierra la sesión y permite verificar la recuperación automática en la siguiente entrada. El borrado se impide si hay operaciones o diferencias pendientes. Para probar conflictos ficticios elegir **Simular diferencias entre dispositivos**.

Con la cobertura simulada desactivada, guardar o quitar un concierto. La cola se conserva al salir y se procesa al recuperar cobertura o volver a entrar con conexión simulada. La cuenta y la copia del navegador son dos registros de IndexedDB aislados por perfil. sessionTrial.ts los actualiza en una sola transacción durante el ensayo conectado. Al borrar todos los datos del navegador se pierden ambos. La pantalla no lee, asigna ni borra las preferencias anónimas ni los respaldos del ensayo anterior.

Ejecutar npm run test:ui -- tests/ui/personalSync.test.ts tests/ui/personalMigration.test.tsx. Las pruebas de interfaz simulan la persistencia. El recorrido aislado en Edge usa IndexedDB real con inyección de un error de cuota y aborto de transacción.

### Trabajo pendiente

La simulación local no autentica, no garantiza confidencialidad ante acceso físico y no sustituye a una copia remota. Validar en móviles, incluido el cierre del proceso y el agotamiento real de espacio. Antes de activar cuentas faltan autorización, autenticación, permisos en servidor, transporte asíncrono, recuperación de cursores caducados y retención de borrados.

## Fuentes oficiales consultadas

[Supabase, precios](https://supabase.com/pricing) · [SMTP](https://supabase.com/docs/guides/auth/auth-smtp) · [Regiones](https://supabase.com/docs/guides/platform/regions) · [Políticas de acceso](https://supabase.com/docs/guides/database/postgres/row-level-security) · [Firebase Auth, límites](https://firebase.google.com/docs/auth/limits) · [Firestore, facturación](https://firebase.google.com/docs/firestore/pricing) · [Firestore sin conexión](https://firebase.google.com/docs/firestore/manage-data/enable-offline) · [Resend, precios](https://resend.com/pricing).
