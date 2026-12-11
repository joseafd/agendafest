# AgendaFest: punto de reanudación

## Norte del proyecto

AgendaFest ayuda al asistente a **descubrir un festival, seguirlo y organizar su agenda**. Entrega final: aplicaciones para iOS y Android; la web instalable sigue siendo un canal adicional. La entrada de datos debe partir de fuentes oficiales y automatizarse. El administrador revisa excepciones, no mantiene a mano centenares de fichas.

## Base verificada el 10 de diciembre de 2026

- [AgendaFest](https://agendafest.app/) y GitHub Pages funcionan. La portada tiene búsqueda, filtros, carruseles, «Ver todos», festivales guardados y una ficha por edición. Cuatro próximos festivales en el catálogo en ese momento; límite de seis tarjetas por carrusel. Los carteles se recortan desde arriba en las tarjetas y se ven completos en la ficha.
- Hellfest y Graspop vigilan incorporaciones y parte de los datos de artistas; Roadburn vigila anuncios e incorporaciones. El Resu vigila el **cartel gráfico** y parte de una lista de 72 artistas del primer anuncio. Cambiar de imagen no actualiza la lista de artistas ni confirma horarios.
- Studio es local. Cada banda tiene identidad propia; conserva sus campos verificados y bloqueados. Foto oficial → logo de la banda → rayo de AgendaFest. Excel sigue siendo la entrada de las agendas con horarios; ni los datos históricos ni el seguimiento de fuentes se deben mezclar entre ediciones.
- Hay configuración de Capacitor, no proyectos nativos ni una beta en tiendas. Hay caché en la web, pero falta validar en dispositivos reales el uso sin conexión, los avisos y la recuperación tras actualizar.

## Prioridad activa: piloto de seguimiento de festivales

**Avance del 10 de diciembre:** el seguimiento del catálogo incluye los anuncios escritos del Resu 2027. La web y la búsqueda consumen el mismo registro; no se cambia Excel ni se toca el directorio de artistas. Una baja requiere un anuncio explícito. Ante una fuente inaccesible, una consulta incompleta o una copia de catálogo atrasada se conserva el último cartel válido.

**Comprobado:** el lector recuperó los 72 nombres del anuncio oficial, sin detectar una novedad que publicar. La prueba con una incorporación simulada cubre lectura, persistencia, ficha, búsqueda y corte de red; también comprueba que una baja explícita se almacena una sola vez. No se publica una banda de prueba como si fuese real.

**Producción:** el Resu está publicado y el catálogo público devolvió un registro válido sin novedades en la [ejecución del 10 de diciembre](https://github.com/joseafd/agendafest/actions/runs/48438704186). Cuando el organizador publique la próxima incorporación real, contrastar fuente, aparición y demora sin lanzar otro despliegue. Los anuncios que solo sean imágenes, se publiquen en redes o no identifiquen con claridad la edición y la banda quedan fuera de la publicación automática.

**Copenhell 2027, prueba local de ampliación:** `node importador/copenhell-pilot.js` reprodujo el anuncio base (40 bandas) y el posterior (21 altas) con las fuentes oficiales. Total: 61, todas con ficha en el programa oficial, sin duplicados al repetir y sin incorporar el evento paralelo de invierno. Reutiliza la comparación de carteles de Hellfest y Graspop. La prueba no escribe en el catálogo, no publica y no activa ninguna tarea programada.

**Integración:** el catálogo reconoce Copenhell 2027 (23–26 de junio, Refshaleøen, Copenhague). En una consulta local con la fuente real se cargaron 61 fichas sin avisos históricos y la repetición no alteró el resultado. Una incorporación posterior simulada quedó registrada una sola vez. No se importan horarios, no se editan fichas verificadas y el flujo no cambia automáticamente a la edición siguiente.

**Copenhell en producción:** el [alta de GitHub](https://github.com/joseafd/agendafest/actions/runs/48632889010) publicó las 61 fichas sin avisos históricos. En AgendaFest se comprobaron la lista de cinco festivales, la ficha de Copenhell, el recuento y la apertura de Parkway Drive con su enlace oficial. Queda por contrastar la primera alta real tras esta publicación.

**Wacken Open Air 2027, prueba local de la sexta fuente:** `node importador/wacken-pilot.js` cruzó el listado oficial de conciertos (90 fichas) con 47 nombres del anuncio base, las 20 altas de noviembre y los 20 nombres de Wackinger Village. La repetición no duplicó artistas. Tres fichas del listado no están en esos bloques concretos: se dejan sin clasificar en esta prueba, no se consideran bajas. El portal enlaza un año anterior en los datos internos y usa un enlace distinto en la ficha que abre en el navegador; se verificó el caso de Limp Bizkit. No se publica Wacken ni se activa seguimiento con esta prueba.

**Integración de Wacken:** el catálogo corrobora la edición del 28 al 31 de julio de 2027 con la página oficial de entradas, los anuncios y el listado de conciertos. La primera lectura real en local validó 90 artistas (20 en Wackinger Village) y cero avisos históricos; repetirla conservó el resultado. Los tres nombres que no estaban en los bloques iniciales se corroboraron en la página de entradas. El monitor solo conserva nombres, enlaces y la zona confirmada; no copia horarios ni fichas de 2026. Si cambia la edición de la fuente o el contenido no encaja, se conserva la última copia. El bloque opcional de Wacken no invalida el catálogo para las versiones anteriores de AgendaFest.

**Wacken en producción:** el [alta de GitHub](https://github.com/joseafd/agendafest/actions/runs/48644693638) dejó seis festivales en el catálogo, con 90 artistas de Wacken (20 en Wackinger Village) y sin avisos históricos.

**Corrección de portada y fichas (validación local):** el explorador usa las mismas columnas aunque falte una imagen, y la portada y las fichas muestran el cartel oficial de Wacken y la ilustración oficial de Copenhell 2027. En dos lecturas de las fuentes reales se detectaron 60 fotos para las 61 bandas de Copenhell y 90 fotos para las 90 de Wacken; el segundo pase no cambió el registro. Wacken aporta también origen y, cuando existen, redes, Spotify y vídeo; las biografías que faltan siguen enlazadas en la fuente oficial. No se confirman horarios, no se reescriben campos bloqueados, y los cambios de ficha no se tratan como altas de cartel.

**Verificación en producción:** en la publicación [48648065382](https://github.com/joseafd/agendafest/actions/runs/48648065382) se comprobaron la alineación de las seis filas, las dos imágenes y la apertura de Parkway Drive (Copenhell) y Finntroll (Wacken) con foto.

**Mosaico y fotos de Hellfest (validación local):** los carteles anunciados comparten dos columnas por debajo de 680 px y cuatro a partir de 680 px. Dos lecturas del cartel oficial de Hellfest 2027 asociaron foto a 306 de 307 entradas sin duplicados. «Very Special Guest» no identifica una banda y no tiene foto. El monitor toma las referencias de la página del cartel, por nombre y ficha exactos, sin cambiar horarios, sobrescribir campos de Studio ni generar novedades por completar fotos.

**Mosaico en producción:** en la [publicación de la cuadrícula](https://github.com/joseafd/agendafest/actions/runs/48652061314) se comprobaron las dos columnas en móvil, las cuatro en escritorio y la apertura de la ficha de banda de Hellfest con foto.

**Cabecera de edición piloto (solo Resu 2027):** logotipo completo, sede y país, cuenta atrás al primer día (no a la apertura de puertas), corazón compartido con Inicio y enlace oficial de entradas. El vídeo, de 10 segundos y 666 KB, se carga solo en la ficha cuando puede reproducirse; la imagen fija garantiza una cabecera utilizable sin el clip. El cartel abre dentro de AgendaFest. Bandas, Agenda, Novedades, Recinto e Histórico no alteran el seguimiento ni asignan horarios. El Histórico enlaza a las ediciones existentes sin migrar datos.

**Cabecera del Resu en producción:** en la [publicación de Pages](https://github.com/joseafd/agendafest/actions/runs/48666856544) se comprobó el vídeo de 10 segundos en reproducción, el visor interno, la agenda sin horarios confirmados, el ajuste a 390 px de ancho simulado y el fondo fijo. Sigue pendiente probar en un iPhone y un Android reales antes de extenderla a otros festivales.

## Avance del 11 de diciembre: Mis bandas

**Validación local:** seguir una banda no añade ninguna actuación a Mi agenda. Una identidad vinculada en Studio aparece una sola vez con sus distintos festivales; las referencias aún no vinculadas se conservan separadas, incluso si el nombre coincide. Inicio muestra hasta seis bandas, con prioridad para altas recientes cuando el catálogo aporta fecha de detección. La vista completa se ordena de la A a la Z y filtra por nombre, próximos festivales, festival, país de origen y género, incluyendo datos sin clasificar. Las ediciones finalizadas salen de Inicio pero siguen accesibles desde Explorar y desde el Histórico del Resu.

**Comprobado en producción:** en la [publicación de Pages](https://github.com/joseafd/agendafest/actions/runs/48672831577) se siguió a Calva Louise desde el Resu sin horarios, se abrió su tarjeta desde Inicio y se comprobó que la ficha lista Resu y Graspop. La búsqueda encontró la banda aun escribiendo «Calvá» y funcionó el filtro «Con próximos festivales». Se retiró el seguimiento de prueba. Leyendas del Rock 2026 sigue disponible con «Incluir finalizados» en Explorar.

**Punto de reanudación:** diseñar avisos push de nuevas confirmaciones, incluso en festivales no seguidos. Criterio del primer piloto: una alta oficial e inequívoca de una banda seguida produce un único aviso que abre la edición correcta; una consulta repetida, una corrección de ficha o un homónimo sin vincular no generan avisos. Esta entrega no activa notificaciones ni sincroniza favoritos entre dispositivos. Antes de extender la cabecera a otros festivales, probarla en móviles reales. Sigue pendiente medir cobertura, demora y minutos de revisión de las seis fuentes y contrastar la primera alta oficial sin otro despliegue. Agenda sin cobertura, beta nativa, favicon, promoción, Studio público, comunidad y organización del histórico se aplazan.

## Revisión de Mis bandas y la portada

**En local:** A.A. Williams y DOGMA enlazan solo las apariciones contrastadas. Las actuaciones del Resu 2026 conservan su identificador, y los seguimientos guardados con los identificadores antiguos se resuelven a la ficha corregida. Los vídeos coinciden con los que enlazan [Hellfest para A.A. Williams](https://hellfest.fr/artiste/a-a-williams) y [Hellfest para DOGMA](https://hellfest.fr/artiste/dogma); se retiraron las biografías y los enlaces heredados que no correspondían. El informe de coincidencias del directorio solo propone casos para revisar; el nombre no genera fusiones.

**Interfaz en local:** corazón directo en Mis bandas, Explorar bandas y los carteles, con o sin horarios. En el cartel con horarios el corazón y «Guardar actuación en Mi agenda» funcionan por separado. Los filtros de bandas permiten elegir varias opciones: cualquiera dentro del mismo filtro, todas entre filtros. Añadidos el índice A–Z/#, los orígenes en minúsculas y un vocabulario básico de géneros para variantes equivalentes. En Inicio se unificaron los títulos y los accesos «Ver todos» y se retiraron los botones duplicados del festival preferido. El vídeo de la banda muestra una miniatura; solo al pulsarla se carga el reproductor.

**Comprobado en producción:** en la [publicación de Pages](https://github.com/joseafd/agendafest/actions/runs/48827943293), buscar «AA WILLIAMS» devolvió una sola ficha como A.A. Williams y «DOGMA» devolvió una sola con Hellfest 2027 y Resu 2026. Se probaron la selección de dos festivales, la inicial y el corazón directo del cartel del Resu, sin abrir ficha; se retiró el seguimiento de prueba. La miniatura se mostró sin iniciar el reproductor. «Mis festivales» y «Mis bandas» comparten tamaño y peso tipográfico y no quedan los dos botones redundantes del festival preferido.

**Punto de reanudación:** el informe señala 79 grupos de nombres para revisar, no 79 duplicados confirmados. Priorizar las bandas activas o un aviso piloto al contrastar fuentes. Se aplazan el contador y el orden por seguidores hasta elegir una métrica medible. El piloto de avisos push queda detrás de esta comprobación de identidades; se mantienen sus criterios anteriores.
