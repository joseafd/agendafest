# AgendaFest — Diseño funcional de **Mis amigos**

Aprobado como especificación funcional el **20 de diciembre de 2026** (Decisión 33). Alineado con [HOJA_DE_RUTA.md](HOJA_DE_RUTA.md), [DECISIONES.md](DECISIONES.md) y [ESTADO.md](ESTADO.md). Este documento **no** selecciona proveedor backend, **no** autoriza implementación ni contratación de servicios y **no** implica despliegue en producción.

**Cierre de prototipado · 30 de diciembre de 2026.** La [primera versión](#17-primera-versión-social-operativa) y su [plan de integración](#18-plan-de-integración) delimitan la entrega. Los recorridos de maquetas anteriores y las fases más amplias se conservan como referencia. Las pruebas con participantes y dispositivos reales siguen pendientes.

## 1. Propósito y límites del pilar

**Mis amigos** es un pilar de igual rango junto a **Mis festivales**, **Mis bandas** y **Mi agenda** (decisión 34, 21 de diciembre de 2026), pero **no es una red social genérica**. No tendrá feed algorítmico, contador público de seguidores ni contenido diseñado para retener pantalla. Su único propósito es **mejorar la experiencia real entre personas que van a festivales**:

| Momento | Qué resuelve **Mis amigos** | Qué NO hace |
|---|---|---|
| **Antes** | Conectar sin fricción, saber quién asiste (`Voy` / `Me interesa`), descubrir coincidencias de bandas y festivales, coordinar primeros planes | Scraping de agenda de contactos, perfiles públicos por defecto, ranking de popularidad |
| **Durante** | Comparar agendas respetando el nivel real de datos del festival, proponer **puntos de reunión** (texto/mapa) y, en una fase posterior, compartir **ubicación temporal voluntaria** | Prometer GPS en vivo sin cobertura, seguimiento permanente en segundo plano, sustituir a WhatsApp con un chat masivo |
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
4. **Comunicación en quedadas (fase A3):** respuestas rápidas (`Voy`, `Llego tarde`, `No puedo`), nota fija breve del organizador y botón para compartir la quedada en apps externas (WhatsApp/Telegram). Sin micro-comentarios ni chat interno en la beta.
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
    EN["Quedadas y puntos de reunión (Fase A3)"]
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
| **Grupo / cuadrilla** *(A3)* | Conjunto pequeño de amigos (permanente o ligado a una edición concreta) | Permite comparar agendas y lanzar quedadas sin elegir persona a persona |
| **Quedada** *(A3)* | Propuesta de reunión en una edición: título, lugar textual (o pin si hay mapa Nivel 5), día/hora opcional, nota fija y respuestas (`Voy`, `Llego tarde`, `No puedo`) | Independiente del GPS; funciona offline una vez sincronizado |
| **Sesión de ubicación temporal** *(Fase B)* | Coordenada puntual/periódica con destinatarios explícitos, duración máxima y hora de caducidad | No almacena historial largo; se borra al caducar o revocar |

---

## 4. Integración en AgendaFest (sin duplicar pantallas)

1. **Portada / navegación principal:**
   - Añadir **Mis amigos** junto a **Mis festivales**, **Mis bandas** y **Mi agenda**, con el mismo patrón visual (tarjetas limpias, estado vacío con llamada a la acción clara, paleta verde petróleo/menta y soporte ES/EN/FR).
   - Sin cuenta iniciada, la tarjeta explica en dos frases qué desbloquea («Compara carteles y agendas, sabe quién va y queda en el recinto») con acción clara **Activar Mis amigos / Iniciar sesión**, sin bloquear el resto de la app.
2. **Dentro de la plantilla común de cada edición** (sin alterar el orden ni el sentido de las seis pestañas existentes):
   - En la cabecera o resumen de edición: control discreto de asistencia (`Voy` / `Me interesa`), separado del corazón de **seguir festival**.
   - En **Line Up**: indicador opcional de «X amigos la siguen» (solo amigos con visibilidad habilitada).
   - En **Horarios** de la edición y la vista propia **Mi agenda**: selector/capa **«Con amigos»** (solo cuando el usuario tenga amigos con asistencia/agenda compartida en esa edición) que superpone coincidencias y muestra **Quedadas** de esa edición.
   - En **Recinto** *(Nivel 5)*: puntos de reunión fijados para esa edición.
3. **Dentro de la ficha de banda:**
   - Bloque ligero «Amigos que siguen a [Banda]» (respetando la **identidad verificada** de `artistProfiles.json`; si la aparición no está vinculada, solo cuenta amigos en esa misma aparición exacta, nunca por nombre).
4. **Vista propia `Mis amigos`** con portada por edición, selector de festival, contactos y privacidad (decisiones 76 y 77). Los dos accesos de la decisión 70 se conservan sin exigir una elección inicial.
   - **Amigos:** lista A–Z con filtro, solicitudes pendientes y botón **Invitar (enlace / QR)**. Al abrir cada ficha se muestran los festivales que esa persona comparte.
   - **Festivales:** ediciones con acceso al detalle de quién va y a quién le interesa. Al pulsar una persona se abre su ficha. Las quedadas y la comparación de agendas corresponden a su edición.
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
| **Nivel 5** (mapa y servicios) | Todo lo anterior + **pin de punto de reunión** en el plano oficial del recinto | GPS continuo salvo opt-in expreso en Fase B |

Cuando una edición sube de nivel (p. ej. de Nivel 2 a Nivel 3 o 4), las coincidencias y agendas compartidas se enriquecen automáticamente sin perder asistencias, grupos ni quedadas ya creadas.

### 5.4 Quedadas y puntos de reunión (Fase A3, sin GPS)

- **Campos mínimos:** edición (obligatoria), título corto, lugar textual (obligatorio si no hay pin en mapa), día/hora opcional (o anclado a «antes/después de [actuación]» en Nivel 4), destinatarios (amigo o grupo), nota fija breve (máx. ~200 caracteres).
- **Respuestas rápidas:** `Voy`, `Llego tarde`, `No puedo`.
- **Salida externa:** botón **Compartir en WhatsApp/Telegram** (texto limpio con el punto y hora, más enlace oficial cuando proceda).
- **Diferencia visible frente a GPS:** el punto de reunión es un acuerdo estático que se descarga para consulta **sin cobertura**.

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
| Quedadas creadas | Solo destinatarios | Por quedada | No |
| Ubicación temporal *(Fase B)* | **Nunca por defecto** | Sesión temporal, opt-in manual | No |
| Correo / datos de acceso | **Nunca** | No compartible | No |

Controles obligatorios para App Store y Google Play:
- **Bloqueo unilateral inmediato:** corta en ambos sentidos la visibilidad de asistencia, bandas, agenda, quedadas futuras y ubicación activa. Si coinciden en un grupo, no rompe el grupo para los demás.
- **Denuncia / reporte:** disponible en perfil, solicitud, nota de quedada o grupo, con motivo estructurado y bloqueo opcional en el mismo paso.
- **Prevención de abuso:** límites de generación de invitaciones y solicitudes por día.
- **Borrado real de cuenta (obligatorio en iOS):** opción en Ajustes para eliminar la cuenta, relaciones, invitaciones, quedadas propias y datos sincronizados, conservando la opción de seguir usando AgendaFest en local sin cuenta.
- **Autorización estricta en backend (diseño técnico futuro):** toda lectura/escritura validada en servidor según relación aceptada, ausencia de bloqueo y preferencias vigentes.

---

## 7. Comportamiento sin cobertura (offline-first)

- **Disponible sin conexión (en caché local):** lista de amigos, último estado conocido de `Voy`/`Me interesa` por edición, agenda compartida ya consultada y quedadas aceptadas con su lugar/hora.
- **Acciones permitidas offline (en cola):** marcar asistencia propia, cambiar agenda propia, responder a una quedada ya recibida (`Voy` / `Llego tarde` / `No puedo`) — marcadas como *«Pendiente de enviar»*.
- **Acciones que requieren red:** crear/aceptar invitaciones, crear quedadas para otros (aviso claro si no hay señal) y compartir/leer ubicación en vivo.
- **Indicador honesto:** cada vista compartida muestra «Actualizado hace X min» cuando no está en línea.

---

## 8. Fases de entrega y criterios de validación

| Fase | Alcance funcional | Criterio de cierre verificable |
|---|---|---|
| **A1 — Cuenta y sincronización** | Inicio de sesión opcional por correo (enlace mágico), perfil mínimo, migración aditiva desde local, sincronización de `Mis festivales`, `Mis bandas` y `Mi agenda`, borrado de cuenta | Un usuario con datos locales crea cuenta sin perder favoritos y recupera sus datos en un segundo dispositivo/navegador |
| **A2 — Amistad 1 a 1, asistencia e intereses** | Solicitudes, enlace/QR revocable, `Voy`/`Me interesa` por edición, privacidad por defecto (agenda oculta), bloqueo/denuncia, «Quién va» y bandas en común (identidad verificada) | Dos usuarios se agregan por QR, ven coincidencias en una edición Nivel 2 y Nivel 3 sin fusionar homónimos, y el bloqueo corta toda visibilidad |
| **A3 — Grupos, agenda compartida y quedadas** | Grupos pequeños por edición, comparativa de agendas opt-in adaptada a Niveles 2/3/4, quedadas con respuestas rápidas/nota fija/compartir externo y caché offline | Dos/tres usuarios comparan una edición con horarios reales (y una solo con días), acuerdan un punto de reunión y lo consultan en modo avión |
| **B — Experiencia en vivo y post-festival** | Ubicación temporal voluntaria con caducidad/revocación, resumen post-festival y enlace a la siguiente edición | Prueba real en móvil con permisos explícitos, caducidad verificada, revocación inmediata y borrado de coordenadas; lectura honesta sin señal |
| **C — Evolutivo (no comprometido)** | Búsqueda exacta por `@alias`, descubrimiento opt-in de gente afín, grupos abiertos moderados | Especificación de seguridad, moderación y coste validada antes de implementar |

---

## 9. Casos límite para cubrir en el diseño técnico

1. **Identidad de banda no vinculada:** dos amigos siguen homónimos en festivales distintos sin vínculo en `artistProfiles.json`; solo se marca coincidencia si comparten `artistId` verificado o exactamente la misma aparición (`editionId + source`).
2. **Cambio de nivel de edición:** al llegar días u horarios oficiales, una quedada ya creada no se pierde ni se duplica.
3. **Cambio de estado de asistencia:** si el creador de una quedada pasa a `No voy`, la quedada sigue visible para el resto con aviso claro.
4. **Bloqueo dentro de un grupo:** si A bloquea a B y ambos están en un grupo con C, A y B dejan de ver sus datos individuales entre sí, mientras C conserva su grupo normal.
5. **Conflictos offline:** un cambio offline en el móvil A y otro distinto en el móvil B sobre `Mi agenda` deben resolverse por fusión aditiva / última modificación por entidad (sin sobrescribir toda la agenda entera).
6. **Enlaces oficiales de entradas al compartir:** al compartir una invitación o festival con un amigo, se conserva la ruta oficial de entradas (compatible con futura afiliación según Decisión 31, sin trackers invasivos ni venta de datos sociales).

---

## 10. Recorrido de prueba de Mis amigos

Propuesta funcional del 29 de diciembre para revisar antes del diseño técnico. Los nombres, las invitaciones y el lugar de la quedada son ficticios. El horario pertenece al programa de Karmøygeddon 2027. La prueba recorre A2 y A3 por separado. La cuenta y la sincronización de A1 son una dependencia.

### A2 · Invitar y saber quién va

| Pantalla | Qué ve la persona | Qué puede hacer |
|---|---|---|
| Amigos, sin cuenta | «Descubre quién va a tus festivales y organiza una quedada». «Tu agenda seguirá siendo privada». | Activar Mis amigos con el correo o volver a la app sin iniciar sesión. |
| Mis amigos, lista vacía | «Todavía no has añadido a nadie». | Invitar mediante enlace o mostrar un QR. Cancelar una invitación pendiente. |
| Invitación de Ana | Nombre, avatar y aviso «Al aceptar, Ana podrá ver la asistencia que compartas y las bandas que seguís en común. Tu agenda seguirá siendo privada». | Revisar visibilidad, aceptar o rechazar. Una invitación ya usada, revocada o caducada no permite acceder al perfil. |
| Karmøygeddon 2027 | Corazón para seguir el festival. Aparte, «¿Vas a esta edición?» con «Voy», «Me interesa» y «Sin indicar». Debajo, el público elegido. | Cambiar asistencia o visibilidad sin añadir conciertos, seguir el festival ni cambiar otras ediciones. |
| Quién va | «Van · Ana» y «Les interesa · Leo», si han compartido su estado. | Abrir una ficha para ver coincidencias. Una persona con asistencia oculta no aparece en los recuentos. |
| Ficha de Ana | «Seguís a Sylosis». La ficha no revela si ha guardado su concierto. | Revisar qué comparto con Ana, retirar amistad, bloquear o denunciar. |

**Prueba de privacidad.** Ana sigue a Sylosis y guarda Fury. Su amigo sigue a Sylosis. Ambos ven la banda en común. El amigo no ve Fury, ni el número de actuaciones guardadas, ni un supuesto hueco libre durante el concierto. Si Ana pasa de «Voy» a «Sin indicar», se retira de «Quién va». El cambio no significa que haya cancelado una entrada.

### A3 · Comparar agendas y quedar en el recinto

La entrada **Con amigos** se sitúa en Mi agenda, dentro de la edición. Desde Horarios se accede a la misma comparación. Solo se ofrecen las agendas que sus titulares hayan compartido. El permiso de Ana para consultar su agenda no concede acceso a la agenda de quien la consulta.

| Jueves 29 de abril · hora de Kopervik | Mi selección | Agenda que Ana ha compartido |
|---|---|---|
| 22:05–23:10 | Sylosis · Gassco Stage | Sin selección visible |
| 23:05–23:50 | Sin selección visible | Fury · Ovenpaa |

**Lectura de la comparación.** Hay cinco minutos en los que cada persona ha elegido un concierto distinto. Ninguna tiene un conflicto en su propia agenda. Si una sola persona guarda ambos conciertos, le corresponde el aviso personal de cinco minutos. La comparación nunca elimina una selección.

**Proponer quedada**

1. Elegir a Ana y la edición de 2027. Mostrar los destinatarios antes de enviar.
2. Escribir «Después de Fury» y «Junto a la entrada principal». Elegir «Al terminar Fury». Mostrar jueves 29, 23:50, hora local del recinto. El lugar es texto aportado por la persona que organiza.
3. Ana recibe la propuesta y responde «Voy», «Llego tarde» o «No puedo». Su respuesta afecta únicamente a la quedada. No cambia su asistencia al festival ni guarda Fury.
4. Si cambia el horario, mostrar la referencia anterior y la nueva al organizador para que confirme el ajuste. Si se cancela la actuación, conservar el lugar y pedir otra hora. No enviar cambios sin confirmar.
5. Con la quedada abierta previamente, mostrar lugar, hora, nota y última actualización sin cobertura. Una respuesta pendiente de envío solo la ve quien la ha redactado. Cuando vuelva la red, comprobar que la quedada y el permiso siguen vigentes antes de enviarla.

Si el festival solo ha anunciado el cartel, aún se puede acordar un lugar y una hora propios. La hora se identifica como propuesta por el grupo. La opción de anclar a un concierto solo aparece cuando existe el dato oficial correspondiente.

### Pruebas que deben pasar antes de abrir la beta social

| Acción | Resultado esperado |
|---|---|
| Abrir dos veces la misma invitación de un solo uso | Una sola amistad. El segundo intento no revela datos adicionales. |
| Compartir solo Karmøygeddon 2027 con Ana | Leo y otras ediciones quedan fuera. Desactivar el permiso retira el acceso en la siguiente consulta. |
| Ocultar la agenda después de aceptar una quedada | La quedada conserva sus datos propios. No permite consultar el resto del plan. |
| Bloquear a Ana en una cuadrilla con Leo | Se interrumpe el acceso mutuo y desaparecen las coincidencias entre ambas personas. Leo conserva las relaciones permitidas. |
| Recuperar conexión después de un bloqueo | Antes de presentar datos actualizados o reenviar respuestas, retirar las copias sin permiso y descartar los envíos que ya no procedan. Un equipo desconectado no puede conocer una revocación remota hasta sincronizar. |
| Cambiar de año o abrir otra edición de la misma banda | No arrastrar asistencia, quedadas ni permisos específicos de la edición anterior. |
| Compartir por una aplicación externa | Previsualizar destinatarios y texto. Excluir lista de amigos, notas privadas, agenda detallada y credenciales de invitación. |

**Dos cuestiones pendientes.** El caso 9.3 menciona «No voy», aunque los estados aprobados son «Voy», «Me interesa» y «Sin indicar». Se propone separar la cancelación explícita de una cita de la simple retirada de «Voy». Ocultar la asistencia no debería avisar al grupo ni dar por cancelada la quedada.

 Para evitar que un cambio de hora desplace una cita sin avisar, se propone exigir confirmación del organizador cuando la cita dependa de una actuación modificada. La especificación aprobada permite vincular la cita a la actuación y todavía no fija esta regla.

## 11. Coincidencias musicales y búsqueda de huecos

La decisión 72 sitúa las coincidencias en la entrada de Mis amigos. Se mantienen las pestañas superiores Amigos y Festivales. La agenda de la edición reúne las actuaciones comparadas, la búsqueda de huecos y las quedadas de la jornada. Se retira el acceso independiente a Quedadas. El prototipo se limita al jueves 29 de abril de Karmøygeddon 2027, con el programa del catálogo y participantes, elecciones y propuestas ficticios.

### Tres recorridos

1. **Con quién ver un concierto.** Mostrar las actuaciones guardadas por mí que coinciden con al menos una selección visible de otra persona. En la ficha se distinguen quienes siguen a la banda y quienes han elegido esa actuación concreta. Al quitar el concierto desaparece la coincidencia personal. En la aplicación, utilizar el identificador de actuación dentro de su edición. El nombre y el escenario por sí solos son insuficientes.
2. **Cuándo podemos quedar.** Elegir participantes, intervalo, duración mínima y margen antes y después de cada actuación. Presentar primero las franjas para todos y después alternativas indicando las personas incluidas. Contar siempre a quien organiza. Marcar los permisos ausentes y horarios incompletos como disponibilidad desconocida. Un intervalo sin planes registrados es una sugerencia que los destinatarios deben confirmar.
3. **Quedar antes o después.** Desde una actuación, ofrecer una propuesta con referencia al concierto y una hora modificable. Desde un hueco, precargar la franja compatible y las personas correspondientes. El organizador indica el lugar. Permitir respuestas rápidas y preparar un texto para compartir fuera de la aplicación sin enviar nombres, notas privadas ni agendas. Ante un cambio de programa, advertir si afecta a la propuesta y mantener la hora original hasta que se decida qué hacer.

### Cálculo del prototipo

Para esta jornada se usan minutos desde el inicio del día local. Las 00:55 del viernes equivalen al minuto 1495 del jueves. Los intervalos incluyen el inicio y excluyen el final. Se amplían los conciertos por el margen elegido, se descuentan las quedadas aceptadas o propuestas y se recorre la unión de intervalos ocupados dentro de la franja solicitada. Se descartan huecos más cortos que la duración solicitada. Se priorizan grupos más grandes y se omiten alternativas contenidas por completo en una opción de mayor cobertura.

El ejemplo calcula subconjuntos de dos agendas de amigos con horarios completos. Antes de usarlo con cuadrillas grandes, sustituir la enumeración de subconjuntos por un barrido de intervalos de inicio válidos por participante. Usar fechas y zona horaria del recinto, permisos vigentes y revisión de programa. No exponer disponibilidad de terceros a otros invitados.

### Casos reproducibles

- Con Ana y Dani, duración de 30 minutos, margen de 5 y franja de 16:00 a 01:00, se obtienen 16:00–16:35, 17:30–18:35 y 20:55–22:00 para los tres. El primer intervalo empieza en el límite de búsqueda.
- Incluir a Leo, con agenda privada, o a Bea, con datos incompletos, impide anunciar un hueco de todo el grupo. Pueden seguir mostrándose alternativas para quienes tengan datos suficientes.
- Proponer 20:55–21:25 y simular el adelanto de Sylosis a las 21:20. Comprobar el aviso y que la propuesta conserve su hora. Restaurar el horario al terminar.
- Desde Blood Fire Death, elegir quedar después. Con cinco minutos de margen, proponer la 01:00 del viernes 30. El concierto pertenece a la jornada del jueves.
- Bloquear a Ana retira sus coincidencias y propuestas de las vistas. Las respuestas sin conexión se marcan pendientes en la simulación.

Los controles de red y cambio de hora son simulaciones locales. No se envían invitaciones ni se activa sincronización social. La integración con datos reales queda pendiente.

## 12. Comparación gráfica por columnas

El prototipo abre Agendas en Columnas y mantiene Lista como alternativa. La primera columna recoge la selección propia y las siguientes muestran los horarios visibles de los amigos elegidos. Las horas y los nombres se mantienen a la vista al desplazarse. La altura de una tarjeta corresponde a su duración y su posición vertical al inicio en la hora local del recinto. La madrugada se presenta a continuación de la noche, dentro de la jornada del festival.

- **Coincidencia.** Cuando dos personas han guardado la misma actuación y una de ellas es el usuario, sus tarjetas quedan alineadas y marcadas con «En común». Seguir a la banda no basta.
- **Solape personal.** Dos actuaciones simultáneas de la misma persona se colocan lado a lado dentro de su columna. El aviso indica los minutos de conflicto. Si hace falta más espacio se desplaza la cuadrícula, sin ensanchar el resto de la página.
- **Huecos comunes.** Las bandas horizontales discontinuas permiten iniciar una propuesta para todo el grupo según la duración, el margen y la franja elegidos en Buscar hueco. No afirman que los asistentes estén disponibles. Si se selecciona una agenda privada o incompleta, mostrar el motivo, sin dibujar una columna vacía ni ofrecer huecos de todo el grupo.
- **Acciones.** Pulsar una actuación abre la ficha con las opciones de quedar antes o después. Cambiar a Lista conserva la selección. Los atajos horarios permiten saltar a otra parte de la jornada.

### Recorrido de prueba

Karmøygeddon 2027, jueves 29. Comprobar Evig Natt con Ana y Sylosis con Dani. Al pulsar Fury en la columna de Ana y añadirla a la agenda propia, se muestra el solape personal de cinco minutos con Sylosis. Quitar Fury y usar la franja común de 20:55 a 22:00 para proponer una quedada. Seleccionar una agenda privada debe retirar los huecos de todo el grupo. El prototipo usa horarios del catálogo y selecciones ficticias.

La columna Tú permanece junto a las horas durante el desplazamiento horizontal. Activar **Solo coincidencias** con Ana y Dani muestra Evig Natt y Sylosis en dos filas consecutivas, sin representar el tiempo entre ellas. Cambiar a Lista conserva el filtro. Al retirar a Ana queda Sylosis. Al retirar también a Dani se puede volver a la agenda completa. Buscar hueco mantiene los mismos intervalos con el filtro activado o desactivado.

## 13. Jornadas y Ahora en el festival

Agendas arranca con Solo coincidencias activado. El selector permite recorrer las tres jornadas de Karmøygeddon 2027, con 41 actuaciones del catálogo de desarrollo y selecciones de ejemplo. Cada jornada mantiene sus propias selecciones y quedadas. Las actuaciones de madrugada pertenecen al programa de la jornada anterior.

Ahora en el festival toma la hora de Kopervik (Europe/Oslo) durante el festival. Fuera de fecha se indica la hora simulada y se puede modificar. Muestra los conciertos de la agenda personal en curso y el siguiente, aunque no haya coincidencias. Solo figuran los amigos seleccionados que comparten horario y han guardado esa actuación.

Para comprobarlo, elegir el viernes a las 19:10 y revisar Dynazty y Ensiferum. Cambiar a las 00:30 y comprobar Children of Bodom en la madrugada del sábado. En la jornada del sábado, proponer una quedada después de Epica y comprobar el domingo 2 de mayo en el detalle.

## 14. Portada por festival y revisión de usabilidad

La versión 7 del prototipo sustituye la navegación anterior por una portada de edición. Antes muestra quién va, coincidencias y quedadas. Durante incorpora el concierto actual, el siguiente y la próxima franja común disponible. Después resume selecciones compartidas de las tres jornadas y muestra otros festivales con asistencia o interés de amigos. El resumen no acredita asistencia. El menú Demo permite recorrer los tres escenarios de Karmøygeddon. Las demás ediciones de ejemplo solo muestran asistencia e interés.

La comparación conserva columnas y lista, Tú fijo y el filtro En común. Al proponer una quedada aparece primero un hueco calculado con todas las actuaciones de las agendas elegidas. Los ajustes se despliegan en Más opciones. Se puede elegir otra hora o quedar en torno a un concierto. Una agenda desconocida impide afirmar que hay hueco para todos.

Revisión automatizada en Edge a 320, 390 y 430 px de ancho por 880 de alto. Se localizaron acciones por su texto visible y se comprobaron también controles por identificador. Se recorrieron cambios de día, comparación, solape, privacidad, respuesta, propuesta, madrugada, bloqueo y cierre del festival. Se corrigieron la vuelta tras guardar una propuesta y la fecha de madrugada. Falta observar a personas sin instrucciones en un móvil real. Tareas para la prueba: averiguar quién va, identificar una coincidencia, proponer una quedada y encontrarla después. Registrar dudas, errores, ayuda solicitada y finalización.

## 15. Integración social en las vistas musicales

**Diseño de referencia · 30 de diciembre de 2026.** Alcance funcional para la aplicación. La versión 7 del prototipo sigue siendo independiente. Esta propuesta concreta el apartado 4 y toma como referencia la portada por edición de la decisión 76.

### Un recorrido desde cualquier actuación

Una persona abre un concierto desde su agenda, el horario o el cartel. En la ficha reconoce quién lo ha guardado, elige quedar antes o después y revisa destinatarios, fecha, hora y lugar. Al guardar, vuelve a la pantalla de origen con el día, filtros y desplazamiento conservados. Una confirmación breve ofrece «Ver quedada». La misma propuesta se consulta desde Mi agenda y Mis amigos.

| Vista | Pregunta que resuelve | Presentación y acción |
| --- | --- | --- |
| Mi agenda | ¿Con quién coincido y dónde hemos quedado? | Con «Con amigos» activo, bajo la hora y el escenario aparece «Con Dani» o «Con 3 amigos». Al abrir la tarjeta se ve la ficha habitual. Las quedadas se agrupan bajo la fecha de su edición, antes de la cuadrícula de fotos. En una lista cronológica se intercalan por hora. |
| Horarios | ¿Qué conciertos han elegido mis amigos? | «Con amigos» añade «Dani lo ha guardado» o «3 amigos lo han guardado» a las actuaciones visibles, también a las que yo no he elegido. Conserva el programa completo, los solapes y los filtros. En espacios estrechos se usa el icono de personas y la cifra con etiqueta accesible. Las quedadas están en una franja del día, fuera de los escenarios. |
| Line Up | ¿Qué bandas seguimos en común? | Una línea bajo el nombre y los datos disponibles indica «También la sigue Ana» o «También la siguen 3 amigos». Solo aparece si yo también sigo a la banda y hay permiso. Se mantienen libres de novedades las esquinas de corazón y calendario. Tocar la tarjeta abre su ficha. |
| Ficha de banda | ¿A quién le interesa la banda y con quién puedo quedar? | Tras los datos de la actuación, antes de la biografía, separar «Han guardado este concierto» de «También siguen a la banda». Mostrar nombres y permitir desplegar la lista si es larga. Una sola acción «Quedar» abre las opciones de la actuación elegida. |

### Visibilidad y acciones

- En Mi agenda y Horarios, «Con amigos» se ofrece si hay información de agenda compartida en la edición. Es un control de visualización que conserva la preferencia por edición entre ambas vistas. El primer uso se propone desactivado. Activarlo nunca concede permisos. Las quedadas propias o aceptadas y las invitaciones pendientes siguen accesibles aunque se oculte la comparación.
- Sin datos compartidos, conservar el diseño habitual y omitir contadores vacíos. Si falta espacio, conservar primero banda, hora, escenario, cancelación, solape e indicación de directo. Mantener el acceso a la información social desde la ficha.
- En la ficha general de una banda, mostrar solo seguimiento común. Para quedar, elegir primero una actuación entre las ediciones disponibles. Si una banda toca dos veces, cada pase mantiene sus propios participantes. La identidad acreditada permite reconocer seguidores entre ediciones. Una coincidencia de nombre nunca basta.
- Usar únicamente actuaciones de la misma edición y referencia de actuación. Si falta la hora, se puede mostrar quién la guardó. Ocultar «Antes» y «Después» hasta contar con inicio o fin confirmado, respectivamente. Sin horario suficiente, no inferir un hueco. Una quedada manual requiere fecha, hora y lugar explícitos.
- Proponer inicialmente a quienes han guardado el mismo pase y comparten ese dato. Revisar la selección antes de enviar. Si solo hay seguidores, abrir el selector sin preseleccionar a nadie. Comprobar el intervalo contra las agendas completas disponibles, márgenes y otras quedadas. No considerar libre una agenda privada o incompleta.
- Una invitación pendiente permite «Responder». Una propuesta propia indica «Sin confirmar». La respuesta afirmativa figura en el plan personal. Rechazarla la retira del plan. La referencia de quedada es única en todas las vistas. Quitar el concierto de Mi agenda no cancela la quedada.
- Ante cambios de hora o cancelación, avisar sin mover automáticamente la cita. Respetar la jornada del festival y mostrar la fecha civil real después de medianoche. En el histórico se consultan selecciones sin deducir asistencia. Sin cobertura, identificar la última copia y evitar confirmar un envío que no se ha realizado.
- Aplicar los mismos permisos, bloqueo y revocación a nombres, cifras y sugerencias. No mostrar ubicación. Prever etiquetas accesibles y textos ES, EN y FR.

### Ejemplo y validación

En los datos ficticios del jueves de Karmøygeddon, Ana sigue a Sylosis y Dani ha guardado el concierto de las 22:05. Si el usuario también sigue a la banda, el cartel muestra a Ana. El horario muestra a Dani. La ficha distingue ambos motivos y propone a Dani para quedar. La invitación independiente de Ana a las 21:45 sigue visible y, si está aceptada, ocupa ese intervalo.

| Prueba | Resultado esperado |
| --- | --- |
| Abrir Sylosis desde las tres vistas | Misma actuación y participantes. Volver conserva el contexto de cada vista. |
| Activar y desactivar «Con amigos» | Se mantienen calendario, favoritos, programa, solapes y quedadas. La agenda personal sigue privada. |
| Consultar otra edición, un segundo pase o una banda homónima | Sin arrastre de participantes. Solo el seguimiento acreditado de la misma identidad puede ser común. |
| Ocultar la agenda de Dani o bloquearlo | Desaparece su aportación al recuento y a la selección sugerida. El bloqueo afecta además a las propuestas compartidas. |
| Recibir una invitación, aceptarla y cambiar el horario del concierto | Una sola quedada, estado coherente y aviso de posible conflicto sin alterar la hora acordada. |
| Abrir una actuación sin hora, una cancelada y una pasada | Sin horas inventadas ni sugerencias para un pase cancelado o terminado. |

Para una futura implementación, revisar conjuntamente AgendaSelectionList, ScheduleAct en HoursView y StagesView, LineupView, AnnouncedBandDetail y BandDetailModal. Cubrir también la programación parcial. Reutilizar la ficha y las acciones existentes, con una única consulta de datos visibles para las cuatro vistas.

## 16. Prototipo navegable de integración social

AgendaFest_Social.html es una maqueta independiente que conserva la versión previa de Mis amigos en otro archivo. La navegación inferior de prueba ofrece acceso directo a Mi agenda, Horarios, Line Up y Mis amigos. La ficha de banda se abre desde cada actuación. Esta navegación sirve para evaluar el recorrido y no sustituye los cuatro pilares de la aplicación.

El prototipo utiliza las 41 actuaciones y fichas de Karmøygeddon 2027, ilustraciones integradas, selecciones ficticias y datos temporales que se reinician al recargar. Con amigos comienza desactivado. Se comparte la preferencia entre Mi agenda y Horarios sin modificar la privacidad. El seguimiento común se presenta por separado en Line Up.

Prueba en Edge a 320, 390 y 430 px de ancho. Se abrieron las 41 fichas, se distinguió a Ana de Dani en Sylosis y se comprobó el destinatario sugerido. Al proponer una quedada desde Line Up se mantuvieron escenario y desplazamiento. Al proponer otra desde Horarios sin coincidencias se verificaron la selección inicial vacía y la posición del concierto tras insertar la quedada. También se revisaron solapes, cambio de día, lista cronológica, respuesta, bloqueo e histórico. Falta validar en móvil real. No hay cuentas, envíos ni cambios en la aplicación.

## 17. Primera versión social operativa

**Alcance funcional cerrado · 30 de diciembre de 2026 · Decisión 77.** El objetivo es que dos amigos puedan descubrir una coincidencia, acordar una quedada y consultarla sin cobertura. La entrega comprende A1, A2 y una parte de A3 del apartado 8. No autoriza la contratación de servicios, la activación de cuentas ni la implementación en producción.

### Alcance y orden de trabajo

| Bloque | Incluir en la primera versión | Prueba para darlo por bueno |
| --- | --- | --- |
| 1. Cuenta opcional | Conservar el uso local sin registro. Perfil mínimo, inicio por enlace de correo, recuperación automática de favoritos y agenda de la cuenta y borrado. [Diseño del piloto](PILOTO_CUENTAS.md). | Acceder desde otro dispositivo y recuperar las selecciones sin duplicados. Una cuenta nueva no hereda datos de prueba. Volver a probar sin cuenta. |
| 2. Amistad y edición | Invitar mediante enlace o QR revocable, aceptar o rechazar, eliminar amistad, bloquear, denunciar y elegir Voy o Me interesa por edición. | Dos cuentas se agregan. Una invitación revocada no permite acceder. Una edición distinta no hereda asistencia ni permisos. |
| 3. Coincidencias | Agenda privada inicialmente. Permiso explícito por persona y edición. Comparación sencilla por día en lista. Ver quién sigue una banda y quién ha guardado la actuación en las cuatro vistas del apartado 15. | Ocultar y volver a compartir una agenda. Ver coincidencias nunca activa la publicación de la propia. Verificar los dos pases de una banda y dos bandas homónimas. |
| 4. Quedada | Elegir destinatarios de una propuesta sin crear grupo permanente. Antes, después u hora manual, lugar, respuestas breves, retirada y aviso de solape. Proponer un primer hueco si todas las agendas elegidas tienen horarios suficientes. | Proponer desde una ficha, responder desde la otra cuenta y comprobar un único plan coherente. Cambiar la hora del concierto conserva la cita y genera aviso. Sin horarios, permitir una cita manual. |
| 5. Uso en el recinto | Ahora y siguiente concierto de la agenda personal, junto con coincidencias visibles. Guardar la última copia de planes autorizados, indicar su antigüedad y distinguir respuesta pendiente de sincronizada. | Activar modo avión después de sincronizar. Abrir la cita sin red, responder y recuperar la conexión sin duplicados. Si se retiró el acceso mientras no había red, invalidar los datos al reconectar antes de aplicar cambios. |

**Aplazar** la comparación avanzada por columnas, la optimización de huecos para subgrupos, los grupos permanentes, la ubicación temporal y el resumen posterior. Mantener las variantes de la maqueta para comparar su utilidad. La mensajería general queda fuera del objetivo.

### Revisión del prototipo

Se compactó cada invitación en una fila con hora, lugar, persona y respuesta. Hasta tres quedan a la vista. A partir de la cuarta se puede desplegar el resto. Se aclaró la diferencia entre consultar coincidencias y compartir la agenda. Se añadieron el regreso a Mi agenda desde la propuesta y Deshacer al quitar una actuación desde la tarjeta. Se alinearon las tarjetas de dos columnas con formato 4:3, se aplicó la paleta del programa, se recuperó la presentación oscura del Line Up y se mantuvo el cierre de la ficha al desplazarse.

Comprobación visual en Edge y recorrido automatizado en 320, 390 y 430 px. Se abrieron las 41 fichas en cada tamaño. Se probaron tres quedadas el mismo día, vuelta al origen, filtros, solapes, privacidad inicial, bloqueo y retirada accidental. Son pruebas de una maqueta con ilustraciones y datos ficticios. El estado se reinicia al recargar. No se han probado cuentas, envío real, sincronización ni una sesión con usuarios externos.

**Validación de uso pendiente.** Entregar el móvil sin explicar la navegación y pedir que averigüen quién ha guardado Sylosis, que propongan una cita a esa persona, que localicen la respuesta y que comprueben si su propia agenda sigue privada. Registrar las dudas, pulsaciones equivocadas y tareas que requieren ayuda. Repetir con otra persona que no conozca la maqueta.

## 18. Plan de integración

La maqueta queda como referencia de interacción. No importar su HTML, sus contactos, su reloj de prueba ni su navegación inferior a la aplicación. Mantener los cuatro pilares y la plantilla existente de todas las ediciones. La validación del apartado 17 forma parte de la aceptación de la entrega.

### Secuencia y dependencias

| Orden | Trabajo previsto | Dependencia y condición para avanzar |
| --- | --- | --- |
| 0. Base de comparación | Revisar en iPhone y Android la agenda local, el solape Sylosis y Fury, la madrugada y el reintento de Roadburn tras recuperar cobertura. Comprobar el flujo social de la maqueta sin instrucciones. | Antes de implementar, separar incidencias existentes de regresiones. Trabajar desde un árbol de desarrollo limpio y conservar los cambios ajenos. |
| 1. Datos locales | Inventariar las selecciones con y sin horario, favoritas y ediciones. Adaptar storage.ts, agendaSelections.ts, agendaReconciliation.ts, bandFollowing.ts y festivalFollowing.ts mediante una interfaz común. Ensayar migración y sincronización con un servidor simulado. | Sin cuentas externas. Probar pérdida de red, cierre a mitad de migración, cuota agotada, reintento y cambio de usuario. Comparar conjuntos de identificadores antes y después. |
| 2. Cuenta opcional | Tras aprobar proveedor y entorno, implementar entrada por enlace, restauración de sesión, sincronización incremental, exportación, cierre y borrado. Revisar enlaces de retorno en PWA, iOS y Android y exclusiones de caché en public/sw.js. | Superar A1 con dos dispositivos. El modo sin cuenta mantiene todas las funciones personales. |
| 3. Amistad y permisos | Invitación revocable, amistad, asistencia, intereses visibles, permisos por edición, bloqueo y denuncia. Alta de amistades separada del enlace de acceso. | Superar A2 con A y B como amigos y C sin permiso. Revocar durante una sesión y después de un periodo sin red. |
| 4. Integración musical | Alimentar Mi agenda, Horarios, Line Up, fichas y portada de Mis amigos desde una consulta compartida por edición. Mostrar lista de coincidencias y Ahora. Usar los componentes del apartado 15 y traducir en ES, EN y FR. | Comprobar una edición actual, una histórica y otra de prueba, con cartel sin días, con días y con horario completo. Comprobar dos pases de una banda, homónimos, solapes y cambio de escenario. |
| 5. Quedadas | Crear un plan único, responder, retirar y consultar sin conexión. Validar hora local, margen, datos incompletos y cambios de programación. Guardar respuestas pendientes de envío por cuenta. | Superar A3 en su alcance inicial. El mismo plan se ve en todas las vistas. Un reintento no duplica la respuesta. Un bloqueo impide el reenvío. |
| 6. Beta controlada | Medir el pico de accesos y la recuperación tras cortes de red con datos sintéticos autorizados. Repetir las tareas del apartado 17 en móviles físicos. | Exigir pruebas dirigidas, compilación y verificación integral local o en CI de develop. Resolver fallos antes de ampliar usuarios. La publicación tiene su propio proceso de aprobación. |

### Recuperación y límites

- Usar activación progresiva por bloque. Si falla la parte social, poder desactivarla conservando la agenda, las selecciones locales y la cola propia sin confirmar. Evitar migraciones destructivas. Una desactivación nunca recupera una copia privada revocada.
- Ante errores de permisos, ocultar los datos afectados y detener la ampliación. Ante pérdida de selecciones, detener la migración y ofrecer restauración comprobada. Si falla el correo, conservar el acceso local y comunicar el estado de la sesión.
- Criterios de parada de la beta: cualquier acceso indebido, pérdida de datos o duplicación de una quedada. Registrar latencia, tasa de errores y tiempo de vaciado de la cola sin guardar nombres, enlaces ni itinerarios.
- [Arquitectura, hipótesis económicas y prueba de carga](CUENTAS_Y_SINCRONIZACION.md). El proveedor y los servicios externos quedan pendientes de decisión.

## 19. Invitaciones del piloto

A2.1 se limita a la amistad. El enlace contiene un secreto de un solo uso en el fragmento. Se retira de la barra al arrancar y se conserva en memoria para el acceso por código. Quien tenga el enlace puede aceptarlo o rechazarlo con una cuenta activa. Enviarlo individualmente. El QR se genera en el dispositivo. El servidor conserva el resumen del secreto, admite hasta diez invitaciones pendientes por emisor y las caduca a las 48 horas. Al salir de la vista no se puede recuperar el enlace emitido. Revocar por referencia y crear otro si hace falta. Actualizar para consultar la lista tras una aceptación.

### Privacidad durante la transición

La decisión 33 prevé asistencia indicada y bandas en común al aceptar amistad. La migración 002 crea perfiles con ambas preferencias desactivadas. A2.1 conserva esas preferencias y no importa favoritos a las tablas sociales. El único dato de perfil visible en la interfaz es el alias. Antes de activar la visibilidad social, distinguir una preferencia elegida de los valores iniciales del piloto, informar al usuario y permitirle revisarlos. Nunca inferir asistencia a partir de favoritos. No devolver la selección privada de la cuenta a otras personas.

La agenda continúa oculta hasta conceder permiso por persona y edición. Compartir en una dirección no habilita la contraria. La eliminación de la amistad retira ambos permisos. En A2.2 y A2.3 comprobar con A y B como amigos y C sin permiso, dos ediciones del mismo festival, revocación durante la sesión y reconexión antes de mostrar copias antiguas. No habilitar almacenamiento social sin conexión en A2.1.

## 20. Privacidad y agendas por edición

La migración 004 registra las claves de 16 ediciones del catálogo y conserva los registros previos. Actualizar esas referencias al ampliar el catálogo. Las cuentas del piloto conservan sus preferencias iniciales desactivadas. El panel permite mostrar asistencia y bandas en común por separado. La asistencia se indica en cada edición y nunca se deduce de los favoritos. Las bandas comunes requieren que ambos lo permitan y que exista identificador de artista en las dos selecciones. Las referencias sin identidad acreditada se omiten.

El titular confirma persona y edición antes de compartir. Se incluyen sus selecciones sincronizadas actuales y futuras de esa edición. El servidor comprueba la amistad, bloqueo y permiso en cada lectura. Solo proyecta los identificadores de los pases y los campos necesarios de los anuncios. La comparación usa identificador del pase o referencia del anuncio con fuente y edición. Los pases sin resolver se cuentan aparte. Las coincidencias se muestran primero. Desactivar el filtro no cambia permisos.

El cliente consulta al abrir, al recuperar foco y conexión, y cada 15 segundos con la vista activa. Se vacía la vista al perder la conexión, ocultarla o fallar una consulta. Puede haber un intervalo de actualización en otra pantalla ya abierta. Sin persistencia local de planes de terceros. La denuncia con motivo estructurado se guarda para revisión en af.denuncia. No hay envío de correo ni consola de moderación. Bloquear retira la amistad y los permisos mutuos. Desbloquear no los restaura.

Validar antes de ampliar el piloto con dos cuentas, retirada durante la consulta, dos ediciones del mismo festival, dos pases y una pérdida de cobertura. Esta entrega se concentra en Mis amigos. Los indicadores en el resto de las vistas musicales, las quedadas y el modo sin conexión de planes compartidos pertenecen a los siguientes bloques.
