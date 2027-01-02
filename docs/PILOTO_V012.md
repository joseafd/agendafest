# Piloto web v012 · 2 de enero de 2027

[Dominio piloto](https://piloto.agendafest.app/) · [Cambio 2983881](https://github.com/joseafd/agendafest/commit/298388105b232e35b72494ce174a7bcd8503e092) · [Verificación integral](https://github.com/joseafd/agendafest/actions/runs/53358077032) · [Pruebas del paquete](https://github.com/joseafd/agendafest/actions/runs/53358076949) · [Recorrido de los pilares](https://github.com/joseafd/agendafest/actions/runs/53358076986).

## Publicación y controles

Cloudflare Pages aceptó 246 archivos en agendafest-piloto, despliegue e5f80e93. Referencia anterior d29e1205 (v010). v011 se preparó sin publicar. v012 incluye sus cuatro mejoras. Sin cambios en main, esquema de datos ni monitores.

- Pasaron 27 pruebas dirigidas y la verificación integral con 404 pruebas de interfaz superadas y dos omitidas. El paquete superó los recorridos con cuenta simulada a 360, 400 y 440 píxeles, incluida una segunda invitación desde la propia sección, y la recarga sin conexión en servidor local.
- El ZIP desplegado se reconstruyó localmente con la configuración pública del piloto verificada por huella y con las cabeceras de privacidad. SHA-256 del archivo desplegado `331d2539aef23e1742507fb1d1d9022049a49c944edcb7886bdb8f27a8e63829`. Coincidieron los 55 nombres de recursos de assets/v012 con el registro de CI. Sin JDK se conservaron los JPEG originales. El [artefacto de CI](https://github.com/joseafd/agendafest/actions/runs/53358076949/artifacts/18489013435) optimiza cinco fotos y ahorra 730 288 bytes. Son archivos distintos.
- Se observó el paso de index-QymX3wQm.js a index-ChJpkCm9.js sin vaciar la caché. B conservó sesión, Fury y su cita al actualizar y volver a cargar la página.

## Correo e invitaciones

El editor de confirmación ya mostraba texto español pese a las dos altas recibidas en inglés. Se guardó el asunto «AgendaFest · Confirma tu cuenta» en Confirm sign up del proyecto piloto y se comprobó tras recargar el editor. C recibió ese asunto en Gmail, confirmó su alta con código y empezó con agenda vacía. La plantilla de acceso se mantuvo sin cambios. No se determinó el origen de la discrepancia anterior.

A desbloqueó a B sin recuperar la amistad ni la cita antigua. A creó una invitación nueva. Al abrirla en la pestaña activa de B en v012 apareció la vista previa sin recarga y se retiró el fragmento de la URL. La nueva amistad requirió una nueva concesión de acceso por edición.

## Bloqueo y privacidad

B compartió únicamente Karmøygeddon 2027 y propuso otra cita. Desde A, Roadburn siguió privado, Solo coincidencias no mostró pases comunes y al desmarcarlo aparecía Fury. A aceptó la cita y comprobó que figuraba junto a SYLOSIS en su agenda.

Al confirmar el bloqueo, la primera vista con cero amigos ya no mostraba la cita ni Fury. En el paso inmediato a Mi agenda quedaba SYLOSIS sin la cita. Se comprobó de nuevo tras recargar. La aplicación invalida invitaciones a quedadas y listas de participantes en caché al bloquear o eliminar una amistad. Conserva los planes organizados por la propia cuenta y revalida los pendientes con el servidor. Una revisión de la caché evita que una lectura iniciada antes del bloqueo reponga datos retirados. La prueba sin red cubre esta carrera en el módulo de quedadas. Mientras falta conexión, las invitaciones de otros amigos también quedan ocultas hasta revalidarse.

Las tres cuentas se conservan. A mantiene bloqueada a B. Para repetir, desbloquear desde A y generar una invitación nueva. No se probó ninguna baja. La cuenta principal quedó sincronizada y tras recargar conservó tres bandas seguidas y tres actuaciones de Roadburn. Prueba secuencial en un navegador. Quedan la revocación simultánea entre dos clientes, la recarga sin cobertura en el dominio publicado y los dispositivos físicos.
