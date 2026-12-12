# Verificación de Heavy Metal Madness

Versión local para revisión de Navium. Windows, 12 de diciembre de 2026. [Portada](screens/cover.jpg) · [Móvil](screens/mobile.jpg) · [Menú](screens/menu.jpg) · [Personajes](screens/cast.jpg) · [Combate](screens/combat.png) · [Radio](screens/radio.jpg) · [Jefe](screens/boss.png).

## Resultado y límites

La campaña suma 8 min 24 s de defensa más el trayecto y el jefe. El tiempo previsto de 10 a 15 minutos queda por contrastar con jugadores. La prueba de campaña llegó hasta la victoria con entradas de movimiento y combate en el simulador. La partida rápida se completó además en Chromium controlando teclado y ratón por Playwright. El bot usa coordenadas de diagnóstico para orientarse. No altera posiciones, vida, inventario ni objetivos. No se hizo una partida humana.

| Comprobación | Evidencia |
| --- | --- |
| TypeScript y build | `npm run typecheck` y `npm run build` correctos. Vite advierte del tamaño de los módulos diferidos de actores y simulación. |
| Vitest | 36 pruebas en cinco suites. Seis órdenes de torres en partida rápida, puerta cerrada, rampas, oclusión, derrota, checkpoints, dos fases de jefe, ruta completa con 24 oleadas, cámara, animación, playlist y bandas. |
| Navegador | `python tools/verify.py` en Chromium 141.0.7390.37. Escritorio a 1366 y 1440 px, móvil simulado a 320 y 390 px, visor, créditos, pantalla completa, WebGL 2 bloqueado, reproducción WebM, tres reinicios, Esc, pérdida de foco, redimensionado, M, reanudación y vuelta a portada. |
| Hosting estático | `python tools/deployment.py` en Chrome 151.0.7922.108 sirvió dist bajo /navium/demo/. Reprodujo MP4, entró en campaña, alternó las tres selecciones y pausó al cambiar de pestaña. Se recuperó el puntero al reanudar. La primera ejecución usó un contexto de una sola pestaña. Tras corregir el script, la prueba pasó sin errores ni peticiones fuera del subdirectorio. |
| Recorrido grabado | 1280 × 720. Victoria en 88 s, cuatro bajas, recorrido de 367,9 m y ningún reintento en la toma final. Dos pruebas preliminares terminaron en derrota en fase II y permitieron comprobar el reintento. [Detalles del vídeo](trailer.md). |
| Metal Radio | Dos recorridos con señales generadas localmente en WAV, MP3, OGG y FLAC, archivo inválido, silencio, cambio de fuente y efectos separados. Sin peticiones externas al añadir música ni nombres de pista en almacenamiento local. |
| Estabilidad | En los tres reinicios de campaña se repitieron 99 geometrías y 23 texturas de escena en la misma vista. El desmontaje aislado dejó cero geometrías y una textura interna antes de liberar el renderizador. Esto no constituye una prueba prolongada de memoria. |

## Rendimiento

Chromium headless 141.0.7390.37 sobre AMD Radeon Vega 8 con ANGLE y Direct3D 11. `python tools/profile.py` mide fotogramas dibujados por el motor tras 1,4 s de calentamiento en la entrada, sin sombras dinámicas. Pantalla de 1920 × 1080.

| Calidad | Resolución interna | Fotogramas | Tiempo | FPS |
| --- | --- | ---: | ---: | ---: |
| Media | 1920 × 1080 | 301 | 8,002 s | 37,6 |
| Baja | 1440 × 810 | 238 | 8,007 s | 29,7 |

El modo bajo limita el dibujo a 30 FPS. En ambos casos se observaron 137 llamadas de dibujo, 364 540 triángulos y 770 puntos al final de la muestra. Durante la grabación de la partida rápida, la media de las muestras del motor a 1280 × 720 fue de 33 FPS. La captura en tiempo real añade carga. **No se alcanzaron 60 FPS sostenidos a 1080p en este equipo.**

El total de dist es de 39 481 472 bytes. La portada requiere aproximadamente 468 KB con gzip y WebP. Los scripts, imágenes, GLB y estilos juntos suman unos 2,14 MB comprimidos, incluyendo el visor. Estimaciones calculadas comprimiendo los archivos de la build, sin cabeceras HTTP. El MP4 de 17,2 MB y el WebM de 15,5 MB son opcionales. El navegador elige uno al pedir el tráiler. La red de la portada inicial solo solicitó HTML, CSS, JavaScript de entrada, portada, letras y favicon.

## Producción y procedencia

La referencia visual orientó el color, el encuadre y las siluetas. La ilustración de portada se generó con imagegen y se codificó como WebP. Los SVG del título, lema, marca e iconos se dibujaron en el proyecto. El escenario es modular y los cuerpos y el coche se crearon con Blender 5.2.2 en segundo plano al no estar disponible el conector en vivo. Se conservan los scripts y GLB locales. [Inventario de arte](art.md).

El piloto de Meshy T2.5 para El Exiliado en pose T, objetivo 22 000 triángulos, tarea `01a26b8a-bf98-731a-bdca-7701589961e1`, consumió 5 créditos. La cuenta pasó de 100 a 95 y su plan bloqueó la descarga. Por decisión del usuario se cerró esta vía. No se incorporó el resultado al juego, no se compraron créditos ni se subió la lámina.

Música, efectos y voz de respaldo se sintetizan en el dispositivo. La locución del sistema depende de las voces locales disponibles. El proceso de audio fue offline-only. No se usaron servicios de voz ni de vídeo de pago. Quedan pendientes una escucha humana de los bucles, pruebas en teléfonos físicos, otros motores de navegador y hardware de gama media con GPU dedicada.

## Guías y trazabilidad

### Game design brief, core loop y level/encounter plan

Una banda de músicos malditos bloquea el concierto. El jugador cruza el desguace, decide el orden de las tres torres y usa el sonido como guía del avance. La música no interviene en la dificultad. [Reglas y mapa](simulation.md) documenta cada encuentro. Physics engine Rapier, timestep fijo de 1/60 s y collider cinemático de cápsula con mallas visuales independientes.

### Skill-loading ledger y reference ledger

Se empleó `threejs-game-director` con `references/phase-playbook.md`. Las rutas siguientes son relativas al directorio de cada guía de la familia threejs. Las guías de generación se consultaron para seleccionar la vía de producción. Se excluyó la inspección de credenciales conforme a las instrucciones del proyecto.

| Guía | Referencias y uso |
| --- | --- |
| Gameplay systems | gameplay-workflows, game-design-level-design, physics-engine-selection, game-feel y listas de nuevo juego, nivel y respuesta |
| AAA graphics builder | visual-scorecard, implementation-blueprint, model-recipes, render-recipes, shader-cookbook y technical-art para dirección y presupuesto gráfico |
| Game UI designer | ui-patterns y listas de interfaz, HUD y adaptación |
| Debug/profile y QA/release | debug-profile-checklists, qa-release-checklists, visual-test-harness, playtest-bot y listas de verificación visual y publicación |
| 3D generator, image generator, audio generator | Integración de mallas, selección del arte y audio-workflows. Se usaron las guías imagegen y meshy-3d-generation para la ilustración y el piloto. ELEVENLABS_API_KEY=sin consultar. |

### Phase ledger

Juego, interfaz, gráficos, perfilado y pruebas locales entregados con las limitaciones indicadas. El banco de pruebas compara señales de la simulación, errores y contadores, y conserva capturas para inspección visual. No se impone igualdad exacta de píxeles debido al polvo, el movimiento y la temporización de la cámara. No hay despliegue ni pruebas contra un servidor externo.
