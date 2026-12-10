# AgendaFest: punto de reanudación

## Norte del proyecto

AgendaFest ayuda al asistente a **descubrir un festival, seguirlo y organizar su agenda**. Entrega final: aplicaciones para iOS y Android; la web instalable sigue siendo un canal adicional. La entrada de datos debe partir de fuentes oficiales y automatizarse. El administrador revisa excepciones, no mantiene a mano centenares de fichas.

## Base verificada el 10 de diciembre de 2026

- [AgendaFest](https://agendafest.app/) y GitHub Pages funcionan. La portada tiene búsqueda, filtros, carruseles, «Ver todos», festivales guardados y una ficha por edición. Cuatro próximos festivales en el catálogo en ese momento; límite de seis tarjetas por carrusel. Los carteles se recortan desde arriba en las tarjetas y se ven completos en la ficha.
- Hellfest y Graspop vigilan incorporaciones y parte de los datos de artistas; Roadburn vigila anuncios e incorporaciones. El Resu vigila el **cartel gráfico** y parte de una lista de 72 artistas del primer anuncio. Cambiar de imagen no actualiza la lista de artistas ni confirma horarios.
- Studio es local. Cada banda tiene identidad propia; conserva sus campos verificados y bloqueados. Foto oficial → logo de la banda → rayo de AgendaFest. Excel sigue siendo la entrada de las agendas con horarios; ni los datos históricos ni el seguimiento de fuentes se deben mezclar entre ediciones.
- Hay configuración de Capacitor, no proyectos nativos ni una beta en tiendas. Hay caché en la web, pero falta validar en dispositivos reales el uso sin conexión, los avisos y la recuperación tras actualizar.

## Prioridad activa: opción 1 — seguimiento del Resu

**Avance del 10 de diciembre:** el seguimiento del catálogo incluye los anuncios escritos del Resu 2027. La web y la búsqueda consumen el mismo registro; no se cambia Excel ni se toca el directorio de artistas. Una baja requiere un anuncio explícito. Ante una fuente inaccesible, una consulta incompleta o una copia de catálogo atrasada se conserva el último cartel válido.

**Comprobado:** el lector recuperó los 72 nombres del anuncio oficial, sin detectar una novedad que publicar. La prueba con una incorporación simulada cubre lectura, persistencia, ficha, búsqueda y corte de red; también comprueba que una baja explícita se almacena una sola vez. No se publica una banda de prueba como si fuese real.

**Producción:** el Resu está publicado y el catálogo público devolvió un registro válido sin novedades en la [ejecución del 10 de diciembre](https://github.com/joseafd/agendafest/actions/runs/48438704186). Cuando el organizador publique la próxima incorporación real, contrastar fuente, aparición y demora sin lanzar otro despliegue. Los anuncios que solo sean imágenes, se publiquen en redes o no identifiquen con claridad la edición y la banda quedan fuera de la publicación automática.

**Copenhell 2027, prueba local de ampliación:** `node importador/copenhell-pilot.js` reprodujo el anuncio base (40 bandas) y el posterior (21 altas) con las fuentes oficiales. Total: 61, todas con ficha en el programa oficial, sin duplicados al repetir y sin incorporar el evento paralelo de invierno. Reutiliza la comparación de carteles de Hellfest y Graspop. La prueba no escribe en el catálogo, no publica y no activa ninguna tarea programada.

**Integración:** el catálogo reconoce Copenhell 2027 (23–26 de junio, Refshaleøen, Copenhague). En una consulta local con la fuente real se cargaron 61 fichas sin avisos históricos y la repetición no alteró el resultado. Una incorporación posterior simulada quedó registrada una sola vez. No se importan horarios, no se editan fichas verificadas y el flujo no cambia automáticamente a la edición siguiente.

**Punto de reanudación:** contrastar el alta de Copenhell en el catálogo público y en su ficha de AgendaFest. Si la primera carga es correcta, seguir como hasta ahora y comprobar la primera incorporación real sin otro despliegue. Luego validar una sexta fuente (candidato: Wacken), medir novedades captadas, demora y minutos de revisión, y probar la agenda sin cobertura antes de la beta nativa. El rediseño de favicon, la promoción, Studio público y el histórico quedan fuera de esta prioridad.
