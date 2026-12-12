# Hell's Junkyard · Heavy Metal Madness
Archivo odd/tasks/hells-junkyard.md · proyecto heavy-metal-madness · tema odd/hells-junkyard/tasks

Carpeta vacía. Construir para Navium una demo original y autónoma de PC que haga reaccionar el desguace a la música sin enviar pistas fuera del dispositivo. Portada y radio también móviles. Sin publicación, gasto externo, cuentas ni red de juego.
Bucle: llegar desde el sur, explorar tres ramales en cualquier orden, combatir, activar con E, pasar al norte y derrotar a El Coloso o reintentar. Señalizar ataques y suministros. Estética de vinilo ochentero, acero, carmesí, luz naranja y acentos cian.
Modo TDD sin configurar (sin proyecto anterior ni preferencia explícita). Verificación ordinaria, pruebas de lógica primero donde proceda. Runners elegidos según Astra: npm test (vitest run), npm run typecheck, npm run build, Playwright Python local. RDD disabled/unmanaged global para todas las unidades.
ODD directo delegado por mapeo/preparación y varios archivos en cada unidad. Previsión 3500 líneas de autor, sin generados. ask-on-risk → feature-branch-chain elegida por el usuario, cortes locales A–E por unidad, sin PR. Revertir por unidad en orden inverso. El diseño, las pruebas y el código de un mismo sistema permanecen juntos aunque superen la guía de 400 líneas.

- [x] A Preparar Vite y simulación independiente. Probar seis órdenes, puerta, enemigos, inventario, jefe, derrota y reinicios con Vitest. Delegada por alcance multiarchivo.
- [ ] F Ajustar duración con defensas y recuperación tras las torres, manteniendo ruta rápida. Delegada por simulación, pruebas, UI y docs. Motivo: recorrido directo de 54 s al jefe. Comprobar oleadas y recuperación con Vitest y acceso en navegador.
- [x] B Crear escenario 3D, modelos y efectos con recursos propios. Delegada por módulos y arte. Verificar geometría, animación y compilación, luego capturas en E.
- [x] C Integrar audio original y Metal Radio. Delegada por módulos y pruebas. Comprobar bandas, playlist, privacidad y recuperación.
- [x] D Conectar motor, cámara, controles, portada, HUD, visor, tráiler y menús. Delegada por módulos. Comprobar build, flujos, teclado y móvil.
- [ ] E Validar en navegador la distribución estática, corregir problemas, medir y documentar controles, activos, capturas y limitaciones. Delegada por pruebas y documentación. Verificar typecheck, Vitest, build y Playwright.

A · 5c6de0e (+944) npm test 23/23, 13 de simulación, y typecheck OK. Límite del test largo ajustado tras un timeout con carga. Prueba de victoria por entradas, seis órdenes y tres reinicios.

C · b4d21bc (+1212) Vitest 7/7, typecheck y dos comprobaciones Playwright de MP3, OGG, WAV, FLAC, ficheros dañados, privacidad y separación de buses. Sin escucha humana.

B · cecd87c (+1174) 5/5 Vitest de personajes, typecheck OK, Playwright con 4 vistas a 1152×648. LOD redujo las llamadas de entrada de 176 a 122. GLB propio y animación esquelética.

D · 196f44a (+1444) 3/3 de controles, build y python tools/verify.py en preview OK. 320 y 390 px, escritorio, fullscreen, pausa, radio, tres reinicios estables, visor, falta de WebGL2 y vuelta a portada. Aviso de Vite por dos módulos diferidos >500 kB. Portada ilustrada y letras SVG propias según indicación del usuario.

Progreso 4774 líneas. Siguiente F y E.