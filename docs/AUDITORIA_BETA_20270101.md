# AgendaFest · revisión de la hoja de ruta del 1 de enero de 2027

**Dictamen.** El producto mantiene los cuatro pilares y la PWA adicional. El piloto social y las compilaciones nativas se han adelantado con autorización a la validación física de Mi agenda. Esa superposición de fases deja abiertos criterios de aceptación. Recomiendo mantener el piloto limitado y aplazar el reparto de la beta hasta comprobar los puntos de privacidad, firma, actualización y uso real. No se propone cambiar el alcance aprobado.

## Balance de las siete fases

| Fase | Evidencia actual | Qué falta para cerrar |
| --- | --- | --- |
| 1. Estabilización | Studio conserva borradores ante un 503 y bajas manuales. Dos recorridos de formulario y API con material oficial obtenido por separado, sin duplicados en los 41 pases de Karmøygeddon | Repetir descarga directa por URL, recuperación y reapertura de la misma edición con rectificación. Medir demora de alta y confirmar cambios de agenda sin sobrescribir bloqueos |
| 2. Catálogo 2027 | 12 ediciones de partida y 16 con los identificadores del catálogo remoto. 918 identidades en el directorio. La última revisión de vinculación resolvió The Fall of Atlantis | Mantener separadas ediciones e identidades. Contrastar la discrepancia de Doro antes de cambiar el 13 de agosto. Registrar horas donde existan y no inferirlas de un día o escenario |
| 3. Móvil y Mi agenda | Hay horarios, favoritos independientes, avisos locales, selección personal, conflictos, calendarios y Ahora. Véase la prueba nativa de abajo | En ambos sistemas reales, comprobar actualización sin pérdida, reinicio sin cobertura, medianoche, Cronología y Lista, permisos y recepción de avisos. Probar pantallas pequeña y grande e importación de calendario. Android físico aplazado por el titular |
| 4. Identidad y comunidad | En el piloto web se ensayaron dos cuentas, invitación, retirada de permiso, coincidencias, agenda y respuestas a quedadas. Existen controles de bloqueo y denuncia. La agenda detallada sigue siendo privada inicialmente | Repetir con dos cuentas nativas. Verificar renovación, cambio de cuenta, revocación tras desconexión y recorrido de invitación que hoy abre la web. Acreditar gestión de denuncias y eliminación de cuenta |
| 5. Beta nativa | [Ensayo de Release](https://github.com/joseafd/agendafest/actions/runs/53211246968) para iPhoneOS sin firma y Android con clave efímera. [CI del bloque](https://github.com/joseafd/agendafest/actions/runs/53211246909) correcta | Custodia de firma Android, identidad y firma Apple, actualización entre dos versiones reales y aceptación por el titular. No se ha distribuido una beta privada |
| 6. Consolidación | Quedadas, avisos locales y exportación parcial de eventos disponibles. No hay evidencia de entrega integral de cambios urgentes | Medir los tiempos desde la publicación oficial hasta la recepción. Evitar duplicados. Localización voluntaria y temporal aplazada, separada del lugar escrito de una cita |
| 7. Crecimiento | En estudio | Acuerdos, recurrencia y modelo económico sin activar. Mantener aplazados pagos, publicidad, servicios a organizadores y gastos compartidos |

## Qué recibe el asistente

Se reconstruyó el inventario de partida sin preferencias, caché ni pilotos opcionales, con los módulos que usa App. Hay siete ediciones de 2026 y cinco de 2027. En 2027 aparecen de partida Graspop, Hellfest, Roadburn, Resurrection y Karmøygeddon. En esta última se contaron 41 actuaciones con inicio y fin. La ausencia de pases en la estructura de horarios no excluye que exista un cartel o distribución diaria.

La [rama de catálogo consultada](https://github.com/joseafd/agendafest/blob/d362c8b6f9e4ff89f63f00b84a696a98d668e64c/festival-catalog.json) añade Copenhell, Leyendas, Z! Live y Wacken al unir por ID de edición. Graspop y Hellfest coinciden con la base. Son nueve ediciones de 2027 al combinar las fuentes. El dato de 16 no garantiza disponibilidad en una instalación limpia sin conexión. Antes de viajar conviene comprobar en frío que las ediciones descargadas siguen disponibles. No se han ejecutado monitores.

En [artistProfiles.json](../src/data/artistProfiles.json), objeto Git a6314ccd72daf1dafbaca9f1042bcc4fde38412f, se contaron campos no vacíos de 918 identificadores únicos. Estas cifras miden el directorio estático. La app puede recurrir a otras fuentes. No se comprobó la vigencia de cada enlace ni la calidad editorial.

| Campo en la ficha base | Con dato | Sin dato |
| --- | ---: | ---: |
| Imagen o logo | 589 | 329 |
| Género | 431 | 487 |
| Spotify, YouTube o Bandcamp | 493 | 425 |
| Imagen o logo, género y enlace musical a la vez | 358 | 560 |
| País | 408 | 510 |
| Descripción | 762 | 156 |

El inventario antiguo de 225 referencias sin vincular es histórico. La consolidación de identidades y la cobertura editorial son métricas diferentes. Para mantener la prioridad del plan, atender primero errores de identidad, actuaciones y datos oficiales de las ediciones activas. La cobertura incompleta por sí sola no justifica reabrir el enriquecimiento masivo.

## Prueba de aceptación móvil

En dispositivos desechables, la primera ejecución abre el formulario, prueba el almacén nativo sin enviar un código, recorre los pilares y abre Karmøygeddon. Se marca Sylosis como favorita y se comprueba que todavía es posible guardarla en Mi agenda. Se intenta añadir Fury, se verifica el solape de cinco minutos, se cancela y se repite manteniendo ambas. En el segundo arranque se comprueban favorito, selección y nombres en Mi agenda sin volver a guardarlos.

[Android API 35](https://github.com/joseafd/agendafest/actions/runs/53212250453) superó las dos aperturas sin red. [iPhone simulado](https://github.com/joseafd/agendafest/actions/runs/53211685942) superó el recorrido y la recuperación tras cerrar y volver a abrir. No se simuló la desconexión de todo el sistema en iOS.

El ensayo no comprueba el tamaño táctil, la legibilidad al sol, la autonomía, la entrega de avisos ni la sincronización con el servidor real. El contador de visitas queda interceptado en la prueba de navegación.

## Decisiones antes de repartir la beta

1. **Privacidad.** [FestivalDashboard](../src/components/FestivalDashboard.tsx) solicita un incremento a CounterAPI con un identificador de festival y año al abrir la ficha. Revisar necesidad, proveedor y declaración de datos. No he activado ni retirado ese contador. [PilotAccount](../src/components/PilotAccount.tsx) ofrece cerrar sesión. No localicé ahí un flujo de eliminación de cuenta. Apple exige poder iniciar la [eliminación de cuenta](https://developer.apple.com/help/app-review/guideline-reference/5-1-1-account-deletion/) desde la app si se ofrece crearla en una aplicación enviada al App Store. Verificarlo antes de la revisión.
2. **Distribución.** Los artefactos de depuración de este repositorio público no constituyen un canal privado. No añadir secretos de firma a los trabajos actuales. Aplicar el [procedimiento de distribución](BETA_PRIVADA.md).
3. **Prueba física y actualización.** Priorizar el recorrido en iPhone cuando se disponga de firma. Mantener pendiente Android real. Sin esas evidencias, las fases 3 y 5 permanecen abiertas.

Referencias del proyecto · [Hoja de ruta](HOJA_DE_RUTA.md) · [Decisiones](DECISIONES.md) · [Estado e historial del piloto](ESTADO.md) · [Revisión de Studio y bandas](REVISION_20270101.md).
