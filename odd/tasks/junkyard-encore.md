# Junkyard Encore · Metal Radio y torres
Archivo odd/tasks/junkyard-encore.md · proyecto heavy-metal-madness · tema odd/junkyard-encore/tasks

Objetivo: que la primera partida explique cómo pasar la puerta, que la banda suene como un grupo de metal y que las superficies no se vean cuadradas. El usuario autorizó tres temas por texto en la cuenta conectada de ElevenLabs Music hasta 10 000 créditos disponibles sin compras ni envío de archivos. Blender 5.2.2 en segundo plano. Sin Meshy, sin publicación. Conservar la partida rápida, el diseño original, la privacidad de las listas locales y los controles.
ODD directo delegado por mapeo/preparación y alcance de varios archivos por unidad. Sin TDD configurado según proyecto y última tarea, pruebas ordinarias con npm test (vitest run), npm run typecheck, npm run build y Playwright Python local. RDD disabled/unmanaged global. Continuación de feature/hells-junkyard en 7f45931, ask-on-risk resuelto con feature-branch-chain elegido para la demo. Previsión 1700 líneas de autor sin generados. Un corte por unidad, revertible en orden inverso, sin PR. La referencia de 400 líneas es orientativa por unidad coherente con pruebas y documentación.
- [x] T Simplificar y explicar la defensa con área, carga por tiempo y bajas, progreso y puerta 3/3. Delegada por reglas, HUD y tests. Probar campaña y rápida.
- [x] P Esculpir y suavizar cuerpos y accesorios en Blender. Delegada por scripts, rig y modelos. Inspeccionar poses y triángulos.
- [x] W Suavizar elementos del escenario y coches con Blender, mejorar materiales y detalle a distancia. Delegada por geometría y GLB. Verificar modelos y rendimiento.
- [x] M Generar tres temas en ElevenLabs Music, servirlos localmente, integrarlos en Metal Radio, sin síntesis de canciones. Delegada integración por reproductor y pruebas, producción gestionada por el responsable de la sesión. Verificar audio, selección, volumen y privacidad.
- [x] V Pulir efectos de disparo, impacto, bajas y respuesta de HUD sin destellos excesivos. Delegada por VFX y pruebas. Observar en juego.
- [ ] Q Verificar flujos, recompilar vista y entrega estática, pruebas finales, capturas, documentación y mediciones. Delegada por recorrido de navegador y validación visual, con cierre local.
M · 10ebbae (+517) Tres descargas verificado MP3 48 kHz de 120, 120 y 110 s. ElevenLabs Music v2 facturó 2700 créditos. Decodificación completa FFmpeg, 9 pruebas de audio, typecheck y python src/audio/verify.py --port 5261 correctos, selección, volumen, modo automático, archivos privados y 320–1440 px. Pendiente escucha humana. Corte M, RDD disabled/unmanaged.

T · 6042a02 (+486) 19/19 de simulación, typecheck y primer recorrido de Chromium en 5261. Primera defensa automática en 15,7 s de juego con cinco bajas y siguiente torre señalada. Las flechas de suelo posteriores se verifican con rutas de prueba y se repetirán en Q. Tiempo máximo dentro 30, 40 y 50 s, se conserva progreso al salir. Corte T, RDD disabled/unmanaged.

P · 3d4f7e0 (+473) Se rehizo la malla de cinco cuerpos con Blender y se corrigió el orden de articulaciones lejanas. 12 208 a 14 396 triángulos y menos de 680 kB por GLB. 10/10 de recursos, typecheck y Playwright a 1500 × 880 correctos, visor revisado tras cargar. Corte P, RDD disabled/unmanaged.

W · 4ee3f83 (+562) El nuevo generador de Blender sustituye al de JS. Calavera 12 404 triángulos y coches 4312/488. Dos exportaciones, 10/10 de recursos, typecheck y cinco encuadres de Chromium con cambios de detalle y respaldo ante GLB inválido. Vista de entrada sin actores de 297 571 a 226 063 triángulos. Corte W, RDD disabled/unmanaged.

V · 2a5c7e7 (+356) Cinco pruebas de Vitest y typecheck. Chromium a 1280 × 720, primera baja +439 triángulos, 5 llamadas y cero texturas adicionales. Movimiento reducido a 844 × 390, +139 triángulos en cuatro llamadas sin fogonazos. Revisadas dos pasadas hasta conservar las siluetas. Corte V, RDD disabled/unmanaged.

Progreso 2394 líneas. Siguiente Q.