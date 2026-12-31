# AgendaFest · Piloto de cuentas

Diseño para desarrollo · 31 de diciembre de 2026 · [Decisiones 77 y 78](DECISIONES.md) · [Costes y ensayos locales](CUENTAS_Y_SINCRONIZACION.md)

El asistente puede usar la agenda sin registrarse. Al entrar con una cuenta recupera automáticamente lo que guardó con ella. Una cuenta nueva comienza vacía, incluso en un teléfono compartido. No se incorporan datos de prueba. El alta, la configuración externa y la publicación quedan pendientes de autorización.

[Esquema implementado y resultados de las pruebas](VERIFICACION_PILOTO.md). El contrato siguiente describe el objetivo completo. Revisar las limitaciones de caché y rutas antes de configurar el acceso por correo.

## 1. Modelo relacional objetivo

PostgreSQL. Las columnas entre paréntesis al principio de cada fila forman la clave primaria de cada tabla indicada. Cada referencia exige clave foránea. ID internos de usuario y objetos sociales en UUID. Conservar como texto los identificadores estables del catálogo. Fechas de jornada en hora local del festival, instantes en timestamptz y zona IANA por edición. Los datos personales mutables llevan revisión de servidor, fecha de modificación y marca de borrado para sincronizar. Un borrado definitivo purga los datos personales según la política de retención que se apruebe.

### Catálogo de referencia

Studio conserva la autoridad editorial. Para el piloto basta con proyectar identificadores, relaciones y campos necesarios para horarios y permisos. Los carteles, vídeos, fotografías y biografías siguen en el canal público. Publicar una revisión íntegra por transacción solo tras validar los identificadores. No eliminar objetos porque una consulta parcial omita una fila.

| Tabla y clave | Contenido y restricciones |
|---|---|
| festival (festival_id) | Nombre canónico. El nombre no identifica. |
| edicion (edicion_id) | festival_id, zona, inicio y fin locales, estado. Fin igual o posterior al inicio cuando se conocen. No deducir edición por año. |
| escenario (edicion_id, escenario_id) | Nombre oficial de esa edición. |
| artista (artista_id) | Identidad acreditada y nombre visible. Conservar homónimos. Los invitados sin identificar se quedan en cartel. |
| pais (codigo), genero (genero_id) | País ISO alfa-2 y género canónico. Etiquetas traducidas por idioma. |
| artista_pais (artista_id, codigo), artista_genero (artista_id, posicion) | Varios orígenes, un género por fila en posición 1 o 2, único por artista y género. Sin valores combinados. |
| aparicion (edicion_id, aparicion_id) | Referencia estable de anuncio, fuente, texto, artista opcional y estado. Un anuncio sin identidad no crea artista. |
| actuacion (edicion_id, actuacion_id) | Artista, jornada, escenario de la misma edición, inicio y fin opcionales, estado y revisión. Si hay intervalo, fin posterior al inicio incluso de madrugada. |
| enlace_cartel (edicion_id, aparicion_id, actuacion_id) | Ambas referencias compuestas en la misma edición. Solo una correspondencia inequívoca y vigente convierte un anuncio guardado en un concierto. Si hay dos pases no elegir uno por aproximación. |

Al cargar, resolver alias acreditados antes de insertar, separar países y géneros, validar contra vocabularios y respetar los bloqueos de Studio. Enviar los casos dudosos a revisión sin inventar datos ni recortar silenciosamente un tercer género. Una cancelación no borra el historial ni ocupa un hueco de la agenda activa.

### Cuenta y agenda

| Tabla y clave | Contenido y restricciones |
|---|---|
| usuario (usuario_id) | Alias, nombre visible, avatar opcional, estado. Solo autenticación conserva el correo. |
| identidad (emisor, sujeto) | Referencia a usuario_id. Para Supabase, el sujeto es auth.users.id. Relación privada gestionada por servidor. |
| dispositivo (usuario_id, dispositivo_id) | Instalación aleatoria, último cursor confirmado y fecha de actividad. No guardar tokens de sesión aquí. |
| sigue_festival (usuario_id, festival_id), sigue_edicion (usuario_id, edicion_id), sigue_artista (usuario_id, artista_id) | Tres decisiones independientes. Cambiar una edición no afecta a otra. |
| preferido (usuario_id) | Un festival seguido como máximo. Al dejar de seguirlo retirar la preferencia en la misma transacción. |
| asistencia (usuario_id, edicion_id) | Voy o Me interesa y visibilidad. Sin indicar equivale a ausencia de fila activa. |
| agenda_actuacion (usuario_id, edicion_id, actuacion_id), agenda_anuncio (usuario_id, edicion_id, aparicion_id) | Claves foráneas compuestas. Conversión confirmada en una sola transacción que conserva la selección existente y retira el anuncio duplicado. |

### Relaciones y quedadas

| Tabla y clave | Contenido y restricciones |
|---|---|
| invitacion (invitacion_id) | Emisor, resumen irreversible de token único, caducidad, uso y revocación. Propuesta de 48 horas. Consumir una sola vez, con bloqueo de fila y comprobación de identidad y bloqueos. |
| amistad (menor_id, mayor_id) | Pareja ordenada, menor estrictamente inferior al mayor. Aceptación e invitación se cierran juntas. |
| bloqueo (autor_id, destino_id), denuncia (denuncia_id) | Bloqueo dirigido, sin autoacciones. Denuncia privada con autor, destino y motivo. Acceso restringido a moderación. |
| privacidad (usuario_id) | Preferencias para asistencia y bandas en común entre amigos. No revelar la biblioteca completa. |
| permiso_agenda (titular_id, lector_id, edicion_id) | Concesión expresa, unidireccional y revocable entre amigos. No se hereda de otro año. |
| quedada (quedada_id) | Edición, organizador, lugar, instante acordado, modalidad manual, antes o después, actuación opcional de esa edición, desfase, revisión de horario, nota breve y estado. La hora manual no necesita actuación. |
| participante (quedada_id, usuario_id) | Invitación individual y una respuesta vigente entre Voy, Llego tarde y No puedo. Sin respuesta al crear. Solo el destinatario cambia su respuesta. |

Cambiar un horario genera un aviso al organizador y conserva la cita acordada. El cálculo de huecos usa únicamente intervalos conocidos de agendas autorizadas. Sin suficientes horarios, ofrecer hora manual. Las coincidencias se calculan por actuación y edición, las bandas comunes por artista. La respuesta a una quedada no modifica la asistencia.

### Acceso, sincronización y recuperación

- Deshabilitar acceso público a las tablas privadas. Exponer solo operaciones y vistas necesarias con privilegios mínimos, seguridad por fila (RLS) y comprobación del autor tanto en lectura como en escritura. Derivar el usuario de la sesión verificada. Las vistas expuestas deben respetar los permisos del invocante. Mantener funciones privilegiadas fuera de los esquemas públicos.
- Solo el dueño modifica sus selecciones. Los amigos ven asistencia según visibilidad y solo intereses comunes permitidos. La agenda exige amistad y permiso vigente para esa edición. Solo organizador y destinatarios autorizados ven la quedada. Solo el organizador modifica o retira la cita. Un bloqueo en cualquier dirección prevalece incluso para recuentos, invitaciones y respuestas pendientes. Revocar permisos al romper la amistad. No recuperarlos por volver a agregar.
- Registrar operaciones en operacion (usuario_id, dispositivo_id, operacion_id) con entidad, revisión base y resultado. Insertar cambio, confirmación y evento en la misma transacción. Validar permisos antes de responder incluso a reintentos. Un duplicado devuelve el resultado previo sin aplicar dos veces. Rechazar la reutilización del mismo identificador con contenido distinto.
- cambio (usuario_id, secuencia) contiene clase de objeto, clave, revisión y acción. Serializar la asignación del cursor por usuario con bloqueo transaccional para no perder escrituras concurrentes. Índices adicionales por lector y edición, segundo miembro de amistad, participante y usuario, actuación y jornada. Revalidar permisos antes de mostrar copias al reconectar. Una revocación invalida cachés de terceros. Sin conexión no se garantiza retirada inmediata.
- Mantener la cola local separada por cuenta y dispositivo. Al volver, confirmar identidad, descargar revocaciones, reconciliar revisiones y reintentar pendientes. Si el cursor ha caducado, reconstruir la copia desde el servidor antes de reconciliar cambios locales. Nunca recrear automáticamente un borrado conocido. Reservar la elección manual para dos modificaciones incompatibles.
- Al salir, ocultar datos, retirar credenciales y cachés ajenas. No purgar cambios propios pendientes sin resolverlos. Borrar la copia del teléfono conserva la cuenta. Eliminar una cuenta exige verificar de nuevo la identidad, revocar sesiones, permisos e invitaciones y retirar sus datos. Ensayar exportación y restauración en un entorno aislado antes de admitir datos reales.

## 2. Identificación

| Vía | Decisión de diseño | Requisito o riesgo |
|---|---|---|
| Enlace por correo | Primera versión, conforme al acuerdo de cuenta opcional. Conservar sesión para evitar pedir correo en cada apertura. | Probar la entrega antes de invitar. El enlace caduca por defecto en una hora y hay 60 segundos entre solicitudes. |
| Código temporal por correo | Alternativa propuesta si abrir el enlace desde otra aplicación impide volver a la sesión original. | Configurar y probar la plantilla. No asumir que proporciona dos vías simultáneas. Consume también correo. |
| Google | Posponer hasta medir abandonos. | Registrar cliente OAuth, orígenes y retorno exactos por plataforma. Pedir solo identidad básica. Evaluar conjuntamente con iOS. |
| Apple | Evaluar junto a Google antes de distribuir en iOS. | Revisar la regla 4.8 y sus excepciones. En OAuth web rotar el secreto cada seis meses. Un correo privado de Apple puede diferir del habitual. |

Flujo de entrada propuesto

1. Ofrecer **Continuar sin cuenta** y **Entrar con correo**. Pedir identificación al solicitar sincronización o funciones sociales. Diferenciar alta consentida y acceso existente. Para acceso existente impedir que una errata cree usuario mediante shouldCreateUser=false. Respuesta neutra sin revelar si una dirección existe.
2. En la web usar retorno permitido y flujo PKCE. Completar en el navegador y dispositivo de origen. Si el usuario abre el correo en otro navegador, ofrecer reintento desde el original. Probar específicamente una PWA de iPhone que abra Safari. Para apps nativas preparar enlaces verificados de iOS y Android antes de distribuirlas.
3. Tras verificar la sesión, localizar la identidad y crear el perfil una sola vez si corresponde. Recuperar su agenda. Supabase puede vincular automáticamente identidades del mismo correo. Comprobar ese comportamiento y el correo oculto de Apple antes de habilitar proveedores sociales. No unir perfiles por nombre o por una dirección introducida en pantalla.
4. Si el correo falla en el recinto, mantener accesible la agenda local ya autorizada. Recomendar iniciar sesión antes del festival. Comprobar enlaces usados, caducados y enviados dos veces, cambio de móvil, cierre remoto y sesión expirada.

## 3. Preparación sin gasto adicional

La producción actual usa GitHub Pages mediante .github/workflows/deploy.yml. Mantener GitHub como repositorio y conservar los controles de publicación. Para comprobar cuentas no hace falta trasladar el sitio principal. El piloto propuesto usa un subdominio independiente. Ninguno de estos pasos se ha ejecutado en proveedores.

| Componente | Preparar tras autorización | Límite del plan gratuito y criterio de paso |
|---|---|---|
| Cloudflare Pages | Ensayar primero con la URL asignada al proyecto y después con piloto.agendafest.app. Compilar con Node 22, npm ci, npm --prefix importador ci y npm run verify. Servir dist. Evitar publicación automática de ramas no aprobadas. | 500 compilaciones mensuales en Pages, 20.000 archivos y 25 MiB por recurso. Comprobar el resultado real antes de subir. |
| Supabase | Un proyecto Free de ensayo en Frankfurt, eu-central-1, si está disponible. Migraciones SQL versionadas, RLS y datos ficticios. | Dos proyectos activos gratuitos, 500 MB de base por proyecto, 50.000 usuarios activos al mes y 5 GB de salida ordinaria. Revisar consumo compartido de la organización. Posible pausa tras una semana inactivo. |
| Supabase Auth | Configurar Site URL del piloto y permitir únicamente los retornos necesarios, por ejemplo https://piloto.agendafest.app/auth/callback si la ruta ya está implementada. Desactivar proveedores no usados. | SMTP predeterminado restringido al equipo, dos mensajes por hora. Con SMTP propio el límite inicial de Auth es 30 por hora, ajustable. |
| Resend | Verificar un subdominio dedicado, por ejemplo correo.agendafest.app. Usar acceso@correo.agendafest.app como remitente propuesto. Configurar SMTP en Supabase antes de invitar a terceros. | 3.000 correos al mes y 100 al día. Aplicar siempre el menor límite vigente entre los dos servicios. |

**Capacidad inicial propuesta.** Empezar con 20 participantes en dos tandas de 10 separadas más de una hora. Con un envío y un reintento por persona son 20 mensajes por tanda y 40 ese día. Contabilizar también los demás envíos. A 100 envíos diarios, dos correos por persona dejan margen para 50 personas al día como máximo teórico, sin otros consumos. Los usuarios que conservan sesión no necesitan un correo por apertura. Si se prevén 200 altas durante una hora, el piloto gratuito en esta configuración no basta.

### Orden de preparación y reversión

1. Inventariar los registros DNS actuales, reglas y certificados. Conservar intactos agendafest.app, www y los registros de correo existentes. Confirmar que los subdominios propuestos están libres. Asociar el dominio personalizado desde Pages antes de apuntar el DNS. Publicar solo los registros exactos suministrados por el proveedor de correo y comprobar SPF y DKIM. No sustituir el SPF del dominio raíz.
2. Revisar el tamaño de dist después de la verificación en una copia limpia de la revisión elegida. En PowerShell, ejecutar la comprobación siguiente antes de autorizar una subida. Si falla, identificar los recursos grandes y evaluar alojamiento separado antes de cambiar el canal de publicación.

```powershell
$assets = @(Get-ChildItem -LiteralPath ./dist -File -Recurse -Force -ErrorAction Stop)
$large = @($assets | Where-Object { $_.Length -gt 25MB })
$assets.Count
$large | Select-Object FullName, Length
if (!$assets.Count -or $assets.Count -gt 20000 -or $large.Count) { throw 'Revisar dist para Pages' }
```

3. En el cliente preparar únicamente VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY. Son nombres propuestos, aún sin integración. Mantener contraseña de base, claves secretas, SMTP y credenciales OAuth fuera del cliente y del repositorio. Separar configuración de prueba y producción. No guardar en caché pública retornos de autenticación ni respuestas privadas. Verificar recarga directa de la ruta de retorno, HTTPS, instalación y actualización del service worker.
4. Antes de abrir el piloto, probar tres perfiles. A y B comparten una edición, C carece de acceso. Comprobar que C no obtiene filas ni recuentos, que B no hereda otra edición y que bloquear invalida permisos. Probar uso simultáneo de una invitación, respuesta sin cobertura y reconexión tras revocación. Probar además dos dispositivos del mismo usuario y un cambio de cuenta sin importar anónimos.
5. Exportar esquema y datos por separado, proteger las copias fuera del servicio y ensayar restauración en aislamiento. Verificar expresamente qué identidades y archivos quedan fuera del volcado. Registrar tamaños, restauración y consumo real. Propuesta de revisión al 70 % de la cuota o antes de un pico previsto. No contratar ampliaciones automáticamente.
6. Si falla el piloto, detener altas, revocar sesiones de prueba, deshabilitar el acceso de ensayo, retirar solo sus registros DNS tras revisar dependencias y conservar la web actual. No eliminar la base ni los respaldos como parte de una reversión del sitio.

### Referencias oficiales consultadas

- [Cloudflare Pages, límites](https://developers.cloudflare.com/pages/platform/limits/) y [dominios](https://developers.cloudflare.com/pages/configuration/custom-domains/).
- [Supabase, tarifas](https://supabase.com/pricing), [regiones](https://supabase.com/docs/guides/platform/regions), [seguridad por fila](https://supabase.com/docs/guides/database/postgres/row-level-security), [claves](https://supabase.com/docs/guides/api/api-keys) y [copias](https://supabase.com/docs/guides/platform/backups).
- [Correo sin contraseña](https://supabase.com/docs/guides/auth/auth-email-passwordless), [PKCE](https://supabase.com/docs/guides/auth/sessions/pkce-flow), [SMTP](https://supabase.com/docs/guides/auth/auth-smtp), [Resend](https://resend.com/pricing) y [dominios de envío](https://resend.com/docs/dashboard/domains/introduction).
- [Identidades](https://supabase.com/docs/guides/auth/auth-identity-linking), [Google](https://supabase.com/docs/guides/auth/social-login/auth-google), [Apple](https://supabase.com/docs/guides/auth/social-login/auth-apple) y [App Review, apartado 4.8](https://developer.apple.com/app-store/review/guidelines/).
