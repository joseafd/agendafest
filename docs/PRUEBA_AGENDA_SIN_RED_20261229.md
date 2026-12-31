# Mi agenda · Prueba de navegación sin servidor

29 de diciembre de 2026 · Resultado parcial · Recuperación verificada en desarrollo

Se probó una compilación local de desarrollo con los cambios de `87fc613`. Edge 159.0.4402.78 de escritorio, Windows, perfiles temporales independientes, vista de 880 píxeles de alto. Se sirvió la aplicación compilada en un origen local, con recursos externos desactivados. Tras cargar las vistas se interrumpieron las respuestas del servidor de la aplicación y se recargó la página. El trabajador de servicio controlaba la vista con la caché `agendafest-cache-v18`.

El corte simula una pérdida de conexión con el servidor. No prueba el indicador de modo avión, las particularidades del navegador móvil, la instalación ni el cierre del proceso por el sistema operativo. No se ha certificado la versión publicada.

## Resultados con Karmøygeddon 2027

| Ancho en píxeles CSS | Recorrido | Resultado observado |
|---|---|---|
| 360 y 412 | Seguir a Sylosis desde Line Up y abrir Mi agenda. Guardar después Sylosis y Fury, mantener ambas, cortar el servidor y recargar. | Seguir la banda deja la agenda vacía. Tras guardar las dos actuaciones, se recuperan las dos y el solape de cinco minutos. En 412 se confirmó que solo Sylosis seguía marcada como banda favorita. |
| 375 | Guardar Blood Fire Death, pasar a Lista, cortar la conexión y abrir el detalle desde Mi agenda. | Se conserva el jueves 29, Gassco Stage, 23:40–00:55. Al volver a Horarios se muestran 75 minutos. |
| 390 | Guardar Sylosis, cancelar la incorporación de Fury y repetir sustituyendo. Abrir Lista y recuperar el plan tras recargar sin servidor. | Cancelar conserva Sylosis. Sustituir deja solo Fury, Ovenpaa, 23:05–23:50, hora de Oslo. |
| 440 | Guardar ambas y recargar sin servidor. | Mi agenda recupera dos actuaciones y un solape. |

## Incidencia reproducida en 412 y 390 píxeles

1. Abrir Karmøygeddon 2027 con conexión, guardar al menos un concierto y consultar Mi agenda.
2. Interrumpir la conexión y recargar. Comprobar que la edición guardada está disponible.
3. Volver a Inicio y abrir Roadburn por primera vez en ese perfil.
4. En la repetición a 390 píxeles, esperar más de cinco segundos, volver atrás y recargar.

**Resultado.** La importación dinámica de `RoadburnPreview` falla. La raíz de la aplicación queda vacía y el gesto de volver atrás simulado con el historial no recupera la pantalla. Tras recargar, Inicio y Mi agenda vuelven a funcionar con la selección intacta. No se observó pérdida de datos.

**Criterio de corrección propuesto.** Si falta una vista, mantener la navegación y explicar «Esta ficha aún no está disponible sin conexión». Ofrecer «Volver a Mi agenda» y «Reintentar». Al restablecer la conexión, el reintento debe abrir la ficha sin borrar selecciones. Verificar también una ficha ya visitada. No se debe descargar todo el catálogo para resolver este caso.

## Comprobación pendiente en la versión publicada

| Dispositivo | Navegador | Instalación | Sin cobertura y reapertura | Actualización conservando datos |
|---|---|---|---|---|
| iPhone | Safari pendiente | Pantalla de inicio pendiente | Pendiente | Pendiente |
| Android | Chrome pendiente | PWA instalada pendiente | Pendiente | Pendiente |

Usar [AgendaFest](https://agendafest.app/) y repetir las tres decisiones del solape en cada modo. Anotar modelo, versión del sistema y navegador. Abrir primero una ficha conocida y reservar otra sin visitar. Activar modo avión, cerrar y abrir, revisar los horarios y comprobar el retorno desde la ficha nueva. Reconectar y verificar las selecciones. Conservar los datos del dispositivo al comprobar la actualización.

## Repetición tras la corrección

En la nueva compilación de desarrollo, Edge a 390 píxeles, se guardó Sylosis en Karmøygeddon, se interrumpió el acceso al servidor local y se recargó. Al abrir Roadburn por primera vez, el aviso de carga fallida mantuvo la navegación. «Volver a Mi agenda» permitió consultar Sylosis, Gassco Stage, 22:05–23:10. Se volvió a abrir Roadburn sin conexión, se restableció el servidor y «Reintentar» recuperó la edición de 2027. Mi agenda conservó la actuación. La recuperación de la ficha no precarga el catálogo completo.

La incidencia anterior describe el comportamiento previo. Falta repetir el recorrido en dispositivos físicos y en la versión publicada cuando se autorice su despliegue.
