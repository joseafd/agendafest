# Auditoría de metadatos — 25/12/2026

## Alcance y resultados

El directorio editable contiene 711 identidades (558 referencias de fuente y 314 de actuación). Se examinó la apertura de las 314 biografías guardadas y se contrastaron 37 anomalías seleccionadas con el artista, sello, organizador o prensa especializada. El [registro por identidad](AUDITORIA_METADATOS_20261225.json) recoge cada error y la fuente de la corrección. La auditoría no certifica el resto de biografías ni enlaces.

Se sustituyeron 37 biografías por textos propios en español, incluyendo el origen de CardiaC (Suiza) y el origen y género de Crippling Alcoholism (Estados Unidos; noise rock/post-punk). Ninguna identidad, referencia, bloqueo o redirección se alteró; no se editaron Excel o catálogo inicial generado. Copia recuperable local excluida de Git.

### Directorio, tras la corrección

| Campo | Presente sobre 711 |
|---|---:|
| Biografía | 314 |
| Origen | 351 |
| Género | 354 |
| Foto | 277 |
| Spotify (ID reconocido por AgendaFest) | 302 |
| Web oficial | 165 |
| YouTube | 335 |
| Instagram | 326 |
| Facebook | 328 |

Presencia no significa verificación, ni ausencia del directorio implica ausencia en la app: la ficha puede completarse mediante datos de la edición o recursos oficiales. Los campos suprimidos expresamente en Studio se respetan.

### Cobertura efectiva en instantáneas 2027

Datos de las instantáneas locales de catálogo y Roadburn del 23/12, medidas el 25/12 antes y después de corregir las fichas. Sin cambios en los recuentos porque se corrigieron datos existentes. No incluyen las otras tres ediciones del piloto ni la vista temporal de propuestas fotográficas de Spotify, y no comprueban que se descarguen las imágenes.

| Edición | Apariciones | Bio | Origen | Género | Spotify | Foto candidata |
|---|---:|---:|---:|---:|---:|---:|
| Copenhell | 61 | 1 | 2 | 2 | 2 | 60 |
| Graspop | 110 | 13 | 109 | 109 | 104 | 109 |
| Hellfest | 307 | 25 | 304 | 305 | 23 | 305 |
| Z! Live | 30 | 4 | 8 | 8 | 6 | 9 |
| Wacken | 95 | 3 | 93 | 5 | 89 | 95 |
| Roadburn | 51 | 3 | 3 | 4 | 2 | 16 |
| Resurrection | 72 | 5 | 9 | 9 | 7 | 25 |
| Total | 726 | 54 | 528 | 442 | 233 | 619 |

## Excepciones pendientes

- 305 valores heredados `124` en enlaces y fotos (no se consideran datos); no se reemplazan por nulos, que suprimirían alternativas oficiales. Los datos generados permanecen intactos.
- Cuatro URL de Spotify con prefijo localizado `/intl-es/artist/` no reconocidas por el parser actual: Azrael, Eden, Masters of Ceremony y Secret Sphere. La URL puede ser válida; falta normalizarla y acreditar identidad.
- Dos grupos de ID Spotify compartido: DEBLER / DEBLER SIDDHARTA y DOWN TO SUFFER / JORDI WILD DJ SET (estos últimos también comparten URL de imagen). No se fusionan ni se da por válido el enlace hasta comprobar las identidades y conservar sus referencias históricas.
- Tras la corrección no quedan biografías textualmente idénticas guardadas; siete terminan en puntos suspensivos y se marcan como posible truncación. Queda revisión factual y lingüística del resto, no solo de los primeros párrafos.
- No se ha comprobado en navegador la carga de medios, la vigencia de todas las URL ni la cobertura visual de los diez pilotos.

## Repetición del control

`node tools/review-artist-quality.mjs` emite JSON de solo lectura con cobertura, placeholders, campos protegidos ausentes, enlaces de formato no reconocido, biografías idénticas, posibles truncaciones y grupos que comparten un ID de Spotify. Los indicadores son candidatos a revisión, no permisos para fusionar ni corregir automáticamente.

La corrección se limita a este lote; integrar un control preventivo de contenido en el alta requiere definir criterios y contrastarlos con fuentes fiables, sin sustituir el control de identidad existente.
