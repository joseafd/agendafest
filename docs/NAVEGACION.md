# AgendaFest — Navegación y pantallas de los cuatro pilares

**Dirección de navegación validada para preparar maqueta y diseño técnico · 22 de diciembre de 2026.** Desarrolla las decisiones 33–35 y los diseños [MI_AGENDA.md](MI_AGENDA.md) y [MIS_AMIGOS.md](MIS_AMIGOS.md). No es una aprobación de la nueva navegación ni de su implementación. No modifica la estética ya aprobada, el catálogo ni los servicios.

## 1. Punto de partida y objetivo

En el código actual, `App.tsx` inicia normalmente en `GlobalHome`, y abre las fichas de edición como vistas independientes; `GlobalHome.tsx` incluye favoritos, descubrimiento, continuidad de agenda y accesos rápidos. El acceso a Mi agenda usa el mecanismo de selección de edición: abre directamente una agenda si hay una o muestra un selector si hay varias. El menú existente contiene descubrimiento, favoritos, agenda, noticias, idioma e instalación. No existe aún una vista de agenda personal global ni un módulo funcional de amigos. Conservar los exploradores, las tarjetas, los favoritos, las vistas de edición, los idiomas y enlaces compartidos; sustituir los accesos que no llevan a destinos propios por navegación explícita.

**Objetivo:** que una persona descubra un festival o una banda, guarde actuaciones y coordine planes con amigos sin perder el contexto ni confundirse entre seguir, asistir y seleccionar una actuación.

## 2. Navegación principal propuesta

Cinco destinos visibles en móvil: Inicio como resumen/descubrimiento y los cuatro pilares, de igual jerarquía entre ellos. Inicio no es un quinto pilar. En escritorio se propone una barra horizontal con los mismos destinos, sin navegación inferior duplicada.

```text
┌─────────────────────────────────────┐
│ AgendaFest                    Menú  │
│                                     │
│       CONTENIDO DE LA PANTALLA       │
│                                     │
├─────────────────────────────────────┤
│ Inicio  Festivales  Bandas  Agenda  Amigos │
└─────────────────────────────────────┘
```

- Etiquetas compactas en barra, títulos completos **Mis festivales / Mis bandas / Mi agenda / Mis amigos** en cada pantalla. Iconos candidatos: casa, entrada, música, calendario y dos personas. No usar la estrella de la referencia externa ni asignar dos significados al mismo icono. Iconos sujetos a revisión.
- El color y el texto distinguen el destino activo, no solo el color. En móvil la barra queda visible, respeta áreas seguras del dispositivo y no cubre acciones ni contenido; objetivo táctil de al menos 44 × 44 (con adaptación al ancho y textos en ES/EN/FR). Se prueba en pantallas estrechas y con tamaño de texto aumentado; si cinco destinos no resultan cómodos, reconsiderar la composición.
- Inicio sigue siendo el destino de lanzamiento normal aprobado en la app; un enlace específico puede abrir su contenido exacto. Al volver atrás o cambiar de sección, restaurar filtros, desplazamiento y contexto de la sesión cuando proceda. No cargar nuevamente todo el catálogo por cada cambio de destino.
- Menú secundario para idioma, ajustes (incluida cuenta cuando exista), instalación PWA, compartir aplicación, sugerencias y créditos. Noticias se conservan accesibles en Inicio/festivales y opcionalmente como enlace del menú. No duplicar destinos principales como pantallas distintas.
- Las fichas de edición, fichas de banda y encuentros son destinos de detalle compartidos, no copias por pilar. Permitir volver al punto de origen. Un enlace externo o compartido nunca debe saltarse privacidad. En visores, mapas a pantalla completa y diálogos se admite ocultar la barra mientras dure la interacción enfocada, con retorno claro.

## 3. Mapa funcional

```text
Inicio
  ├─ Próximos festivales → ficha de edición
  ├─ Novedades → edición o banda
  └─ Próximo plan → Mi agenda
Mis festivales
  ├─ Seguidos / Explorar → ficha de edición
  └─ Histórico → edición pasada
Mis bandas
  ├─ Seguidas / Explorar → ficha de banda
  └─ Próximas apariciones → edición / guardar actuación
Mi agenda
  ├─ Próximamente / Por festival / Histórico
  ├─ Mi selección por edición ↔ programa completo
  └─ Encuentro aceptado → detalle del encuentro
Mis amigos (A1–A3)
  ├─ Amigos / solicitudes / invitar
  ├─ En común / próximos planes → edición, banda o encuentro
  └─ Grupos → grupo por edición → encuentro
```

## 4. Pantallas principales: wireframes funcionales

Los esquemas indican jerarquía de contenido, no colores exactos, tamaños definitivos ni datos reales.

### Inicio — descubrir y retomar

```text
AgendaFest                         Menú
[ Buscar festival o banda           ]
Próximo plan                   Ver agenda
[ Actuación o encuentro guardado       ]
Próximos festivales              Ver todos
[ Cartel ] [ Cartel ]
[ Nombre ] [ Nombre ]
Novedades de festivales y bandas seguidos
[ Novedad en contexto ]
[ navegación principal ]
```

Mantener el acceso a festivales/bandas seguidos de la portada actual mientras se migra la navegación, sin crear un segundo gestor de favoritos. Después, reducir la duplicación a accesos rápidos contextuales. Si no existen planes, esconder el bloque de continuación en lugar de rellenarlo; priorizar descubrimiento. Durante una edición activa, priorizar el plan inmediato cuando haya fecha/hora confirmadas. La búsqueda unificada es propuesta de acceso; debe reutilizar las búsquedas existentes, sin nuevo servicio de búsqueda.

### Mis festivales — seguir y descubrir

```text
Mis festivales                     Menú
[ Seguidos ] [ Explorar ]
[ Buscar festival ] [ Filtros ]
[ cartel ] [ cartel ]
[ nombre ] [ nombre ]
[ fecha  ] [ fecha  ]
                  [ Ver histórico ]
[ navegación principal ]
```

Vista inicial: seguidos (cuando vacía, enlace a Explorar). Filtros año/ubicación y restantes filtros existentes, sin nuevas taxonomías obligatorias. Carteles en dos columnas en móvil cuando el ancho lo permita y cuadrícula adaptativa en escritorio; texto fuera del cartel, corazón accesible en el marco conforme al patrón existente. No confundir corazón con `Voy`/`Me interesa`. Conservar cartel oficial completo mediante visor y enlace oficial de entradas. No introducir compra interna ni seguimiento comercial en este bloque.

### Mis bandas — intereses y próximas apariciones

```text
Mis bandas                         Menú
[ Seguidas ] [ Explorar ]
[ Buscar banda ] [ Filtro de género ]
[ foto/logo ] Nombre
              Género · país (si constan)
              Próxima aparición / sin fecha
[ foto/logo ] Nombre
[ navegación principal ]
```

Reutilizar buscador, índice alfabético y filtros actuales. Conservar carruseles de acceso rápido donde aporten valor; lista compacta para explorar muchos nombres, sin remaquetar fichas diferentes. Ficha: foto oficial, logo o rayo; breve bio opcional, género, país y enlaces musicales verificados cuando existan; apariciones de futuras ediciones y acceso a histórico. No mostrar año de formación. **Seguir banda** y **Guardar actuación** son acciones independientes. Mostrar día, escenario y hora solo cuando consten.

### Mi agenda — plan personal

```text
Mi agenda                          Menú
[ Próximamente ] [ Por festival ] [ Histórico ]
[ Próximo concierto con hora confirmada ]
Festival · fecha de edición
  Día confirmado
  [ Banda ] Escenario · Horario pendiente
  Pendientes de fecha
  [ Banda ] Día pendiente
  [ Ver programa completo ]
Sugerencias (no guardadas)        Ver
[ navegación principal ]
```

Agrupar por edición como referencia, ordenar cronológicamente las actuaciones con fecha/hora; no asignar días u horas ficticios. Una actuación guardada sin hora tiene el mismo estado en ficha de banda, cartel y programa. Dentro de la edición, **Mi selección / Programa completo**, filtros de día y escenario, mantener vista de horarios existente cuando haya datos. Cambios, cancelaciones y solapes reales se indican solo donde afecten. Guardar o retirar un concierto no cambia la afiliación a una banda. Después de A3, encuentros aceptados aparecen como elemento distinto. Sin cuenta: núcleo local conservado, sin barrera de registro. Histórico representa plan, no prueba de asistencia. Avisos voluntarios y consulta offline según MA2; exportación externa diferida.

### Mis amigos — comunidad

```text
Mis amigos                         Menú
[ Invitar ] [ Solicitudes ]
[ Amigos ] [ En común ] [ Grupos ]
[ Nombre ] Próxima edición compartida
[ Nombre ] Bandas en común
Próximos encuentros
[ Festival · lugar · respuesta ]
[ Privacidad y ajustes ]
[ navegación principal ]
```

Sin cuenta (cuando A1 esté habilitado), pantalla con acción clara «Activar Mis amigos» y explicación breve; no exigir cuenta para los otros pilares. Durante fases anteriores, no presentar invitaciones o acciones inexistentes como activas. A2: amigos 1 a 1, solicitudes, invitación enlace/QR, coincidencias autorizadas, bloqueo y denuncia. A3: grupos por edición, encuentros, respuestas rápidas y nota fija; agenda detallada opt-in. No hay feed público, chat genérico, mapa de personas ni GPS permanente. Ubicación temporal voluntaria solo en fase futura ya prevista. No mostrar presencia ni fotos/datos privados por defecto.

## 5. Fichas y recorrido transversal

| Destino | Aplicación del diseño |
|---|---|
| Ficha de festival | Mantener cabecera y seis pestañas: Cartel, Bandas, Agenda, Novedades, Recinto, Histórico. Corazón de seguimiento; asistencia separada cuando A2 exista; enlace oficial de entradas. En Agenda, alternar Mi selección y Programa completo, capa Con amigos cuando proceda. |
| Ficha de banda | Mantener identidad independiente, imagen y géneros, próxima aparición y enlaces musicales, actuaciones verificadas. Añadir acción de guardar aparición exacta y coincidencias permitidas por amigos cuando exista A2. |
| Detalle de encuentro | Edición, lugar, día/hora si constan, nota fija y respuestas. Se puede entrar desde Agenda o Amigos sin duplicar registros. En mapa oficial, punto de reunión si disponible; no usar GPS como sustituto. |

Recorridos de prueba:
1. Desde Inicio abrir un festival → seguirlo → guardar una banda concreta del cartel → comprobar selección en Mi agenda → volver a la ficha sin perder scroll.
2. Desde Mis bandas seguir artista → consultar apariciones de varios festivales → elegir explícitamente una → comprobar que no se guardan las demás.
3. Guardar aparición sin día/hora → recibir reparto/hora verificado → conservar selección única o solicitar resolución si varias actuaciones coinciden.
4. Sin cuenta, usar los tres pilares personales; después, A1 inicia cuenta sin perder datos locales. En A2 dos usuarios aceptan amistad y declaran asistencia; en A3 acuerdan encuentro, visible en dos destinos con un único registro, respetando visibilidad y revocación.
5. Durante evento y sin cobertura, recuperar plan previamente descargado; indicar última actualización y fallos de sincronización, no mostrar disponibilidad no comprobada.
6. Cambiar de destino y abrir enlaces compartidos; verificar retorno físico/gestual, teclado, lector de pantalla, indicador activo, ES/EN/FR, móvil real iOS/Android y escritorio, incluida área segura y ampliación de texto.

## 6. Estética y alcance

Paleta verde petróleo/menta y fondos claros ya aprobados, misma tipografía y redondeos. Carteles e imágenes sin textos superpuestos; evitar decoraciones y contadores sin datos. Contraste, estados de foco, carga, error y vacío comunes. Las imágenes se obtienen de las fuentes verificadas existentes; no recrear recursos ni imitar visualmente una aplicación de terceros. Reservar la zona de compra de entradas para enlaces oficiales de la edición; monetización futura mediante acuerdos medibles, sin condicionar el uso básico ni mezclar publicidad con planes personales.

La navegación se debe coordinar con la arquitectura de datos, no exigir cinco descargas independientes. El contenido social se carga solo cuando corresponde; reutilizar datos locales, consultas incrementales y última información válida. No se propone aumentar cadencia de monitores ni contratar nuevos proveedores.

## 7. Decisiones de navegación validadas como dirección de diseño

- **N1.** Inicio como resumen y cinco destinos de navegación visibles (cuatro pilares iguales); barra inferior móvil y navegación horizontal equivalente en escritorio, frente a mantener todos los accesos dentro del menú.
- **N2.** Conservar portada como inicio/descubrimiento y convertir cada pilar en pantalla propia, reutilizando exploradores y fichas; títulos completos y etiquetas compactas en barra.
- **N3.** Mantener seis pestañas de festival y separación entre seguir, guardar actuación y declarar asistencia; cambiar el acceso Mi agenda de selector de edición a vista global.
- **N4.** Mis amigos visible como destino objetivo, sin funciones simuladas; presentar activación de cuenta cuando A1 realmente exista, y habilitar capacidades por fases A2/A3. La forma exacta de transición desde la PWA actual y el estado anterior a A1 requieren validación.
- **N5.** Compartir detalles, conservar contexto y accesibilidad; no rehacer la estética ni crear rutas/pantallas duplicadas.

Diseño técnico propuesto: [ARQUITECTURA_PILARES.md](ARQUITECTURA_PILARES.md). Maqueta autónoma preparada y probada funcionalmente mediante DOM. El usuario autorizó el bloque N: navegación implementada en develop con acceso de lectura a agendas guardadas y estado no disponible en Mis amigos, sin funciones sociales. Validación visual física y CI pendientes al registrar; MA1 y siguientes requieren nueva autorización. No se ha desplegado.
