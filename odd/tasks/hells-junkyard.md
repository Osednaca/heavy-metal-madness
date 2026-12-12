# Hell's Junkyard · Heavy Metal Madness
Archivo odd/tasks/hells-junkyard.md · proyecto heavy-metal-madness · tema odd/hells-junkyard/tasks

Carpeta vacía. Construir para Navium una demo original y autónoma de PC que haga reaccionar el desguace a la música sin enviar pistas fuera del dispositivo. Portada y radio también móviles. Sin publicación, gasto externo, cuentas ni red de juego.
Bucle: llegar desde el sur, explorar tres ramales en cualquier orden, combatir, activar con E, pasar al norte y derrotar a El Coloso o reintentar. Señalizar ataques y suministros. Estética de vinilo ochentero, acero, carmesí, luz naranja y acentos cian.
Modo TDD sin configurar (sin proyecto anterior ni preferencia explícita). Verificación ordinaria, pruebas de lógica primero donde proceda. Runners elegidos según Astra: npm test (vitest run), npm run typecheck, npm run build, Playwright Python local. RDD disabled/unmanaged global para todas las unidades.
ODD directo delegado por mapeo/preparación y varios archivos en cada unidad. Previsión 3500 líneas de autor, sin generados. ask-on-risk → feature-branch-chain elegida por el usuario, cortes locales A–E por unidad, sin PR. Revertir por unidad en orden inverso. El diseño, las pruebas y el código de un mismo sistema permanecen juntos aunque superen la guía de 400 líneas.

- [ ] A Preparar Vite y simulación independiente. Probar seis órdenes, puerta, enemigos, inventario, jefe, derrota y reinicios con Vitest. Delegada por alcance multiar­chivo.
- [ ] B Crear escenario 3D, modelos y efectos con recursos propios. Delegada por módulos y arte. Verificar geometría, animación y compilación, luego capturas en E.
- [ ] C Integrar audio original y Metal Radio. Delegada por módulos y pruebas. Comprobar bandas, playlist, privacidad y recuperación.
- [ ] D Conectar motor, cámara, controles, portada, HUD, visor, tráiler y menús. Delegada por módulos. Comprobar build, flujos, teclado y móvil.
- [ ] E Validar en navegador la distribución estática, corregir problemas, medir y documentar controles, activos, capturas y limitaciones. Delegada por pruebas y documentación. Verificar typecheck, Vitest, build y Playwright.

Progreso inicial 0 líneas. Siguiente A. Comprobaciones de navegador pendientes de la integración.
