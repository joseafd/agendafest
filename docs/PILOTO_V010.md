# Preparación del piloto web v010 y Android 0.2.4

## Paquetes y alcance

- [APK de depuración 0.2.4 (8)](https://github.com/joseafd/agendafest/actions/runs/53298911008/artifacts/18465184651) · [Firma, contenido y arranque declarado](https://github.com/joseafd/agendafest/actions/runs/53298911008). Huella SHA-256 de AgendaFest-0.2.4-piloto.apk una vez extraída del ZIP `a8910bc461720af505195233bc3560a38233ff8f6b86870a09d4f2ee3b0bcdf9`. Caduca el 9 de enero a las 13:43, hora peninsular. [Prueba del Huawei](P40_Y_PILARES_20270102.md). Si no coincide la firma instalada, conservar los datos locales y detener la actualización. Las compilaciones temporales no garantizan la misma firma.
- [Paquete web v010](https://github.com/joseafd/agendafest/actions/runs/53299180717/artifacts/18466157100) · [Pruebas del paquete](https://github.com/joseafd/agendafest/actions/runs/53299180717). 245 archivos, caducidad del ZIP el 9 de enero a las 13:45 (hora peninsular española). El [generador](../scripts/pilot-web.mjs) reutiliza únicamente la configuración pública de la aplicación v009 tras verificar la huella de su recurso. Desactiva el modo nativo, genera assets/v010 y el trabajador de servicio, retira CNAME y comprueba el inventario. No contiene migraciones. El flujo no dispone de credenciales de despliegue. Para reproducirlo en una copia limpia de la revisión probada, usar Node 22 y JDK 17 o posterior, ejecutar `npm ci`, `npm audit --omit=dev --audit-level=high` y `node scripts/pilot-web.mjs`.
- El acceso real de Android utiliza las cuentas del piloto. No usar cuentas personales para los ensayos. La eliminación de cuentas requiere aplicar 006 antes de probarla en ese entorno. iOS permanece en 0.2.3.

## Comprobaciones antes de cambiar el piloto

1. Requerir autorización expresa para aplicar 006 en el Supabase del piloto y publicar únicamente en agendafest-piloto. Verificar de nuevo el proyecto, la rama, el árbol local y la revisión probada. Confirmar que no hay migraciones divergentes ni una copia parcial de 006. Conservar la referencia del despliegue v009 y comprobar el procedimiento de recuperación del entorno.
2. Revisar 001 a 005 ya instaladas. Aplicar [006_baja.sql](../database/006_baja.sql) una sola vez en el piloto, comprobar permisos y recargar el esquema de PostgREST. Utilizar solo dos cuentas desechables aprobadas. Contrastar el código recibido por correo, la revocación en dos sesiones y la baja tras confirmación. La decisión 82 elimina todas las denuncias presentadas y recibidas, incluidas las abiertas. La reversión de la web no recupera datos eliminados.
3. Tras los controles de publicación, desplegar únicamente el contenido web comprobado. Confirmar el dominio piloto.agendafest.app, actualización desde una pestaña v009 sin vaciar la caché, recursos v010 y segunda recarga estable. Contrastar la sesión, la edición, los favoritos y el número de actuaciones antes y después. Probar también en una sesión nueva y sin red tras terminar la instalación.
4. Si hay pantalla en blanco, pérdida de agenda o mezcla de sesiones, detener el ensayo y restaurar el despliegue web anterior. Ante una incidencia de acceso, restringir también la operación afectada en el servidor. No eliminar tablas ni restaurar indiscriminadamente datos personales. No modificar main, producción ni monitores.

## Qué probar en la interfaz

- Mis festivales muestra el año en los títulos de las tarjetas guardadas y ofrece Explorar festivales desde Seguidos e Histórico.
- Mis bandas mantiene el título y ofrece Seguidas y Explorar. Sin favoritas, Buscar banda abre directamente el campo de búsqueda.
- Mi agenda explica que el cartel admite selecciones sin horario. Revisar solapes abre el resumen y coloca el foco en el conflicto. Las coincidencias entre dos quedadas se enumeran una sola vez en el resumen.
- Mis amigos resume por edición quién puede ver la agenda completa. Tras entrar desde Mis amigos se recupera esa sección. Las invitaciones explícitas conservan prioridad.
