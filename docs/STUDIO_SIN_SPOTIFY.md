# Studio sin la API de Spotify

Revisión de 29 de diciembre de 2026.

## Operación

En el entorno de Studio, `SPOTIFY_ENABLED=false` desactiva la integración sin borrar las credenciales. Reiniciar Studio tras cambiar la configuración. Si se omite la variable, Studio intenta usar la API cuando dispone de las dos credenciales. Su presencia no demuestra que funcionen.

- La edición, el cartel, los escenarios y las horas proceden de las fuentes del festival. La ausencia de Spotify no justifica completar esos datos por inferencia.
- La búsqueda automática de perfiles, fotos y discografía puede quedar pendiente. Un fallo de autenticación, permisos, cuota o red detiene las consultas de Spotify del lote. Un 404 afecta a la consulta concreta.
- En la importación de horarios, una asociación existente se conserva al coincidir el identificador acreditado, el nombre registrado y los demás datos identificativos aportados. Sin pruebas se deja el campo vacío. En Excel un valor vacío conserva el anterior.
- En la primera propuesta de un horario completo se evita sustituir automáticamente una imagen existente. Las modificaciones manuales y los borradores ya guardados siguen necesitando revisar la comparación antes de aprobarlos.
- El enriquecimiento estricto usa identificadores acreditados para Wikidata y MusicBrainz. Actualmente estas búsquedas aún parten del ID de Spotify, aunque no requieren su API. La búsqueda automática de vídeos exige un canal identificado. Los enlaces e imágenes externos pueden dejar de estar disponibles aunque se conserve su URL.

## Diagnóstico

Consultar el [panel](https://developer.spotify.com/dashboard) con la cuenta propietaria y comprobar el [nivel de acceso](https://developer.spotify.com/business/documentation/web-api/concepts/access-tiers). Personal requiere Premium del titular. Business requiere aprobación. Un fallo DNS precede a la autorización y no acredita una denegación. Ante un 403 revisar nivel y permisos del recurso. Ante un 429 esperar al plazo indicado por el proveedor. No registrar secretos ni tokens.

## Prioridad acordada para las fotos de bandas

Para cubrir huecos, primero la foto promocional distribuida al festival para el cartel y después el material promocional de la web oficial de la banda. Conservar los créditos y las condiciones de uso cuando se indiquen. Studio conserva la imagen de la ficha y los bloqueos. En las propuestas nuevas, Spotify queda como opción manual. Una foto promocional propuesta muestra el origen y, si está disponible, el crédito recogido en la página. El importador comprueba el tipo y la firma de la imagen, descarta indicadores de logos, portadas y carteles y evita atribuir una imagen compartida a artistas distintos en el lote. Estos controles no sustituyen la identificación visual. La consulta tiene un presupuesto de 120 solicitudes y 30 segundos para iniciar las comprobaciones. Los casos sin resolver quedan pendientes.

### Cobertura sin servidores de Spotify

Ejecutar `node tools/audit-artist-photos.mjs` desde la raíz. El campo `withoutSpotify` cuenta cada identidad una vez. No realiza peticiones de red. Una web distinta de Spotify puede proceder de otra fuente histórica y la existencia del archivo local no certifica su licencia ni su origen.

| Inventario del 29 de diciembre de 2026 | Fichas |
| --- | ---: |
| Alguna referencia web ajena a Spotify | 515 |
| Solo queda un archivo local al descartar Spotify | 129 |
| Solo URL de Spotify | 116 |
| Sin referencia | 5 |
| Ausencia protegida | 1 |

La cobertura potencial sin URL de Spotify es 644/766 (84,1 %). Se comprobó la firma JPEG de los 129 archivos locales. Sin API, pero conservando las URL anteriores de Spotify, hay 760/766 referencias. Ninguna de las dos cifras demuestra que todos los servidores respondan ni que una importación desde cero alcance esa cobertura.

## Alternativas evaluadas

| Fuente | Uso propuesto | Límites |
| --- | --- | --- |
| Festival y banda | Fechas, cartel, web y enlaces explícitos | Una foto en una web o dossier requiere comprobar la autorización de reutilización. |
| [Wikidata](https://www.wikidata.org/wiki/Wikidata:Data_access) | Identidad, país e identificadores estructurados CC0 | Validar la entidad con una relación oficial inequívoca. Respetar los [límites de Wikimedia](https://foundation.wikimedia.org/wiki/Policy:Wikimedia_Foundation_API_Usage_Guidelines/en). |
| [Wikimedia Commons](https://commons.wikimedia.org/wiki/Commons:Reuse) | Retratos con licencia compatible | Revisar cada archivo y registrar autor, procedencia, licencia, cambios y obligaciones de atribución o de compartir bajo la misma licencia. |
| [MusicBrainz](https://musicbrainz.org/doc/About/Data_License) | Identificadores y relaciones del núcleo CC0 | Los datos suplementarios tienen otras condiciones. El uso comercial del [servicio web](https://musicbrainz.org/doc/MusicBrainz_API) requiere consultar sus condiciones comerciales. |
| [Spotify](https://developer.spotify.com/policy) | Enlaces acreditados y enriquecimiento opcional | Revisar atribución, enlaces y condiciones de visualización antes de reutilizar contenido. Premium no da una licencia general sobre las fotos. |

La propuesta para una fase posterior es vincular entidades por web oficial e identificadores independientes, guardar procedencia y licencia por imagen y dejar pendientes los homónimos sin pruebas. No se han activado nuevos servicios.
