# AgendaFest para iPhone · primera prueba y TestFlight

## Decisión pendiente de distribución

Recomendación de 1 de enero de 2027. Utilizar primero el simulador de GitHub. Si hay acceso a un Mac, se puede instalar en el iPhone propio con cuenta gratuita. Contratar el programa solo cuando sea necesario distribuir la beta. No se ha registrado ninguna app ni contratado ningún servicio.

| Vía | Coste de inscripción | Qué permite |
| --- | --- | --- |
| Simulador en un Mac compatible | 0 € | Compilar sin firma y probar navegación, tamaños y persistencia |
| Xcode con cuenta personal gratuita | 0 € | Instalar en el dispositivo propio. Los perfiles caducan a los siete días y hay que volver a instalar |
| Apple Developer Program y TestFlight | 98,99 € anuales en la app española al consultar | Distribuir compilaciones durante 90 días cada una. Hasta 100 usuarios internos de App Store Connect y 10.000 probadores externos |

La cuota general de Apple es de 99 USD anuales en moneda local donde corresponda. Confirmar el precio al inscribirse. Para TestFlight sigue siendo necesario preparar firma de distribución, alta en App Store Connect y carga autorizada. Para probar con amigos, elegir un grupo externo privado por invitación y preparar la revisión beta de Apple. Evitar conceder acceso administrativo a quienes solo prueban.

## Compilación en GitHub sin comprar un Mac

El repositorio joseafd/agendafest es público a 1 de enero de 2027. El [flujo de iPhone](../.github/workflows/ios-project.yml) solicita un ejecutor **estándar macos-26**, gratuito para repositorios públicos. Se limita a develop y omite el trabajo de macOS si el repositorio se hace privado. La verificación de estructura se mantiene en Linux. Revisa cambios del generador, el complemento y las pruebas. Para otros cambios se puede ejecutar manualmente desde Actions en develop. No requiere claves de Apple ni sube binarios. Los registros son públicos, por lo que las pruebas usan datos ficticios.

| Escenario | 10 minutos | 10 ejecuciones de 10 minutos |
| --- | ---: | ---: |
| Repositorio público y ejecutor estándar | 0 USD | 0 USD |
| Privado, si todos esos minutos fueran facturables a 0,062 USD/min | 0,62 USD | 6,20 USD |

Son ejemplos de cómputo, sin almacenamiento, impuestos ni conversión de divisas. En privado habría que comprobar el plan, los minutos disponibles, el presupuesto y las tarifas antes de habilitar macOS. Los ejecutores grandes se facturan también en repositorios públicos. [Facturación de Actions](https://docs.github.com/es/billing/concepts/product-billing/github-actions) y [tarifas](https://docs.github.com/es/billing/reference/actions-runner-pricing).

## Proyecto de ensayo 0.2.3 (6)

Se usa el identificador provisional `com.agendafest.app.piloto` sin reservarlo en Apple. El generador comparte con Android la configuración pública del piloto v009 validada por huella. El acceso por código, la selección sincronizada, Mis amigos, privacidad y quedadas se conectan al piloto real al iniciar sesión. Las invitaciones continúan apuntando al piloto web. El complemento AgendaFestVault conserva la sesión en Keychain, accesible con el dispositivo desbloqueado y sin sincronización con iCloud. Ante un fallo no se escriben los tokens en almacenamiento web. La caché de agenda es independiente del almacén de credenciales.

La prueba de CI añade una sonda exclusiva del simulador al proyecto temporal para abrir el formulario y probar lectura, escritura, sustitución y borrado en Keychain. No solicita un código. También comprueba los cuatro pilares, favorito, solape en Karmøygeddon y recuperación de la selección tras terminar y lanzar el proceso. La compilación normal no contiene la sonda. Consultar el [ensayo Release para dispositivo](BETA_PRIVADA.md) antes de preparar la distribución. Nunca instalar la compilación de simulador como beta en un teléfono.

1. Partir de una copia limpia de develop en macOS, con Node 22, Xcode y un simulador iOS instalado. Seleccionar la versión de Xcode adecuada para el SDK que Apple exija al subir la beta. La referencia consultada indica Xcode 26 y SDK iOS 26 o posteriores. No confundir SDK con versión mínima de dispositivo.
2. Ejecutar `npm ci` y `npm audit --omit=dev --audit-level=high`. Con auditoría satisfactoria, usar `npm run ios:simulator`. Genera un proyecto independiente bajo `.af-ios-*/ios/App/App.xcodeproj`, prepara el icono y compila para simulador con firma ad hoc local, sin certificado de distribución. Para generar solo el proyecto en Mac, usar `npm run ios:prepare`.
3. Abrir la ruta impresa en Xcode, seleccionar el esquema App y el simulador del iPhone 17 Pro Max si está disponible. Ejecutar y revisar zonas seguras, teclado, legibilidad de Horarios y navegación en ES, EN y FR. Marcar favorito y añadir una actuación por separado. Verificar el solape Sylosis y Fury en Karmøygeddon y el arranque en frío sin conexión. Comprobar la persistencia tras reiniciar.
4. Si se prueba por cable, seleccionar equipo personal en Signing & Capabilities y resolver el identificador de pruebas si Apple lo requiere. Probar permiso de avisos concedido y denegado, aviso con pantalla bloqueada, modo avión y calendario. Probar también inicio por código con dos cuentas de ensayo, renovación, cierre, permisos de agenda y sincronización al volver de modo avión. Documentar sistema, versión y resultados.

El control automático de Linux `npm run ios:prepare -- --check` comprueba la estructura del proyecto, Swift Package Manager, el complemento de notificaciones, el identificador y la copia de recursos. No realiza la conversión final del icono con sips ni compila Swift. No entregar ese directorio como aplicación.

## Antes de invitar por TestFlight

- Elegir titular y nombre visible. Como particular se muestra el nombre legal. Para una organización comprobar entidad jurídica, representación y D‑U‑N‑S cuando corresponda. Activar doble factor y acordar el identificador definitivo antes de registrar la app.
- Asegurar la custodia de la firma y los permisos de App Store Connect. Mantener certificados y claves fuera del repositorio. Validar icono definitivo, pantalla inicial y declaraciones de privacidad, incluidos SDK, datos sociales, permisos, supresión de cuenta si existe alta y cuestionario de cifrado.
- Crear ficha privada en App Store Connect, incrementar la compilación, archivar para dispositivo, validar y subir solo con autorización. Incluir contacto, instrucciones de revisión y acceso de ensayo si procede. Probar internamente antes de solicitar revisión externa.
- Verificar instalación y actualización sin pérdida de datos. Registrar incidencias de TestFlight y la caducidad de la compilación. Publicar en App Store requeriría una decisión independiente.

## Referencias de Apple

[Cuenta gratuita y programa](https://developer.apple.com/support/compare-memberships/) · [Inscripción](https://developer.apple.com/programs/enroll/) · [Precio en España](https://apps.apple.com/es/app/apple-developer/id640199958) · [TestFlight](https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview/) · [Requisitos de envío](https://developer.apple.com/support/upcoming-requirements/) · [Supresión de cuenta](https://developer.apple.com/support/offering-account-deletion-in-your-app/)
