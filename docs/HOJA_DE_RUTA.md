# AgendaFest — Hoja de ruta vigente

Aprobada para planificación y documentación el 20 de diciembre de 2026. No equivale a aprobación de despliegue ni a la implementación de todos los bloques. Sustituye la secuencia restrictiva anterior; los registros históricos se conservan. Véanse [decisiones](DECISIONES.md), [estado](ESTADO.md) y [normas de trabajo](../AGENTS.md).

## Norte del producto

Aplicación móvil para el asistente a festivales antes, durante y después. Entrega final iOS/Android; PWA como canal adicional. Alimentación oficial automatizada, rendimiento, mantenimiento humano por excepciones. El criterio de prioridad es el valor real para el asistente, no la sofisticación técnica.

| Pilar | Antes | Durante | Después |
|---|---|---|---|
| **Mis festivales** | Descubrir, carteles, fechas, entradas, novedades, seguimiento | Agenda personal, horarios, escenarios, información del recinto, consulta con mala cobertura | Histórico y próxima edición |
| **Mis bandas** | Descubrir, escuchar, filtrar, seguir, recibir novedades | Actuaciones favoritas y avisos | Próximos conciertos y festivales |
| **Mis amigos** | Conectar, compartir intereses y saber quién asistirá | Compartir agenda, quedar, puntos de encuentro y localización voluntaria | Mantener contactos y planificar nuevas citas |

Mis amigos no es una red social genérica: el foco es la experiencia compartida en festivales. La beta objetivo tendrá una base funcional en los tres pilares. Perfil, solicitudes/amistad, asistencia compartida, intereses, agendas y propuestas de encuentro constituyen el primer alcance a analizar. Descubrimiento de personas afines, ubicación temporal, grupos y mensajería requieren especificación propia; comunidad pública es evolutiva. Bloqueo, denuncia, visibilidad, minimización de datos y seguridad desde el diseño. Compartir ubicación solo por consentimiento expreso, temporal, revocable y con personas elegidas; nunca seguimiento permanente o exposición pública por defecto. No confundir punto de encuentro con GPS ni prometer localización en ausencia de conectividad.

## Datos: mínimos suficientes y fiables

- Imprescindibles: identidad de banda y participación oficial en la edición correcta.
- Alta prioridad: foto/logo (rayo de respaldo), hasta dos géneros comprobados, enlace musical válido y verificable.
- Media: país, redes oficiales y biografía propia breve (2–3 frases cuando existan hechos suficientes). No bloquear una ficha por carecer de estos datos.
- Descartado: año de formación como objetivo de producto. Discografía exhaustiva y componentes no forman parte del alcance inicial.
- No fusionar por nombre, inventar o sustituir campos bloqueados. Mantener el último dato válido ante fallos.
- Pausar nuevas líneas de enriquecimiento, incluida la ampliación de Wikidata/MusicBrainz. Conservar caché, adquisición y descubrimiento de IDs en develop; CI aprobada no acredita eficacia en producción. No activarlos ni desplegarlos por rutina.

## Catálogo 2027: ampliación selectiva

Resurrection Fest, Roadburn, Hellfest, Graspop, Copenhell y Wacken siguen siendo el conjunto de referencia para fiabilidad del seguimiento. Ya no son el límite del catálogo. Evaluar primero dos o tres candidatos adicionales, priorizando fuentes oficiales estructuradas que permitan automatizar y ediciones más maduras.

| Nivel | Evidencia oficial | Función que permite probar |
|---|---|---|
| 1 | Edición, fechas, recinto | Catálogo y favoritos |
| 2 | Cartel de bandas | Exploración y seguimiento |
| 3 | Bandas por día | Planificación diaria, sin inventar horas |
| 4 | Horarios y escenarios | Agenda personal y solapamientos |
| 5 | Mapas y servicios | Experiencia en recinto |

Los niveles 3 y 4 son prioritarios. El nivel 5 complementa, no sustituye los anteriores. Registrar fuente, edición, zona horaria, fecha de consulta, cobertura, limitaciones y método de actualización. Distinguir distribución diaria de horario real, incluida la programación que cruza medianoche. No inferir bajas por omisiones ni publicar datos no verificados. Respetar la fuente de verdad vigente de horarios (Excel) hasta aprobar un mecanismo compatible de importación automática. No editar manualmente archivos generados.

## Secuencia de bloques y resultados verificables

| Fase | Entrega | Criterio de avance |
|---|---|---|
| 1. Estabilización | Conservar el piloto y contener el enriquecimiento | Consultas válidas distinguibles de parciales; preservar último dato, cero duplicidades atribuibles al flujo, documentar incidencias y demora de altas reales |
| 2. Catálogo 2027 | Evaluar y dar de alta selectivamente festivales avanzados | Fuente oficial contrastada por edición; día confirmado separado de horario; estado y agenda coherentes |
| 3. Experiencia móvil | Mis festivales, Mis bandas y agenda con datos efectivos | Recorrido en iPhone y Android reales: favoritos, música, cartel, días, horarios cuando existan, actualización y mala conexión; agenda esencial sin cobertura |
| 4. Identidad y comunidad | Diseño y posteriormente base de cuentas, sincronización y amigos | Validar con dos usuarios reales o de prueba: solicitud/aceptación, visibilidad de asistencia, agenda compartida y encuentro; controles de privacidad y ausencia de accesos no autorizados |
| 5. Beta nativa | iOS y Android con los tres pilares básicos | Instalación y recorrido funcional en ambos sistemas; incidencias críticas resueltas; criterios de lanzamiento aprobados |
| 6. Consolidación | Comunidad, avisos personalizados y localización | Alta oficial inequívoca genera un solo aviso; encuentros y ubicación elegida funcionan con permisos y expiración; prueba de uso real |
| 7. Crecimiento | Catálogo, promoción y vías de monetización | Medir recurrencia, uso de agenda/comunidad y conversión solo cuando existan servicios y acuerdos válidos |

No son compartimentos estrictamente secuenciales: el análisis de cuentas, backend, sincronización, privacidad y costes de Mis amigos se prepara en paralelo a catálogo y agenda. La verificación física móvil no se sustituye por CI o emulación. Las fases son objetivos, no fechas de compromiso ni autorización automática de implementación.

### Próximo bloque propuesto

Evaluar fuentes oficiales de festivales europeos de 2027 con días u horarios confirmados. Proponer candidatos y coste de incorporación, sin alta o monitor manual hasta aprobar su bloque. En paralelo mantener los seis existentes y, tras la selección, comprobar agenda real. Después abordar análisis funcional/técnico de Mis amigos y validación móvil.

## Monetización: orientación futura

Considerar desde el diseño enlaces oficiales de venta de entradas que puedan admitir eventual afiliación y medición agregada de conversiones; no presupone acuerdos ni ingresos. Otras vías a evaluar: acuerdos con organizadores, promoción identificada, alojamientos, merchandising, patrocinio y funciones prémium. Preferencia inicial por acceso gratuito y evitar publicidad invasiva; validar el modelo y las condiciones antes de activarlo. No vender ni usar la ubicación de los usuarios como vía de monetización. No incorporar trackers, pagos o proveedores por esta decisión documental.

## Método y límites

Mantener controles de AGENTS.md: trabajo por bloques en develop, documentación de decisiones, CI sin despliegue y autorización expresa de promoción a main mediante PR. Ramas de estado independientes; no lanzar monitores manualmente sin autorización. No publicar ni contratar servicios por aprobar esta hoja de ruta. 
