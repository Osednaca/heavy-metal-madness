# Controles de cámara y versión móvil
Archivo odd/tasks/controles-movil.md · proyecto heavy-metal-madness · tema odd/controles-movil/tasks

Alcance autorizado. Corregir vueltas involuntarias al mover el ratón con WASD, hacer jugable la misma demo desde teléfonos y admitir exclusivamente el host adicional organic-memphis-external-brown.trycloudflare.com en Vite. La cámara acumula deltas arbitrarios. La portada oculta Jugar en móvil y la entrada exige capturar el cursor. Se mantienen partidas, ajustes, radio, dificultad y arte. Local, sin publicar ni hacer peticiones al túnel, sin credenciales, sin cambios en Cloudflare.
La meta es poder recorrer el desguace con ambos pulgares, mirar y disparar a la vez, tomar las tres torres y vencer al Coloso. La campaña carga dentro del círculo y la partida rápida requiere interacción. Conservar el acceso a pausa y reintento ante derrota, igual que en escritorio.
ODD directo delegado por mapeo y preparación de más de cuatro ficheros. TDD sin configurar según proyecto y seguimiento anterior, verificación ordinaria con npm test (vitest run), npm run typecheck, npm run build y Playwright Python local. RDD disabled/unmanaged por preferencia global verificada. Rama feature/hells-junkyard desde f466a0c, entrega local ask-on-risk resuelta con feature-branch-chain. Sin PR, push ni merge. Previsión 1300 líneas de autor, cinco cortes por unidad H > R > M > U > Q. Unas 400 líneas por tarea solo orientan, no se recortan pruebas ni estilo.
- [x] H Añadir el nombre exacto en desarrollo y preview, sin comodines. Inline por un solo cambio mecánico de configuración tras mapeo delegado. Comprobar con peticiones locales y un nombre distinto.
- [ ] R Evitar giros espurios, preservar desplazamientos normales y pausa. Delegado por entrada, pruebas unitarias y automatización. Reproducir con movimiento y deltas atípicos.
- [ ] M Conectar multitoque, movimiento analógico, vista, acciones y limpieza al motor. Delegado por varias fuentes y pruebas. Comprobar simultaneidad y cancelación sin captura de ratón.
- [ ] U Adaptar portada, mandos, HUD y menús para ambos formatos y orientación sin ocultar acciones. Delegado por varias vistas. Verificar tamaño, legibilidad y entrada táctil.
- [ ] Q Verificar y empaquetar web adaptativa. Delegado por pruebas y documentación, verificación y cierre locales. Build, Vitest, emulación táctil, partida de escritorio, captura y paquete.

H · 29911b4 (+1) Corte H, RDD disabled/unmanaged. Prueba HTTP local con cabecera Host. Antes 403 en 4173 para el túnel, tras recargar 200 en 5173 y 4173 para el dominio pedido y loopback. Otros dos dominios, incluido un subdominio hermano, devuelven 403 en ambos. Preview hereda la lista del servidor. Sin conexiones a Cloudflare.

Progreso 1 líneas. Siguiente R.