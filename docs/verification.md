# Verificación de Heavy Metal Madness

Versión local para revisión de Navium. Windows, 12 de diciembre de 2026. [Portada](screens/cover.jpg) · [Móvil](screens/mobile.jpg) · [Menú](screens/menu.jpg) · [Personajes](screens/cast.jpg) · [Reparto](screens/lineup.png) · [Objetivo](screens/entry.jpg) · [Defensa](screens/defense.jpg) · [Explosión](screens/fracture.jpg) · [Onda](screens/pulse.jpg) · [Embestida](screens/charge.jpg) · [Reactor](screens/reactor.jpg) · [Radio](screens/radio.jpg) · [Jefe](screens/boss.png).

## Resultado y límites

La campaña limita la defensa a dos minutos acumulados dentro de los círculos. Cada baja ayuda a reducir ese tiempo. El resto depende del recorrido, las pausas fuera de la zona y el jefe. Las pruebas con enemigos activos alcanzaron la victoria en el simulador en ambos modos. En Chromium se probó el acceso al jefe en campaña y la partida rápida hasta la victoria. Los recorridos usan teclado y ratón con telemetría de lectura para orientarse. Queda pendiente medir la experiencia de una persona que juega por primera vez.

| Comprobación | Evidencia |
| --- | --- |
| TypeScript y build | `npm run typecheck` y `npm run build` correctos. Vite advierte del tamaño del módulo diferido que incluye la física de Rapier. |
| Vitest | 61 pruebas en ocho suites. Incluyen campaña y partida rápida hasta la victoria, cambios de fase y poses, radios y límites de ataques, fragmentos rígidos y rebotes, audio, privacidad y movimiento reducido. Cinco pruebas iniciales detectaron problemas con la altura de los enemigos, el inicio de la flecha de carga y el movimiento de los escapes. Pasaron tras corregir los tres casos. |
| Torres | `python tools/tower_run.py` en Chromium. Se llegó sin pulsar E a la primera defensa a los 9,1 s y quedó completada en 1/3 a los 23,4 s. La simulación verificó ambas rutas completas. |
| Navegador | `python tools/verify.py` en Chromium 141.0.7390.37. Escritorio a 1366 y 1440 px, móvil simulado a 320 y 390 px, visor, créditos, pantalla completa, WebGL 2 bloqueado, reproducción WebM, tres reinicios, Esc, pérdida de foco, redimensionado, M, reanudación y vuelta a portada. |
| Hosting estático | `python tools/deployment.py` en Chrome sirvió dist bajo /navium/demo/. La portada y la radio no descargaron las muestras de combate. Se comprobaron las tres canciones, el MP4, los ocho MP3 del juego, la entrada en campaña y el cambio de pestaña con pausa y reanudación. |
| Recorrido grabado | Partida rápida de Chromium grabada a 1280 × 720. Victoria en 76,2 s simulados, tres bajas, 346,6 m y ningún reintento. Se midieron 409 inicios de reproducción de las ocho muestras, incluida una sola toma de la voz del Coloso. El montaje de 28 s conserva 75 inicios de sonido. Se reconoció la frase con la música de fondo en el MP4 entre los segundos 17,35 y 20,05. La media de las muestras durante la captura fue de 32,1 FPS. [Montaje y mezcla](trailer.md). |
| Metal Radio | Los tres originales de ElevenLabs Music en Chromium y señales de prueba locales en WAV, MP3, OGG y FLAC, archivo inválido, silencio, cambio de fuente y efectos separados. Sin peticiones externas al añadir música ni nombres de pista en almacenamiento local. |
| Audio de combate | `python tools/mix-samples.py --check` y `python src/audio/verify.py --port 5261 --live`. Se comprobó cada uno de los ocho búferes y una sola emisión de voz con el subtítulo del jefe. La música recuperó su nivel al omitir la escena. El primer intento combinado agotó el tiempo al cambiar las fuentes de Vite. La repetición estable pasó. |
| Imagen | [Ondas, pisotón y embestida](attacks.md) en 18 encuadres y [fragmentos](effects.md) con las cuatro clases, movimiento reducido y límites de geometría. En una primera pasada se corrigieron las tapas de los altavoces y la luz del núcleo. |
| Estabilidad | En los tres reinicios se observaron 94 geometrías y 23 texturas de escena en la misma vista de 1280 × 720. El despiece añade una textura de huesos por personaje fragmentado cuando se usa por primera vez. El número de figuras simultáneas está limitado por clase. |

## Rendimiento

Chromium headless 141.0.7390.37 sobre AMD Radeon Vega 8 con ANGLE y Direct3D 11. `python tools/profile.py` mide fotogramas dibujados por el motor tras 1,4 s de calentamiento en la entrada, sin sombras dinámicas. Pantalla de 1920 × 1080.

| Calidad | Resolución interna | Fotogramas | Tiempo | FPS |
| --- | --- | ---: | ---: | ---: |
| Media | 1920 × 1080 | 413 | 8,007 s | 51,6 |
| Baja | 1440 × 810 | 240 | 8,004 s | 30,0 |

El modo bajo limita el dibujo a 30 FPS. Al final de ambas muestras se registraron 136 llamadas de dibujo, 296 700 triángulos y 770 puntos. Se repitió la medición sin la codificación de vídeo de fondo, que en la primera pasada coincidió con medias de 24,9 y 29,1 FPS. Los resultados dependen del equipo y de la carga. La muestra de entrada no garantiza la misma tasa durante ataques simultáneos.

La distribución estática contiene 35 archivos y ocupa 54 332 082 bytes. El ZIP pesa 49 658 681 bytes. Se comprobó su integridad y se comparó cada archivo descomprimido con dist. La portada requirió HTML, estilos, código de entrada y cuatro recursos gráficos. La carga inicial estimada es de 469 kB con gzip y WebP, sin cabeceras HTTP. Las ocho muestras de combate suman 234 880 bytes. El MP4 de 20,37 MB y el WebM de 18,22 MB se solicitan como alternativas al abrir el tráiler. La radio sirve bajo demanda sus tres MP3, que en conjunto ocupan 8,46 MB.

## Producción y procedencia

La referencia visual orientó el color, el encuadre y las siluetas. La ilustración de portada se generó con imagegen y se codificó como WebP. Los SVG del título, lema, marca e iconos se dibujaron en el proyecto. El escenario es modular y los cinco personajes, la calavera y el coche se crearon con Blender 5.2.2 en segundo plano, sin abrir el editor ni usar el conector en vivo. Se conservan los scripts y GLB locales. [Inventario de arte](art.md).

El piloto de Meshy T2.5 para El Exiliado en pose T, objetivo 22 000 triángulos, tarea `01a26b8a-bf98-731a-bdca-7701589961e1`, consumió 5 créditos. La cuenta pasó de 100 a 95 y su plan bloqueó la descarga. Por decisión del usuario se cerró esta vía. No se incorporó el resultado al juego, no se compraron créditos ni se subió la lámina.

La música procede de ElevenLabs Music v2 y los sonidos principales de combate de ElevenLabs Sound Effects v2. La voz del Coloso usa la voz de catálogo Murdock con Eleven v4 en español latino. Se generó a partir del texto «¡Que tiemble el desierto!». La verificación de voz con Whisper small se hizo localmente a partir del audio PCM decodificado con FFmpeg. Se conservan los [datos de las muestras](samples.md) y de la [radio](audio.md). La sesión de esta revisión consumió unos 99,67 créditos, adicionales a los 2700 de la música. El juego reproduce los archivos localmente sin conectar con ElevenLabs. Los sonidos de la interfaz y el ambiente siguen siendo offline-only. Quedan pendientes la escucha humana, una partida humana, otros motores de navegador, pruebas prolongadas y teléfonos físicos.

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
| 3D generator, image generator, audio generator | Integración de mallas, selección del arte y audio-workflows. Se usaron las guías imagegen y meshy-3d-generation para la ilustración y el piloto. Se usaron las guías music, sound-effects y text-to-speech con el conector de ElevenLabs. ELEVENLABS_API_KEY=sin consultar. |

### Phase ledger

Juego, interfaz, gráficos, perfilado y pruebas locales entregados con las limitaciones indicadas. El banco de pruebas compara señales de la simulación, errores y contadores, y conserva capturas para inspección visual. No se impone igualdad exacta de píxeles debido al polvo, el movimiento y la temporización de la cámara. No hay despliegue ni pruebas contra un servidor externo.
