# Cómo retomar AgendaFest

Al empezar o retomar cualquier sesión de trabajo, lee [ESTADO.md](docs/ESTADO.md) antes de proponer o editar. Contrasta ese registro con la rama, el árbol de trabajo y, si afecta a la tarea, la web y el estado de GitHub Actions. No des por bueno lo que figura como pendiente o no verificado. Si una nueva petición cambia la prioridad, deja explícito qué se aplaza.

- Objetivo: una app para **quien asiste al festival**, disponible en iOS y Android, con la PWA web como canal adicional. Principio: **máximo rendimiento, mínimo esfuerzo**. Automatiza la alimentación; reserva al administrador las excepciones reales.
- Lee [README.md](README.md) para arquitectura y comandos. Usa `npm run dev`, `npm run build` y `npm run verify`; añade pruebas dirigidas a lo que cambie. No edites a mano los archivos generados desde Excel ni el catálogo inicial generado.
- Conserva diseño, favoritos y funciones existentes. Separa festival, edición, actuación e identidad de banda. No inventes horarios ni fusiones por el nombre; la automatización no debe sobrescribir los campos bloqueados en Studio.
- Comprueba `git status -sb` y el remoto antes de publicar; no sobrescribas, reviertas ni incluyas cambios ajenos de Antigravity. No hagas commit, push ni despliegues sin autorización expresa, incluida la instrucción vigente del usuario cuando corresponda al alcance actual.
- Al terminar un avance que cambie el estado del proyecto, actualiza **ESTADO.md** dentro del mismo cambio: resultado verificado, límites, pendiente exacto y criterio de cierre. Distingue probado en local, publicado y comprobado en producción. No hagas cambios solo para actualizar una fecha ni abras fases nuevas por iniciativa propia.
