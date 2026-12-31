# Piloto de AgendaFest · Verificación técnica

31 de diciembre de 2026 · [Diseño de cuentas](PILOTO_CUENTAS.md) · [Ejecución en develop](https://github.com/joseafd/agendafest/actions/runs/52949854357)

Verificación integral satisfactoria en la revisión bfaba6d0. PostgreSQL 18.7 confirmó las 31 tablas con RLS y todas las comprobaciones del ensayo finalizaron sin errores. La instancia se retiró al terminar.

## PostgreSQL aislado

[001_piloto.sql](../database/001_piloto.sql) crea el esquema af en una única transacción. Debe ejecutarse una vez con un propietario de migración, un rol authenticated sin privilegios especiales y la función auth.uid() del proveedor. Mantener af fuera de los esquemas públicos expuestos. El ensayo no conecta la aplicación ni provisiona cuentas externas.

- 31 tablas con seguridad por fila y acceso denegado en ausencia de política. El catálogo del piloto permite lectura autenticada. El catálogo público de la app sigue funcionando por su vía habitual. La tabla de identidades, el resumen de cada invitación, los bloqueos y las denuncias permanecen privados.
- Los permisos explícitos de agenda son por lector y edición. Una amistad habilita únicamente la asistencia visible y los intereses comunes permitidos. La retirada de una amistad elimina los permisos. Los destinatarios modifican solo su respuesta. El organizador no puede responder por ellos.
- La escritura de actuaciones personales valida cuenta, dispositivo y revisión. Un reintento devuelve el resultado anterior. El registro de cambios conserva la baja y evita que una edición antigua la revierta. Este mecanismo aún no se ha extendido a todas las preferencias.
- Los perfiles y el catálogo se cargan como propietario únicamente para preparar el ensayo. En esta versión la creación de perfiles, dispositivos, invitaciones y citas y las conversiones de anuncios siguen reservadas al servidor. Quedan pendientes sus operaciones de aplicación y la conexión al proceso de importación. Las restricciones del esquema complementan la validación de Studio.

### Reproducción segura

Ejecutar `node --test tests/postgres.test.mjs` en Linux con PostgreSQL 15 o posterior, como usuario sin privilegios. Si los binarios no están en /usr/lib/postgresql, definir AF_PG_BIN con el directorio de binarios. AF_REQUIRE_PG=1 exige el motor fuera de GitHub Actions. La comprobación remota exige PostgreSQL. El ejecutor crea un directorio temporal privado, inicia una instancia sin TCP, ejecuta [trial.sql](../database/trial.sql), detiene el proceso y retira la instancia. Nunca ejecutar trial.sql contra Supabase ni contra una base existente. Crea un rol y simula la identidad de sesión exclusivamente para la prueba.

| Escenario | Resultado esperado |
|---|---|
| Dos géneros, artista provisional, escenario ajeno e intervalo vacío | Rechazo de un tercer género, del marcador VERY SPECIAL GUEST, de la referencia cruzada y del horario inválido |
| Dos dispositivos, dos pases y dos ediciones | Identidades independientes, reintento sin duplicado y rechazo de operación reutilizada o revisión anterior |
| Ana, Luis y Eva | Luis necesita permiso por edición. Eva no puede reutilizar la invitación, leer los planes ni escribir en el dispositivo de Ana |
| Quedada y revocación | Solo el invitado responde. Al bloquear se retiran los permisos y queda impedida una respuesta tardía |

La prueba usa una sesión de base de datos con cambios sucesivos de identidad. No acredita concurrencia física, autenticación real, entrega de correo, restauración de copias ni funcionamiento en móviles.

## Cloudflare Pages

El paquete compilado cumple los dos límites de archivos de Pages Free. La medición corresponde a dist en la compilación limpia de develop. No se ha desplegado en Cloudflare.

| Medición | Resultado |
|---|---:|
| Archivos frente al máximo | 236 de 20.000 |
| Total en disco | 31.038.960 bytes |
| Mayor archivo, images/cartelrockstadt2026.jpg | 1.035.803 bytes de 26.214.400 |
| Imágenes | 197 archivos, 26.564.408 bytes, 85,6 % del total |
| Vídeos | 5 archivos, 2.780.459 bytes, máximo 666.263 |
| JavaScript | 24 archivos, 1.557.817 bytes |
| CSS | 6 archivos, 85.558 bytes |
| HTML y seis recursos de entrada | 287.411 bytes, 93.792 con gzip estimado |

Los seis recursos iniciales faltaban al terminar la instalación simulada. Tras solicitarlos con conexión y con el trabajador activo se recuperaron los seis y la portada sin red. Una imagen no visitada devolvió 503 y el vídeo quedó fuera del trabajador. Esto no acredita una agenda completa sin cobertura. Ejecutar `npm run build` y `npm run test:bundle` en la revisión a evaluar y consultar AF_PAGES y AF_OFFLINE en el resultado.

### Acceso y cobertura

1. **Antes de conectar cuentas, limitar la caché a recursos públicos conocidos.** El manejador de peticiones GET en [sw.js](../public/sw.js) carece de una exclusión general para otros orígenes, rutas de autenticación y datos privados. Puede intentar guardar respuestas de estado 200 y utilizar HTML como reserva para peticiones de datos. Excluir sesiones, retornos, respuestas privadas, peticiones con autorización y enlaces con parámetros sensibles. Limpiar cachés antiguas de forma selectiva. La prueba no ha usado credenciales reales.
2. **Comprobar el retorno desde el correo.** Con la base relativa de Vite, si Pages devuelve index.html en /auth/callback, el navegador puede solicitar /auth/assets/ en vez de /assets/. Probar un retorno a la raíz del piloto con tratamiento del código antes de cargar la agenda o preparar una ruta independiente con base correcta. Excluirla de la caché y retirar los parámetros sensibles del historial tras procesarlos. Confirmar en Safari, PWA instalada y Android.
3. **Descargar explícitamente lo necesario para el festival.** El instalador solo anticipa la raíz, el HTML, el manifiesto y el icono. Guardar y verificar también los módulos de la edición, su horario y la agenda seleccionada antes de anunciar disponibilidad sin cobertura. Una primera visita puede no estar controlada todavía por el trabajador de servicio.
4. **Fotos y vídeo.** Las miniaturas versionadas de artistas se limitan a 48 entradas. Las demás imágenes se reutilizan y revalidan sin un límite propio equivalente. Medir ocupación en móvil. Priorizar el cartel y las fotos de la selección. Los vídeos quedan a cargo del navegador y no se garantizan sin red. Mantener la alternativa estática.

La prueba ejecuta el trabajador de servicio compilado con red y caché simuladas. El peso comprimido es una estimación gzip local de los ficheros enlazados directamente. No incluye descargas posteriores, recursos externos, tiempos de interacción, latencia ni mediciones sobre la red de Cloudflare. Antes del cambio comprobar HTTPS, rutas directas, MIME, actualizaciones, peticiones de vídeo por rangos y apertura en modo avión desde un móvil real.

[Cloudflare Pages, límites](https://developers.cloudflare.com/pages/platform/limits/) · [Resolución de rutas](https://developers.cloudflare.com/pages/configuration/serving-pages/) · [Seguridad por fila de PostgreSQL](https://www.postgresql.org/docs/current/ddl-rowsecurity.html)
