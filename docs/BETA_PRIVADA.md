# AgendaFest · ensayo de distribución privada

Alcance del 2 de enero de 2027. El [flujo de ensayo](../.github/workflows/private-beta.yml) compila en develop y no solicita secretos del titular, no almacena archivos de distribución en GitHub ni contacta con App Store Connect. Usa ejecutores estándar mientras el repositorio sea público. Las compilaciones 9 de Android y 7 de iOS son de ensayo. Antes de una entrega real, escoger el siguiente número libre y confirmar el identificador de cada plataforma. Las dos usan provisionalmente `com.agendafest.app.piloto`. No se ha registrado un identificador de producción.

Android se genera con versión 0.2.4 y compilación 8. iOS permanece en 0.2.3 y compilación 6. La baja de cuenta requiere la migración 006, que sigue sin aplicar en el piloto. No usar cuentas personales para probarla. La generación comprueba la presencia de la operación de baja y rechaza el antiguo contador externo.

## Android

En una copia limpia del commit verificado, con Node 22, JDK 21, ANDROID_HOME y Build Tools 36.0.0, ejecutar `npm ci`, `npm audit --omit=dev --audit-level=high` y `node scripts/private-beta.mjs android 9`. El generador crea un proyecto aislado, compila Release y comprueba la alineación mediante zipalign, paquete, código y ausencia de depuración. El resultado sin firmar no es instalable. La CI ensaya la firma con una clave aleatoria de un día que se descarta con el ejecutor.

### Activación posterior por el titular

- Determinar quién custodia la clave. Comprobar si existe ya un certificado que deba mantenerse. No crear una clave nueva al actualizar una beta firmada. Si se prevé pasar a Google Play, acordar primero la relación entre la clave de firma de la aplicación y la de subida.
- Una vez aprobada la custodia, crear en un equipo de confianza, fuera del repositorio y de cualquier carpeta pública, un almacén PKCS12 con una sola clave y alias `agendafest`. Ejemplo para un alta inicial en una carpeta segura, con contraseña solicitada de forma interactiva.

```sh
keytool -genkeypair -keystore agendafest.p12 -storetype PKCS12 -alias agendafest -keyalg RSA -keysize 3072 -validity 10000
keytool -list -v -keystore agendafest.p12 -alias agendafest
```

- Guardar una copia cifrada separada, comprobar su recuperación y custodiar la contraseña en el gestor de contraseñas. Conservar la huella SHA-256 del certificado en un registro independiente. No enviar claves ni contraseñas por chat, GitHub o correo.
- Volver al proyecto y ejecutar `node scripts/private-beta.mjs android 9 --sign RUTA_ABSOLUTA_P12 HUELLA_SHA256`, con 64 caracteres hexadecimales sin separadores. Sustituir el número de ensayo. El firmante pide la contraseña en el terminal. Solo aceptar salida correcta con un único certificado coincidente y firma v2 válida. Si hay error, descartar el candidato, incluso si se creó el archivo.
- La huella del certificado identifica al firmante. El archivo `candidate.apk.sha256` comprueba los bytes de esa APK concreta. Conservar el binario autorizado y su suma en un espacio privado con acceso restringido. No usar los artefactos públicos de depuración para distribuir la beta privada.
- La firma temporal de las APK de depuración no coincide con la definitiva. En caso de conflicto, comprobar primero la sincronización y los datos exclusivamente locales. Una desinstalación los borra. Antes de invitar, instalar dos compilaciones Release consecutivas con la misma firma y número creciente. Comprobar que se conserva el plan. Para volver a una versión del código anterior, compilarla con un número superior y la misma firma.

## iPhone

En macOS con Xcode y los requisitos de [iPhone y TestFlight](IOS_TESTFLIGHT.md), ejecutar `node scripts/private-beta.mjs ios 7` después de la instalación y auditoría de dependencias. Se archiva Release para iPhoneOS con la firma desactivada. Se contrastan destino, identificador y número de compilación. Se rechaza la sonda de simulador. Este archivo sirve para comprobar que compila para dispositivo. No es una IPA instalable.

Para distribuir en el futuro se necesita inscripción, titular y equipo Apple confirmados, identificador disponible y registro de la app. Abrir el proyecto generado, elegir el equipo y firma de distribución, archivar de nuevo para dispositivo y validar en Organizer. El flujo actual no sube nada. Una Mac alojada puede hacer ese trabajo con un entorno de firma protegido que todavía no está configurado. No exponer certificados, perfiles ni claves de App Store Connect en la CI pública.

Tras autorización, empezar por el grupo interno de App Store Connect. Para amigos usar un grupo externo privado con invitaciones individuales por correo y enlace público desactivado. Preparar contacto, notas de prueba, acceso de revisión y revisión beta. Retirar acceso o caducar la compilación si hay fallos de privacidad. Cada compilación tiene hasta 90 días.

## Guion de aceptación para ambos sistemas

1. Registrar versión, dispositivo, idioma, permisos y si se instala desde cero o como actualización. Abrir sin cuenta, recorrer los cuatro pilares y guardar Sylosis y Fury en Karmøygeddon.
2. Cerrar el proceso, abrir sin cobertura, comparar horarios y favoritos y volver a conectar. Confirmar un cambio en el calendario y la recepción del aviso.
3. Con dos cuentas de ensayo, comprobar invitación, coincidencias, permiso ampliado, retirada, cierre y cambio de cuenta. Verificar que no queda información visible del usuario anterior. No adjuntar códigos, datos personales ni enlaces de invitación a las incidencias.
4. Si hay pérdida de datos, exposición de agenda o bloqueo de arranque, detener la distribución y documentar reproducción y versión afectada.

[Guía de firma Android](https://developer.android.com/studio/publish/app-signing) · [apksigner](https://developer.android.com/tools/apksigner) · [Distribución con Xcode](https://developer.apple.com/documentation/xcode/distributing-your-app-for-beta-testing-and-releases) · [Invitaciones de TestFlight](https://developer.apple.com/help/app-store-connect/test-a-beta-version/invite-external-testers/)
