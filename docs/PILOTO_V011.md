# Piloto web v011 preparado y prueba social en v010

## Paquete de desarrollo · 2 de enero de 2027

[Descargar AgendaFest-piloto-v011](https://github.com/joseafd/agendafest/actions/runs/53356836798/artifacts/18488459149) · [Preparación sin publicar](https://github.com/joseafd/agendafest/actions/runs/53356836798) · [Verificación integral](https://github.com/joseafd/agendafest/actions/runs/53356836805).

- Revisión 145fb79 de develop. El ZIP de GitHub caduca el 9 de enero a las 21:55, hora peninsular. SHA-256 indicado por GitHub para su archivo comprimido `3ebc6c8afbdf2cc22b5f6c1e65f645fc59ced545ce11633bc87cf7e99c1056e4`.
- 246 archivos. Entrada assets/v011/index-DBI_kNal.js, sin CNAME. El generador incorpora _headers con X-Robots-Tag noindex, nofollow y Referrer-Policy no-referrer. Se conserva el control de integridad de la configuración pública. La preparación excluye secretos, SQL, mapas de código y APK.
- Incluye los cuatro ajustes de 0bda7aa. Buscar hueco tiene en cuenta el final real de jornada y los permisos disponibles. El año se muestra junto al selector de edición y Ahora explica la ausencia de actuaciones guardadas.
- Pasaron las comprobaciones del paquete a 360, 400 y 440 píxeles con cuenta simulada y la recuperación de una actuación tras recarga sin red en servidor local. Verificación integral con 401 pruebas de interfaz superadas y dos omitidas.
- Sin publicación. Referencia desplegada v010, d29e1205. No volver a aplicar la migración 006. Una publicación requiere autorización específica y comprobación de la transición con caché, sesión y selección intactas.

## Dos cuentas de ensayo con correo real en v010

Prueba secuencial en un navegador con sesiones compartidas entre pestañas. Las dos altas se confirmaron por correo y recuperaron sus datos por separado tras cambiar de usuario. Las cuentas se conservan por decisión del titular. No se solicitó código de baja ni se eliminó ninguna cuenta.

1. Ambas agendas comenzaron vacías. A seleccionó SYLOSIS y B seleccionó Fury en Karmøygeddon 2027. B aceptó la invitación de A. La agenda completa estaba oculta en ambas ediciones comprobadas.
2. B concedió acceso a A solo en Karmøygeddon. En Roadburn continuó oculta. En Karmøygeddon, Solo coincidencias apareció marcado y sin resultados. Al desmarcarlo A vio Fury de 23:05 a 23:50 en Ovenpaa.
3. B propuso una quedada de 30 minutos el 29 de abril a las 18:00 en horario del recinto. A respondió Voy y comprobó que la cita aparecía junto a SYLOSIS en Mi agenda.
4. A bloqueó a B. Desaparecieron la amistad y la agenda compartida. La cita dejó de verse en A tras actualizarse los datos. B conservó su propia cita y Fury, con cero amigos y sin lectores de la agenda. Para repetir el recorrido hay que desbloquear en A, crear una invitación nueva y volver a conceder los permisos.
5. Se restauró la cuenta principal sincronizada y se comprobaron tras la recarga sus tres bandas y tres actuaciones de Roadburn. No se modificó la cuenta secundaria anterior.

## Incidencias para revisar antes de publicar

- **Quedada todavía visible tras el bloqueo.** Con cero amigos, la cita seguía visible en Mis amigos y al entrar de inmediato en Mi agenda. Desapareció al actualizarse la vista. No se comprobó acceso nuevo en el servidor durante ese intervalo. Verificar que se invalida la copia local al confirmar el bloqueo, incluso si se pierde cobertura a continuación.
- **Invitación en la misma pestaña.** Al cambiar solo el fragmento del enlace no apareció la invitación hasta recargar. Probar apertura en una pestaña ya iniciada y en una nueva, sin reutilizar invitaciones consumidas.
- **Asunto del alta.** Se recibió «Confirm your email address» con cuerpo en español. Los códigos de acceso posteriores llegaron con asunto en español. Revisar la configuración de alta por separado.

Estas incidencias se observaron en v010 y quedan fuera de las cuatro correcciones incluidas en v011. Pendientes las pruebas simultáneas en dos dispositivos y la baja real si en el futuro se autoriza expresamente.
