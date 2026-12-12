# Verificación de Heavy Metal Madness

Versión local para revisión de Navium. Windows, 12 de diciembre de 2026. [Portada](screens/cover.jpg) · [Móvil](screens/mobile.jpg) · [Menú](screens/menu.jpg) · [Personajes](screens/cast.jpg) · [Reparto](screens/lineup.png) · [Objetivo](screens/entry.jpg) · [Defensa](screens/defense.jpg) · [Impacto](screens/impact.jpg) · [Caída](screens/drop.jpg) · [Radio](screens/radio.jpg) · [Jefe](screens/boss.png).

## Resultado y límites

La campaña limita la defensa a dos minutos acumulados dentro de los círculos. Cada baja ayuda a reducir ese tiempo. El resto depende del recorrido, las pausas fuera de la zona y el jefe. Las pruebas con enemigos activos alcanzaron la victoria en el simulador en ambos modos. En Chromium se probó el acceso al jefe en campaña y la partida rápida hasta la victoria. Los recorridos usan teclado y ratón con telemetría de lectura para orientarse. Queda pendiente medir la experiencia de una persona que juega por primera vez.

| Comprobación | Evidencia |
| --- | --- |
| TypeScript y build | `npm run typecheck` y `npm run build` correctos. Vite advierte del tamaño del módulo diferido que incluye la física de Rapier. |
| Vitest | 46 pruebas en seis suites. Seis órdenes de torres en partida rápida, puerta cerrada, rampas, oclusión, derrota, checkpoints, dos fases de jefe, inicio automático, pausa de carga, bonificación por bajas, navegación hasta la puerta, cámara, animación, radio, bandas y límites de los efectos. |
| Apertura de la puerta | `python tools/tower_run.py --full` a 1280 × 720, sin pulsar E. Una recarga de desarrollo interrumpió la primera prueba. Dos recorridos en la compilación llegaron a la arena a los 114,1 y 117,1 s. En el segundo, con los efectos finales, la puerta seguía cerrada a 1/3 (23,5 s) y 2/3 (58,3 s). Se abrió en 3/3 (107,1 s) y el cruce dio paso al jefe con 19 bajas y sin errores. |
| Navegador | `python tools/verify.py` en Chromium 141.0.7390.37. Escritorio a 1366 y 1440 px, móvil simulado a 320 y 390 px, visor, créditos, pantalla completa, WebGL 2 bloqueado, reproducción WebM, tres reinicios, Esc, pérdida de foco, redimensionado, M, reanudación y vuelta a portada. |
| Hosting estático | `python tools/deployment.py` en Chrome 151.0.7922.108 sirvió dist bajo /navium/demo/. Reprodujo los tres MP3 y el MP4, entró en campaña, alternó las tres selecciones y pausó al cambiar de pestaña. Se recuperó el puntero al reanudar. La primera búsqueda de botones por nombre exacto no incluyó la numeración de la radio. La prueba corregida por texto dentro de la lista pasó sin errores ni peticiones fuera del subdirectorio. |
| Recorrido grabado | 1280 × 720. Victoria a los 76,1 s con cuatro bajas, 346,8 m recorridos y cero reintentos en la toma utilizada. El jugador eligió Motor de rabia manualmente antes de empezar. [Detalles del vídeo](trailer.md). |
| Metal Radio | Los tres originales de ElevenLabs Music en Chromium y señales de prueba locales en WAV, MP3, OGG y FLAC, archivo inválido, silencio, cambio de fuente y efectos separados. Sin peticiones externas al añadir música ni nombres de pista en almacenamiento local. |
| Estabilidad | En los tres reinicios de campaña se repitieron 94 geometrías y 23 texturas en la misma vista. Es una prueba breve. La estabilidad de memoria durante partidas prolongadas queda por medir. |

## Rendimiento

Chromium headless 141.0.7390.37 sobre AMD Radeon Vega 8 con ANGLE y Direct3D 11. `python tools/profile.py` mide fotogramas dibujados por el motor tras 1,4 s de calentamiento en la entrada, sin sombras dinámicas. Pantalla de 1920 × 1080.

| Calidad | Resolución interna | Fotogramas | Tiempo | FPS |
| --- | --- | ---: | ---: | ---: |
| Media | 1920 × 1080 | 451 | 8,009 s | 56,3 |
| Baja | 1440 × 810 | 241 | 8,011 s | 30,1 |

El modo bajo limita el dibujo a unos 30 FPS. En las dos muestras se observaron 136 llamadas de dibujo, 296 700 triángulos y 770 puntos al terminar. La primera baja en la prueba de [efectos](effects.md) añadió 5 llamadas y 439 triángulos sin texturas nuevas. En la partida grabada a 1280 × 720 la media de las muestras fue de 33,4 FPS. La grabación consume recursos. Estas medidas corresponden a un único equipo y no garantizan 60 FPS sostenidos durante el juego.

La distribución estática ocupa 50 000 460 bytes en 27 archivos. El ZIP pesa 45 345 366 bytes. Se comprobó su integridad y se comparó cada archivo descomprimido con dist. La carga inicial estimada es de 469 kB con gzip y WebP, sin cabeceras HTTP. En la portada solo se solicitaron HTML, CSS, JavaScript de entrada, portada, letras y favicon. La radio solicita sus MP3 locales bajo demanda. En conjunto suman 8,46 MB. El navegador elige un solo tráiler al pedirlo, MP4 de 18,29 MB o WebM de 16,21 MB.

## Producción y procedencia

La referencia visual orientó el color, el encuadre y las siluetas. La ilustración de portada se generó con imagegen y se codificó como WebP. Los SVG del título, lema, marca e iconos se dibujaron en el proyecto. El escenario es modular y los cinco personajes, la calavera y el coche se crearon con Blender 5.2.2 en segundo plano, sin abrir el editor ni usar el conector en vivo. Se conservan los scripts y GLB locales. [Inventario de arte](art.md).

El piloto de Meshy T2.5 para El Exiliado en pose T, objetivo 22 000 triángulos, tarea `01a26b8a-bf98-731a-bdca-7701589961e1`, consumió 5 créditos. La cuenta pasó de 100 a 95 y su plan bloqueó la descarga. Por decisión del usuario se cerró esta vía. No se incorporó el resultado al juego, no se compraron créditos ni se subió la lámina.

Los tres instrumentales proceden de ElevenLabs Music v2, por texto y sin subir archivos. La sesión costó 2700 de los 10 000 créditos autorizados. [Ficha de producción](audio.md). El juego lee MP3 locales. FFmpeg midió −11,5 LUFS en Acero y ceniza, −10,7 LUFS en Motor de rabia y −11,4 LUFS en El Coloso. No detectó silencios interiores de 700 ms por debajo de −49 dB. Los efectos y la voz de respaldo son offline-only y se sintetizan en el dispositivo. La locución del sistema depende de las voces locales. Quedan pendientes la escucha humana, las pruebas en teléfonos físicos, otros motores de navegador y hardware con GPU dedicada.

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
| 3D generator, image generator, audio generator | Integración de mallas, selección del arte y audio-workflows. Se usaron las guías imagegen y meshy-3d-generation para la ilustración y el piloto. Se usó la guía music con el conector de ElevenLabs para la banda sonora. ELEVENLABS_API_KEY=sin consultar. |

### Phase ledger

Juego, interfaz, gráficos, perfilado y pruebas locales entregados con las limitaciones indicadas. El banco de pruebas compara señales de la simulación, errores y contadores, y conserva capturas para inspección visual. No se impone igualdad exacta de píxeles debido al polvo, el movimiento y la temporización de la cámara. No hay despliegue ni pruebas contra un servidor externo.
