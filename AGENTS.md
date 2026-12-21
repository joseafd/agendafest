# AgendaFest — instrucciones de trabajo

## 1. Objetivo y límites

- Una app para **quien asiste al festival**, antes, durante y después, con cuatro pilares de igual rango: **Mis festivales, Mis bandas, Mi agenda y Mis amigos**. Mi agenda es la planificación personal y el punto de encuentro de los otros tres; no se reduce al horario oficial de una edición. iOS y Android son la entrega final; la PWA es un canal adicional. Máximo rendimiento, mínimo esfuerzo: automatizar la alimentación y reservar la revisión humana para excepciones reales. Seguir la [hoja de ruta vigente](docs/HOJA_DE_RUTA.md), que prioriza el valor para el asistente frente al enriquecimiento exhaustivo.
- Conservar diseño, favoritos y funciones existentes. Separar festival, edición, actuación e identidad de banda; no inventar horarios, fusionar por nombre ni sobrescribir campos bloqueados en Studio. No editar a mano los archivos generados desde Excel ni el catálogo inicial generado.
- Las fichas comparten una plantilla para todas las ediciones presentes, históricas y futuras. Conservar las vistas específicas de programas con horarios reales. Cuando cambie la plantilla, comprobar ediciones actuales, históricas y una nueva de prueba.
- No ampliar alcance, cambiar prioridades o iniciar nuevos bloques de implementación sin autorización del usuario. La hoja de ruta permite preparar una ampliación selectiva del catálogo de 2027: los seis festivales originales son referencia de fiabilidad, no límite. No activar servicios externos, monitores o publicar sin la autorización correspondiente.

## 2. Inicio y trabajo por bloques

- Al empezar o retomar, leer [ESTADO.md](docs/ESTADO.md) (primero el resumen vigente), comprobar rama, árbol de trabajo si existe una copia local y referencia remota. GitHub es la referencia común; la documentación vigente prevalece sobre el historial de chats. Consultar [README.md](README.md) y [DECISIONES.md](docs/DECISIONES.md) en las secciones pertinentes; releer si cambian o hay dudas, no repetir lecturas y comprobaciones sin necesidad.
- Trabajar en `develop`. `main` es producción; las ramas de estado automático son independientes. Trabajar con un solo asistente cada vez. Nunca sobrescribir ni incluir cambios ajenos; si hay divergencias o cambios no identificados, preservarlos y resolver el bloqueo con el usuario.
- Agrupar cambios relacionados en bloques funcionales con un resultado verificable. La aprobación de un bloque autoriza sus pasos técnicos ordinarios y la sincronización de sus propios cambios acordados y comprobados en `develop`; no pedir permiso para cada paso. Consultar al usuario si hay una decisión funcional nueva, cambio de alcance, riesgo relevante, bloqueo o publicación.
- Durante el bloque, ejecutar pruebas dirigidas y usar `npm run dev` o `npm run build` según corresponda. Al cerrar un bloque funcional, asegurar una verificación integral satisfactoria (`npm run verify` local o CI de `develop`, sin duplicarla localmente cuando CI proporciona la misma evidencia). Para cambios exclusivamente documentales, revisar coherencia y diff; no lanzar pruebas funcionales manualmente. No repetir pruebas exitosas sin cambios relevantes. Nunca omitir controles automáticos obligatorios de PR o despliegue; si falla una prueba, diagnosticarla y no declarar el bloque verificado.
- Actualizar el resumen de **ESTADO.md** al cerrar un hito material o traspasar avances que aún no estén documentados; anotar resultado, límites, pendiente y siguiente paso. Conservar la evidencia histórica sin duplicarla. Registrar en **DECISIONES.md** solo decisiones nuevas aprobadas. Emitir un resumen breve de los cambios y pruebas; detallar incidencias o riesgos cuando proceda. No hacer commits vacíos ni actualizar fechas por rutina.

## 3. Publicación y seguridad (sin cambios)

- Comprobar el remoto y, si hay copia local, `git status -sb` antes de sincronizar o publicar. Agrupar promociones por bloques coherentes: no publicar cada corrección menor por separado.
- No publicar en `main` sin autorización expresa: preparar PR de `develop` a `main`, esperar `Verificar AgendaFest` y solicitar autorización antes de fusionarla. No sustituir por push directo. Verificar el despliegue y el comportamiento afectado; distinguir probado, publicado y comprobado en producción.
- No usar force push, reset destructivo ni eliminar ramas sin autorización; no incluir credenciales, `.env`, copias de seguridad ni configuraciones privadas. No ejecutar monitores de producción desde `develop` ni otras ramas. No lanzar monitores manualmente salvo autorización expresa para ello. La verificación de desarrollo no publica ni escribe en ramas de estado.
- No cambiar los controles automáticos de CI, protección de rama ni publicación como consecuencia de esta simplificación.

## 4. Traspaso con una frase

**«Me paso a ChatGPT»** o **«Me paso a Antigravity»** basta.

- El asistente saliente comprueba el remoto y los cambios propios; conserva todo lo que no pueda sincronizar con seguridad. Verifica solo lo pendiente, actualiza el estado si hay un avance material no registrado y sincroniza los cambios acordados y comprobados en `develop`. La frase autoriza únicamente esta sincronización, nunca publicar o ejecutar monitores. Si no hay novedades, no repite pruebas ni crea commits.
- Confirma **«Traspaso listo»** solo si el trabajo está sincronizado con `origin/develop` y no quedan cambios locales sin recoger. Si falta información, existen cambios ajenos, pruebas fallidas o divergencias, preserva todo e informa del bloqueo.
- El asistente receptor lee el resumen vigente de ESTADO.md y comprueba el último `develop` remoto. Si dispone de copia local, solo la actualiza por avance rápido si está limpia. La frase dirigida al asistente receptor significa reanudar; no presupone que los cambios no sincronizados existan en GitHub. El usuario no debe copiar resultados ni reconstruir contexto.
