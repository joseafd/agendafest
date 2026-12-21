# AgendaFest — Diseño funcional de **Mis amigos**

Aprobado como especificación funcional el **20 de diciembre de 2026** (Decisión 33). Alineado con [HOJA_DE_RUTA.md](HOJA_DE_RUTA.md), [DECISIONES.md](DECISIONES.md) y [ESTADO.md](ESTADO.md). Este documento **no** selecciona proveedor backend, **no** autoriza implementación ni contratación de servicios y **no** implica despliegue en producción.

## 1. Propósito y límites del pilar

**Mis amigos** es un pilar de igual rango junto a **Mis festivales**, **Mis bandas** y **Mi agenda** (decisión 34, 21 de diciembre de 2026), pero **no es una red social genérica**. No tendrá feed algorítmico, contador público de seguidores ni contenido diseñado para retener pantalla. Su único propósito es **mejorar la experiencia real entre personas que van a festivales**:

| Momento | Qué resuelve **Mis amigos** | Qué NO hace |
|---|---|---|
| **Antes** | Conectar sin fricción, saber quién asiste (`Voy` / `Me interesa`), descubrir coincidencias de bandas y festivales, coordinar primeros planes | Scraping de agenda de contactos, perfiles públicos por defecto, ranking de popularidad |
| **Durante** | Comparar agendas respetando el nivel real de datos del festival, proponer **puntos de encuentro** (texto/mapa) y, en una fase posterior, compartir **ubicación temporal voluntaria** | Prometer GPS en vivo sin cobertura, seguimiento permanente en segundo plano, sustituir a WhatsApp con un chat masivo |
| **Después** | Conservar el grupo y los festivales compartidos, facilitar el salto a la siguiente edición (`2026 → 2027`) | Inventar asistencias reales no confirmadas ni exponer históricos a desconocidos |

Principios no negociables:
- **Sin cuenta para el uso básico:** AgendaFest sigue funcionando 100 % en local para descubrir, seguir festivales/bandas y armar `Mi agenda`. La cuenta se ofrece solo al activar sincronización o **Mis amigos**.
- **Máximo rendimiento, mínimo esfuerzo:** el valor surge de cruzar datos ya existentes (`Mis festivales`, `Mis bandas`, `Mi agenda`), sin rellenar perfiles largos.
- **Honestidad de datos:** respetar la separación entre festival, edición, actuación, programación parcial e identidad de banda. Nunca cruzar homónimos por nombre ni inventar horarios/solapamientos donde solo hay día o cartel.
- **Privacidad y seguridad desde el diseño:** todo es privado salvo consentimiento expreso; bloqueo y denuncia desde el primer día; la ubicación nunca es pública ni monetizable.

---

## 2. Decisiones funcionales aprobadas (20 dic 2026)

1. **Grupos / cuadrillas:** arrancar con relaciones **1 a 1 en la fase A2** e incorporar **grupos/cuadrillas por edición en la fase A3**.
2. **Visibilidad inicial al aceptar amistad:** al aceptar una amistad se comparten por defecto **asistencia (`Voy` / `Me interesa`) y bandas en común**; la **agenda detallada** (`Mi agenda`) permanece oculta por defecto y se activa mediante un interruptor claro (global o por edición).
3. **Acceso de cuenta (beta):** empezar exclusivamente con **correo electrónico mediante enlace mágico**, sin exigir todavía login social ni **Sign in with Apple** en el arranque.
4. **Comunicación en encuentros (fase A3):** respuestas rápidas (`Voy`, `Llego tarde`, `No puedo`), nota fija breve del organizador y botón para compartir el encuentro en apps externas (WhatsApp/Telegram). Sin micro-comentarios ni chat interno en la beta.
5. **Alta de amigos (beta):** únicamente mediante **enlace de invitación o código QR** (un solo uso o caducidad corta, revocable). La búsqueda exacta por `@alias` queda para una fase posterior.

---

## 3. Arquitectura funcional y entidades

```mermaid
flowchart LR
    U["Usuario (local sin cuenta)"]
    A["Cuenta AgendaFest (correo + enlace mágico)"]
    MF["Mis festivales (seguir / preferencia)"]
    MB["Mis bandas (identidad verificada)"]
    MA["Mi agenda (actuaciones / días)"]
    AS["Asistencia por edición (Voy / Me interesa)"]
    AM["Mis amigos (relaciones 1 a 1 mutuas)"]
    GR["Grupos / cuadrillas (Fase A3)"]
    EN["Encuentros y puntos de reunión (Fase A3)"]
    UB["Ubicación temporal (opt-in, Fase B)"]

    U --> MF
    U --> MB
    U --> MA
    U -. "Sincronización al iniciar sesión" .-> A
    A --> AS
    A --> AM
    AM --> GR
    AM --> EN
    GR --> EN
    AM -. "Solo con permiso expreso y caducidad" .-> UB
    MF -. "No equivale a asistir" .-> AS
    MB --> AM
    MA -. "Opt-in por usuario o edición" .-> AM
```

| Entidad | Propósito | Regla clave |
|---|---|---|
| **Perfil de usuario** | Identidad social mínima: `@alias` interno/visible, nombre visible, avatar opcional (iniciales por defecto), idioma | Sin correo, teléfono ni nombre real visibles a terceros |
| **Relación de amistad** | Vínculo bidireccional entre dos cuentas (`pendiente`, `aceptada`, `rechazada`, `bloqueada`) | Siempre mutua; el bloqueo es unilateral y reversible solo por quien bloqueó |
| **Invitación** | Enlace o código QR para añadir a alguien sin buscarlo | Un solo uso o caducidad corta (p. ej. 48 h), revocable al instante |
| **Asistencia a edición** | Estado personal por edición (`Voy`, `Me interesa`, `Sin indicar`) | **Distinto de seguir el festival** en `Mis festivales` (seguir = noticias; `Voy` = presencia) |
| **Preferencia de visibilidad** | Qué comparte un usuario por defecto y por edición/amistad | Asistencia y bandas en común al aceptar amistad; agenda detallada opt-in |
| **Grupo / cuadrilla** *(A3)* | Conjunto pequeño de amigos (permanente o ligado a una edición concreta) | Permite comparar agendas y lanzar encuentros sin elegir persona a persona |
| **Encuentro** *(A3)* | Propuesta de reunión en una edición: título, lugar textual (o pin si hay mapa Nivel 5), día/hora opcional, nota fija y respuestas (`Voy`, `Llego tarde`, `No puedo`) | Independiente del GPS; funciona offline una vez sincronizado |
| **Sesión de ubicación temporal** *(Fase B)* | Coordenada puntual/periódica con destinatarios explícitos, duración máxima y hora de caducidad | No almacena historial largo; se borra al caducar o revocar |

---

## 4. Integración en AgendaFest (sin duplicar pantallas)

1. **Portada / navegación principal:**
   - Añadir **Mis amigos** junto a **Mis festivales**, **Mis bandas** y **Mi agenda**, con el mismo patrón visual (tarjetas limpias, estado vacío con llamada a la acción clara, paleta verde petróleo/menta y soporte ES/EN/FR).
   - Sin cuenta iniciada, la tarjeta explica en dos frases qué desbloquea («Compara carteles y agendas, sabe quién va y queda en el recinto») con acción clara **Activar Mis amigos / Iniciar sesión**, sin bloquear el resto de la app.
2. **Dentro de la plantilla común de cada edición** (sin alterar el orden ni el sentido de las seis pestañas existentes):
   - En la cabecera o resumen de edición: control discreto de asistencia (`Voy` / `Me interesa`), separado del corazón de **seguir festival**.
   - En **Bandas**: indicador opcional de «X amigos la siguen» (solo amigos con visibilidad habilitada).
   - En **Agenda** de la edición y la vista propia **Mi agenda** (integración concreta pendiente del diseño funcional de ese pilar): selector/capa **«Con amigos»** (solo cuando el usuario tenga amigos con asistencia/agenda compartida en esa edición) que superpone coincidencias y muestra **Encuentros** de esa edición.
   - En **Recinto** *(Nivel 5)*: puntos de encuentro fijados para esa edición.
3. **Dentro de la ficha de banda:**
   - Bloque ligero «Amigos que siguen a [Banda]» (respetando la **identidad verificada** de `artistProfiles.json`; si la aparición no está vinculada, solo cuenta amigos en esa misma aparición exacta, nunca por nombre).
4. **Vista propia `Mis amigos`:**
   - **Amigos:** lista A–Z con filtro, solicitudes pendientes y botón **Invitar (enlace / QR)**.
   - **En común / Próximos planes:** resumen de qué amigos van a tus mismas ediciones y encuentros próximos.
   - **Grupos** *(desde A3)*: cuadrillas para preparar cada festival.
   - **Ajustes de privacidad:** visibilidad global y por edición, interruptor de agenda compartida, lista de bloqueados y borrado de cuenta.

---

## 5. Recorridos principales y adaptación a niveles de programación

### 5.1 Alta sin fricción y migración desde datos locales

```mermaid
flowchart TD
    L["Usuario con datos locales (festivales, bandas, agenda)"] --> S["Pulsa activar Mis amigos / Iniciar sesión"]
    S --> Auth["Introduce correo y confirma enlace mágico"]
    Auth --> Check{"¿La cuenta ya tenía datos en la nube?"}
    Check -- "No" --> Up["Sube datos locales sin cambios"]
    Check -- "Sí" --> Merge["Fusión aditiva segura: conserva ambos sin borrar ni duplicar"]
    Up --> Handle["Elige nombre visible (y @alias)"]
    Merge --> Handle
    Handle --> Done["Mis amigos activo (agenda detallada oculta hasta activarla)"]
```

- Iniciar o cerrar sesión **nunca** debe borrar silenciosamente favoritos ni agenda guardada localmente. Si el usuario cierra sesión en un dispositivo compartido, se pregunta si desea conservar o limpiar la copia local de la cuenta.

### 5.2 Añadir un amigo en la beta

- **Solo enlace de invitación o código QR:** genera un enlace/QR de un solo uso o caducidad corta (revocable). Al abrirlo, la otra persona ve el nombre/avatar y confirma la amistad en un toque.
- La búsqueda exacta por `@alias` se pospone a una fase posterior para maximizar privacidad y evitar spam desde el primer día.

### 5.3 Asistencia y coincidencias por nivel oficial de edición

| Nivel oficial de la edición | Qué muestra **Mis amigos** | Qué NO calcula / NO inventa |
|---|---|---|
| **Nivel 1** (fechas y recinto) | Qué amigos han marcado `Voy` o `Me interesa` | Bandas o días |
| **Nivel 2** (cartel sin días, p. ej. Resu/Roadburn/Copenhell/Wacken) | Amigos que asisten + **bandas seguidas en común** en ese cartel | Días, escenarios ni solapamientos |
| **Nivel 3** (día y escenario opcional, p. ej. Graspop/Hellfest/Z! Live/Leyendas) | Todo lo anterior + **coincidencias por día y escenario** | Horas concretas ni solapamientos de reloj |
| **Nivel 4** (horarios reales, p. ej. ediciones con Excel) | Todo lo anterior + **agenda comparada hora a hora** (solo si el amigo activó compartir agenda), conciertos en común, conflictos y huecos libres compartidos | Asistencia física real si el usuario no la marca |
| **Nivel 5** (mapa y servicios) | Todo lo anterior + **pin de punto de encuentro** en el plano oficial del recinto | GPS continuo salvo opt-in expreso en Fase B |

Cuando una edición sube de nivel (p. ej. de Nivel 2 a Nivel 3 o 4), las coincidencias y agendas compartidas se enriquecen automáticamente sin perder asistencias, grupos ni encuentros ya creados.

### 5.4 Encuentros y puntos de reunión (Fase A3, sin GPS)

- **Campos mínimos:** edición (obligatoria), título corto, lugar textual (obligatorio si no hay pin en mapa), día/hora opcional (o anclado a «antes/después de [actuación]» en Nivel 4), destinatarios (amigo o grupo), nota fija breve (máx. ~200 caracteres).
- **Respuestas rápidas:** `Voy`, `Llego tarde`, `No puedo`.
- **Salida externa:** botón **Compartir en WhatsApp/Telegram** (texto limpio con el punto y hora, más enlace oficial cuando proceda).
- **Diferencia visible frente a GPS:** el punto de encuentro es un acuerdo estático que se descarga para consulta **sin cobertura**.

### 5.5 Ubicación temporal voluntaria *(Fase B — especificación previa)*

- **Consentimiento expreso por sesión:** nunca se activa automáticamente al llegar al recinto ni al abrir la app.
- **Duración obligatoria:** `15 min`, `30 min`, `1 h` o `Hasta fin de jornada` (con tope duro automático).
- **Destinatarios explícitos:** un amigo concreto o un grupo seleccionado; nunca público ni «todos» sin confirmación.
- **Indicador persistente y revocación en 1 toque:** banner visible «Compartiendo ubicación con [X] hasta [HH:MM] · Detener».
- **Honestidad offline y batería:** mostrar siempre antigüedad de la última señal («Última señal hace 12 min») y ofrecer alternativa manual «Enviar mi posición ahora».
- **Retención mínima:** al caducar o detener, las coordenadas se eliminan del servidor; sin histórico de movimientos ni uso para analítica, publicidad o monetización.

---

## 6. Matriz de privacidad y seguridad

| Dato | Por defecto al aceptar amistad | Configurable por usuario | Visible a no-amigos |
|---|---|---|---|
| Nombre visible y avatar | Sí | Sí (editable) | Solo al abrir una invitación válida |
| Festivales con `Voy` / `Me interesa` | Sí (para amigos) | Global o por edición (`Solo yo` / `Amigos` / `Grupo`) | No |
| Bandas seguidas en común | Sí (para amigos) | Global (`Ocultar` / `Amigos`) | No |
| **Mi agenda** (actuaciones/días elegidos) | **No (oculta hasta activar)** | Global o por edición y por amigo/grupo | No |
| Encuentros creados | Solo destinatarios | Por encuentro | No |
| Ubicación temporal *(Fase B)* | **Nunca por defecto** | Sesión temporal, opt-in manual | No |
| Correo / datos de acceso | **Nunca** | No compartible | No |

Controles obligatorios para App Store y Google Play:
- **Bloqueo unilateral inmediato:** corta en ambos sentidos la visibilidad de asistencia, bandas, agenda, encuentros futuros y ubicación activa. Si coinciden en un grupo, no rompe el grupo para los demás.
- **Denuncia / reporte:** disponible en perfil, solicitud, nota de encuentro o grupo, con motivo estructurado y bloqueo opcional en el mismo paso.
- **Prevención de abuso:** límites de generación de invitaciones y solicitudes por día.
- **Borrado real de cuenta (obligatorio en iOS):** opción en Ajustes para eliminar la cuenta, relaciones, invitaciones, encuentros propios y datos sincronizados, conservando la opción de seguir usando AgendaFest en local sin cuenta.
- **Autorización estricta en backend (diseño técnico futuro):** toda lectura/escritura validada en servidor según relación aceptada, ausencia de bloqueo y preferencias vigentes.

---

## 7. Comportamiento sin cobertura (offline-first)

- **Disponible sin conexión (en caché local):** lista de amigos, último estado conocido de `Voy`/`Me interesa` por edición, agenda compartida ya consultada y encuentros aceptados con su lugar/hora.
- **Acciones permitidas offline (en cola):** marcar asistencia propia, cambiar agenda propia, responder a un encuentro ya recibido (`Voy` / `Llego tarde` / `No puedo`) — marcadas como *«Pendiente de enviar»*.
- **Acciones que requieren red:** crear/aceptar invitaciones, crear encuentros para otros (aviso claro si no hay señal) y compartir/leer ubicación en vivo.
- **Indicador honesto:** cada vista compartida muestra «Actualizado hace X min» cuando no está en línea.

---

## 8. Fases de entrega y criterios de validación

| Fase | Alcance funcional | Criterio de cierre verificable |
|---|---|---|
| **A1 — Cuenta y sincronización** | Inicio de sesión opcional por correo (enlace mágico), perfil mínimo, migración aditiva desde local, sincronización de `Mis festivales`, `Mis bandas` y `Mi agenda`, borrado de cuenta | Un usuario con datos locales crea cuenta sin perder favoritos y recupera sus datos en un segundo dispositivo/navegador |
| **A2 — Amistad 1 a 1, asistencia e intereses** | Solicitudes, enlace/QR revocable, `Voy`/`Me interesa` por edición, privacidad por defecto (agenda oculta), bloqueo/denuncia, «Quién va» y bandas en común (identidad verificada) | Dos usuarios se agregan por QR, ven coincidencias en una edición Nivel 2 y Nivel 3 sin fusionar homónimos, y el bloqueo corta toda visibilidad |
| **A3 — Grupos, agenda compartida y encuentros** | Grupos pequeños por edición, comparativa de agendas opt-in adaptada a Niveles 2/3/4, encuentros con respuestas rápidas/nota fija/compartir externo y caché offline | Dos/tres usuarios comparan una edición con horarios reales (y una solo con días), acuerdan un punto de encuentro y lo consultan en modo avión |
| **B — Experiencia en vivo y post-festival** | Ubicación temporal voluntaria con caducidad/revocación, resumen post-festival y enlace a la siguiente edición | Prueba real en móvil con permisos explícitos, caducidad verificada, revocación inmediata y borrado de coordenadas; lectura honesta sin señal |
| **C — Evolutivo (no comprometido)** | Búsqueda exacta por `@alias`, descubrimiento opt-in de gente afín, grupos abiertos moderados | Especificación de seguridad, moderación y coste validada antes de implementar |

---

## 9. Casos límite para cubrir en el diseño técnico

1. **Identidad de banda no vinculada:** dos amigos siguen homónimos en festivales distintos sin vínculo en `artistProfiles.json`; solo se marca coincidencia si comparten `artistId` verificado o exactamente la misma aparición (`editionId + source`).
2. **Cambio de nivel de edición:** al llegar días u horarios oficiales, un encuentro ya creado no se pierde ni se duplica.
3. **Cambio de estado de asistencia:** si el creador de un encuentro pasa a `No voy`, el encuentro sigue visible para el resto con aviso claro.
4. **Bloqueo dentro de un grupo:** si A bloquea a B y ambos están en un grupo con C, A y B dejan de ver sus datos individuales entre sí, mientras C conserva su grupo normal.
5. **Conflictos offline:** un cambio offline en el móvil A y otro distinto en el móvil B sobre `Mi agenda` deben resolverse por fusión aditiva / última modificación por entidad (sin sobrescribir toda la agenda entera).
6. **Enlaces oficiales de entradas al compartir:** al compartir una invitación o festival con un amigo, se conserva la ruta oficial de entradas (compatible con futura afiliación según Decisión 31, sin trackers invasivos ni venta de datos sociales).
