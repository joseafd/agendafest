# Cómo retomar AgendaFest

Al empezar o retomar cualquier sesión de trabajo, lee [ESTADO.md](docs/ESTADO.md) antes de proponer o editar. Contrasta ese registro con la rama, el árbol de trabajo y, si afecta a la tarea, la web y el estado de GitHub Actions. No des por bueno lo que figura como pendiente o no verificado. Si una nueva petición cambia la prioridad, deja explícito qué se aplaza.

- Objetivo: una app para **quien asiste al festival**, disponible en iOS y Android, con la PWA web como canal adicional. Principio: **máximo rendimiento, mínimo esfuerzo**. Automatiza la alimentación; reserva al administrador las excepciones reales.
- Lee [README.md](README.md) para arquitectura y comandos. Usa `npm run dev`, `npm run build` y `npm run verify`; añade pruebas dirigidas a lo que cambie. No edites a mano los archivos generados desde Excel ni el catálogo inicial generado.
- Conserva diseño, favoritos y funciones existentes. Separa festival, edición, actuación e identidad de banda. No inventes horarios ni fusiones por el nombre; la automatización no debe sobrescribir los campos bloqueados en Studio.
- Toda modificación de diseño de una ficha se implementa en la plantilla o componente compartido para todas las ediciones presentes, históricas y futuras. Los festivales aportan datos y recursos propios; no dupliques la interfaz por festival. Conserva las vistas específicas de programas con horarios reales y comprueba la plantilla con ediciones actuales, históricas y una edición nueva de prueba.
- Comprueba `git status -sb` y el remoto antes de publicar; no sobrescribas, reviertas ni incluyas cambios ajenos de Antigravity. No hagas commit, push ni despliegues sin autorización expresa, incluida la instrucción vigente del usuario cuando corresponda al alcance actual.
- Al terminar un avance que cambie el estado del proyecto, actualiza **ESTADO.md** dentro del mismo cambio: resultado verificado, límites, pendiente exacto y criterio de cierre. Distingue probado en local, publicado y comprobado en producción. No hagas cambios solo para actualizar una fecha ni abras fases nuevas por iniciativa propia.

## Protocolo de colaboración entre asistentes de IA

### 1. Independencia del asistente
AgendaFest es un proyecto único que puede desarrollarse indistintamente mediante ChatGPT, Antigravity u otros asistentes autorizados.

### 2. Fuente de referencia
GitHub es la referencia común del código sincronizado. La documentación vigente del repositorio prevalece sobre el contexto histórico de cualquier conversación.

- `main`: versión estable de producción.
- `develop`: rama compartida de desarrollo.
- Las ramas de estado automático conservan su independencia.

### 3. Inicio de cada sesión
- Comprobar la rama y el estado del repositorio.
- Consultar el remoto y detectar divergencias.
- Leer `AGENTS.md`, `README.md`, `docs/ESTADO.md` y `docs/DECISIONES.md`.
- Identificar las tareas pendientes y las decisiones aprobadas.
- No sobrescribir modificaciones locales ni ajenas.

### 4. Durante el desarrollo
- Trabajar sobre `develop`.
- Respetar las funcionalidades y decisiones aprobadas.
- No ampliar el alcance sin autorización.
- No trabajar simultáneamente sobre los mismos archivos desde diferentes asistentes.
- Usar ramas independientes si se requiere trabajo paralelo.

### 5. Finalización de cada sesión
- Ejecutar las pruebas correspondientes al cambio.
- Actualizar `docs/ESTADO.md` con los avances y pendientes.
- Registrar en `docs/DECISIONES.md` las decisiones relevantes.
- Mostrar los archivos modificados y los resultados de pruebas.
- Hacer commit y push a `develop` cuando estén autorizados.
- Dejar identificado el siguiente paso de trabajo.

### 6. Seguridad y publicación
- No publicar en `main` sin autorización expresa. Preparar una pull request desde `develop`, esperar la verificación `Verificar AgendaFest` y solicitar autorización antes de fusionarla; no sustituirla por un push directo.
- No utilizar force push, reset destructivo ni eliminar ramas sin autorización.
- No ejecutar monitores de producción desde `develop` ni otras ramas. La verificación de desarrollo no publica ni escribe en las ramas de estado.
- No incorporar credenciales, archivos `.env`, copias de seguridad ni configuraciones privadas al repositorio.
- Cualquier discrepancia no resoluble con seguridad deberá trasladarse al usuario antes de continuar.

### 7. Cambio de asistente con una sola frase

El usuario trabaja con un único asistente cada vez. Las frases **«Me paso a ChatGPT»** y **«Me paso a Antigravity»** activan el cambio de sesión, sin solicitar instrucciones técnicas adicionales.

- Si la frase anuncia la salida del asistente actual, este cierra el trabajo en curso: comprueba rama y divergencias, preserva íntegramente los cambios, ejecuta las verificaciones pertinentes, actualiza `docs/ESTADO.md` y registra decisiones nuevas. La frase autoriza únicamente el commit y push a `develop` de los cambios propios ya acordados y comprobados necesarios para el traspaso. No autoriza publicar en `main`, fusionar pull requests ni ejecutar monitores.
- Si no hay cambios que transferir, no se crean commits vacíos ni se repiten pruebas sin necesidad; se comprueba la referencia remota y la situación pendiente.
- Se confirma «Traspaso listo» únicamente cuando el trabajo está sincronizado con `origin/develop` y no quedan cambios locales sin recoger. Si existen cambios ajenos, pruebas fallidas, divergencias, información no disponible o imposibilidad de sincronizar, se conserva todo y se informa del bloqueo; no se declara listo ni se sobrescribe nada.
- El asistente que recibe el trabajo consulta el último `develop` remoto y las normas y documentación vigentes. Si dispone de copia local, comprueba el estado antes de actualizarla y solo usa avance rápido si está limpia. Si el usuario indica la frase al asistente de destino, este la interpreta como reanudación, sin asumir que cambios no sincronizados existan en GitHub. No es necesario volver a relatar el contexto ni copiar resultados.
