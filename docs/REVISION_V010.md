# AgendaFest · revisión del piloto v010 · 2 de enero de 2027

**Recomendación.** Mantener las pruebas internas. La secuencia se solapa de forma autorizada con trabajo de comunidad y aplicaciones nativas. La principal diferencia con los criterios de salida sigue siendo la falta de validación física y de una actualización firmada estable. Se conservan los cuatro pilares y la PWA adicional.

## Revisión de las siete fases

| Fase | Comprobación | Criterio pendiente |
| --- | --- | --- |
| 1. Estabilización | [Studio](AUDITORIA_BETA_20270102.md) cubre descarga directa, fallo 503, rectificación y reapertura de Karmøygeddon | Recorrer una misma edición con carteles y anuncios sociales sucesivos. Medir demora de las altas y comprobar campos bloqueados |
| 2. Catálogo | 16 ediciones, 9 de 2027. En Explorar bandas se obtienen 918 fichas y 918 identidades | Revisar cambios oficiales y casos ambiguos que afecten a una selección. La coincidencia de recuentos no certifica cada enlace |
| 3. Móvil y Mi agenda | [v010](PILOTO_V010.md) conservó la selección de v009. En Roadburn se distinguen día, escenario y horario pendientes. No se inventan conflictos | Dispositivos reales, arranque sin red, aviso con pantalla bloqueada, actualización y calendario. En la web publicada queda la recarga sin cobertura |
| 4. Identidad y comunidad | Decisión 82 resuelta y 006 aplicada en el piloto. Dos cuentas aisladas superan el recorrido descrito abajo | Contrastar el correo de acceso y baja en v010, y la revocación en dos clientes al recuperar red |
| 5. Beta nativa | Android 0.2.4 de depuración e iOS 0.2.3. Hay ensayos de arranque y firma temporal | Aprobar firma estable y canal. Actualizar sobre una instalación anterior sin perder agenda. Huawei e iPhone físicos aplazados |
| 6. Consolidación | Quedadas, calendario y avisos locales disponibles con pruebas parciales | Medir demora y duplicados desde un cambio oficial. La ubicación voluntaria necesita consentimiento, caducidad y revocación antes de activarse |
| 7. Crecimiento | En estudio | Posponer distribución amplia, monetización y gastos compartidos hasta validar el uso real |

Inventario reconstruido sin preferencias personales con buildBandLibrary, catálogo d362c8b, Roadburn dfa1919 y datos de la aplicación. Ninguna ficha sin artistId ni agrupación repetida por artistSearchKey en esta muestra. Las cifras del 28 de diciembre son históricas. No se han fusionado artistas ni activado monitores.

## Ensayo social reproducible

[Prueba ampliada](../scripts/privacy-local.mjs) · [Supabase aislado](https://github.com/joseafd/agendafest/actions/runs/53350674215) · [Verificación integral](https://github.com/joseafd/agendafest/actions/runs/53350674198) con 395 pruebas de interfaz superadas y dos omitidas.

1. Dos usuarios con selecciones distintas aceptaron una invitación. La asistencia permaneció oculta hasta activar el permiso y volvió a ocultarse al retirarlo.
2. Una agenda compartida en Karmøygeddon quedó oculta en Resurrection 2026. Se comprobó también la retirada explícita.
3. Tras confirmar una quedada, el bloqueo retiró amistad y acceso a la cita. Desbloquear no restauró la amistad. Aceptar otra invitación tampoco restauró el permiso ni la cita anterior.
4. Tras volver a compartir y registrar denuncias cruzadas, se rechazó una confirmación errónea. La baja con código reciente invalidó el acceso a la cuenta desde las dos sesiones ensayadas. La segunda conservó sus datos y perdió la amistad.

El ejecutor temporal utilizó Auth y PostgREST con 001 a 006 y códigos locales. No hubo envío SMTP ni bajas en el piloto. La prueba no acredita limpieza en dispositivos desconectados.

## Uso en el recinto y propuestas para validar

| Prioridad | Evidencia | Cambio propuesto y prueba de aceptación |
| --- | --- | --- |
| Alta | En el componente de Karmøygeddon a las 23:45 del 29 de abril, dos agendas libres reciben «Sin huecos en esa franja». La hora final predeterminada es 23:30. Al ampliar hasta la 01:30 aparece el intervalo de 23:45 a 00:55 | Al abrir, calcular la franja restante hasta el último pase de la jornada. Mantener el límite manual y distinguir una franja pasada de una ocupada. Probar también después de medianoche |
| Media | En v010 a 360 × 740, con cero amigos, Buscar hueco despliega jornada, dos horas, duración y margen antes de pedir elegir a alguien | Explicar antes del formulario qué permiso falta. Ofrecer Crear invitación si no hay amistades y evitar revelar agendas privadas |
| Media | En la portada simulada a las 23:06 aparecen SYLOSIS y Fury con hora y escenario si están guardadas. Si solo se sigue el festival se muestran título, festival y Ver horarios | Conservar el acceso directo e indicar que no hay actuaciones seleccionadas. No convertir el seguimiento en asistencia |
| Media | A 360 píxeles el selector de Mis amigos corta el año de Karmøygeddon. La edición completa figura más abajo | Mostrar festival y año completos junto al selector y antes de compartir. Probar con dos ediciones del mismo festival |

La inspección de la interfaz publicada fue de lectura, con retorno a Mi agenda y las tres actuaciones originales. Las horas simuladas se probaron en componentes locales. Las propuestas no se han implementado ni publicado.
