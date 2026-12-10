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

**Punto de reanudación:** comprobar la ejecución del seguimiento y la versión de Pages para esta entrega. Cuando el organizador publique la próxima incorporación real, contrastar fuente, aparición y demora sin lanzar otro despliegue. Los anuncios que solo sean imágenes, se publiquen en redes o no identifiquen con claridad la edición y la banda quedan fuera de la publicación automática.

**Después, en orden:** ampliar el piloto a seis fuentes distintas y medir novedades captadas, demora y minutos de revisión; validar el recorrido del asistente con una agenda real y sin cobertura; preparar beta nativa. El rediseño de favicon, la promoción, Studio público y el histórico quedan fuera de esta prioridad.
