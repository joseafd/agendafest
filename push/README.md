# Avisos Web Push de AgendaFest

Prototipo desactivado. La publicación normal de GitHub Pages conserva Calendario y los avisos en primer plano. No se han dado de alta servidores ni generado credenciales. La solución sigue el [modelo Web Push de Apple](https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers) y utiliza [web-push](https://github.com/web-push-libs/web-push) en el servidor.

## Qué se ha probado

Desde la raíz, con Node 22.13 o posterior y las dependencias de desarrollo del proyecto instaladas, ejecutar `node --test push/queue.test.mjs tests/pwa.test.mjs`, `node push/load-test.mjs` y `npm run test:ui`. Las pruebas no envían notificaciones reales. El ensayo local distribuye 5.000 selecciones sobre 300 actuaciones sintéticas simultáneas. SQLite está en memoria y el transporte es simulado. No mide latencia, cifrado, disco ni capacidad de Apple o Google. La compilación normal no exige instalar las dependencias del servidor.

## Funcionamiento y límites

- La activación es explícita. Para iPhone se necesita la web instalada en la pantalla de inicio. El navegador envía la suscripción, el idioma y los identificadores de los conciertos con hora válida. Estos identificadores pueden revelar nombres de artistas y fechas. No se solicita ubicación, correo ni agenda personal externa.
- Un token aleatorio por instalación permite sustituir y eliminar la selección. Los destinos admitidos se limitan a Apple, FCM y Mozilla. La lista se reemplaza al actualizar la selección con conexión, se reintenta cada 30 segundos si falla y se renueva al usar la app. Las suscripciones caducan tras 90 días sin sincronizar. Las respuestas 404 y 410 eliminan el destino. Las copias de seguridad requieren su propia política de borrado.
- Un único proceso lee un programa oficial local, detecta la sustitución del fichero y calcula vencimientos en UTC. Se consulta cada 10 segundos en lotes de 100 con ocho envíos concurrentes. El aviso vence al comenzar el concierto. El cambio de hora reprograma el envío y retirar la actuación del programa evita nuevos avisos. Un aviso ya entregado no se puede retirar. Una interrupción entre envío y registro puede producir una repetición. No hay garantía de puntualidad ni de entrega sin conexión.
- El programa debe actualizarse desde el catálogo publicado, incluso con la app cerrada. Desde la raíz, `node push/programme.mjs /ruta/privada/programa.json` genera la base de las ediciones con horas. Como segundo argumento admite una copia del catálogo con timetable validado de Karmøygeddon. En operación, conservar siempre esa última versión válida y regenerar al cambiar el programa y al publicar. Falta conectar ese proceso al alojamiento elegido. No ejecutar monitores para preparar la prueba.
- La exportación a Calendario es independiente. Evitar activar dos avisos para un mismo concierto.

## Antes de activar un piloto

1. Acordar alojamiento, tratamiento de datos, plazos y presupuesto. Instalar en el directorio push la dependencia fijada, revisar sus dependencias, crear el archivo de bloqueo y auditarlo. El registro npm no fue accesible en el entorno de preparación. Falta probar el transporte real.
2. Preparar un entorno aislado con claves VAPID propias. Mantener VAPID_PRIVATE fuera del repositorio y del navegador. Definir VAPID_PUBLIC, VAPID_SUBJECT y las rutas absolutas privadas PUSH_DB y PUSH_PROGRAMME. El servidor escucha en 127.0.0.1:8790. Exponer únicamente POST y OPTIONS de /v1/agenda en push.agendafest.app con HTTPS, cuotas por cliente, límite de 128 KiB, protección contra abuso y sin registrar cuerpos ni credenciales. Verificar el origen autorizado en un entorno de prueba antes de usar producción.
3. Probar alta, revocación, pérdida de conexión, rotación de suscripción y cambio de hora. Medir errores y latencia con dispositivos reales, incluido un iPhone bloqueado. Comprobar la actualización del programa sin abrir la aplicación. La prueba de carga debe usar destinos controlados y consentimiento. Para una prueba en un dominio distinto, adaptar los orígenes permitidos en el cliente y el servidor del entorno aislado.
4. Solo tras aprobación, compilar el cliente con VITE_WEB_PUSH_PUBLIC_KEY igual a la clave pública VAPID sin relleno en base64url. No activar el cliente antes de que exista el servicio. Para retirar el piloto, detener los envíos y eliminar suscripciones y datos antes de retirar la opción de la aplicación.

## Presupuesto orientativo a 28 de diciembre de 2026

Supuesto de 300 ediciones al año. Una suscripción activa en dos festivales cuenta dos veces. Las cifras representan avisos programados sin reintentos, cancelaciones ni cambios.

| Dispositivos por edición | Conciertos por dispositivo | Avisos anuales | Media mensual |
|---:|---:|---:|---:|
| 100 | 10 | 300.000 | 25.000 |
| 500 | 15 | 2.250.000 | 187.500 |
| 2.000 | 20 | 12.000.000 | 1.000.000 |

Los picos coinciden con la programación. Cinco festivales con 1.000 usuarios esperando al mismo tiempo requieren unas 84 entregas al proveedor por segundo para vaciar la cola en un minuto. Con ocho envíos concurrentes y 200 ms por envío como hipótesis se alcanzarían como máximo 40 por segundo, unos 125 segundos para 5.000. Medir antes de aumentar concurrencia o dividir la cola. No lanzar varios procesos sobre esta base.

Como referencia, [DigitalOcean Basic](https://www.digitalocean.com/pricing/droplets) ofrece 1 GiB por 6 USD/mes y 2 GiB por 12 USD/mes con una CPU virtual en ambos casos. Con [copia semanal](https://www.digitalocean.com/pricing/backups) al 20 %, el alojamiento de prueba costaría 7,20 o 14,40 USD al mes, 86,40 o 172,80 USD al año. Importes sin impuestos, operación, ampliaciones, excedentes ni redundancia. Es una referencia para un piloto de un servidor, no una garantía de capacidad para los tres escenarios.
