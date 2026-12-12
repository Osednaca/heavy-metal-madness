# Tráiler de Heavy Metal Madness

El montaje dura 28 segundos. Combina la llegada al desguace, el combate y la activación de torres de una partida rápida, la emisora Metal Radio, la presentación y dos fases de El Coloso y la portada con la llamada a jugar. El vídeo procede de la aplicación web local. El vuelo inicial se ajusta al pulso de la música y se tapa el control de omisión de su banda negra.

## Origen y producción

- Playwright graba la ventana de Chromium a 1280 × 720. El recorrido aprovecha los controles de teclado y ratón de `tools/playthrough.py`. Lee el estado para marcar cortes sin modificar la simulación.
- Un observador de Web Audio en la página de prueba registra el instante de reproducción y la velocidad de cada muestra de [efectos y voz](samples.md). El montaje usa esos datos para mezclar los MP3 de `public/fx/` en los planos correspondientes. Conserva el desfase entre disparo, impacto y explosión. Al entrar El Coloso, la música baja 4,44 dB adicionales para destacar «¡Que tiemble el desierto!» y recupera su nivel en 280 ms. Un limitador controla los picos de la mezcla.
- La música procede exclusivamente de [Motor de rabia](../public/music/motor-de-rabia.mp3), el tema de combate de [ElevenLabs Music](audio.md). FFmpeg recorta el intervalo de 50,32 a 78,32 segundos, baja 3 dB la ganancia y aplica fundidos de 70 ms al principio y 1,05 s al final. El montaje reutiliza el archivo del juego sin consumir créditos adicionales. La mezcla excluye micrófono, voces del sistema, canciones personales y audio de escritorio.
- Los cortes siguen aproximadamente el pulso de este fragmento, estimado en 172 BPM a partir de sus ataques. FFmpeg codifica `public/trailer.mp4` en H.264 con píxeles YUV 4:2:0, 24 fotogramas por segundo y AAC estéreo a 48 kHz. La cabecera se guarda al inicio para facilitar el arranque. El vídeo usa los mismos recursos y licencias que la propia demo.

## Reproducción del proceso

1. Instalar las dependencias del juego. Para la captura se necesitan Python con `playwright`, su navegador Chromium, `numpy` e `imageio-ffmpeg`.
2. Ejecutar `npm run build` y dejar abierto `npm run preview` en el puerto 4173.
3. En otra terminal, ejecutar `python tools/trailer.py`. La opción `--port` cambia el puerto de la vista previa local. La carpeta ignorada `test-results/trailer/` conserva la captura original en WebM, las marcas de tiempo, el audio y la hoja de contacto `cuts.jpg`.
4. Revisar los cortes. El reloj de la grabación puede diferir del reloj del juego. Ajustar en `marks.json` únicamente los segundos del campo `marks` según el WebM. Conservar `clock` y `events` para que la mezcla se desplace junto con cada plano. La opción `--record-only` permite revisar la toma antes del montaje. Usar `python tools/trailer.py --edit-only` para montar y mezclar la última toma. La opción `--music-only` extrae solo el fragmento instrumental. El archivo `cues.json` contiene las marcas de sonido en el vídeo final.
5. Ejecutar `python tools/webm.py` para actualizar también la versión VP9 con audio Opus y repetir `npm run build` para copiar ambas versiones a la distribución estática. El reproductor solo solicita una versión, al pulsar el botón. Al cerrarlo, la radio recupera su estado anterior.

La velocidad de captura depende de la GPU, el navegador y la carga del equipo. Los 24 fotogramas por segundo corresponden al contenedor final.

## Comprobaciones de la toma incluida

Partida rápida grabada con los nuevos ataques y efectos de desintegración. Victoria en 76,2 segundos simulados, 346,6 metros recorridos, tres bajas y las tres torres activas. Las muestras de esta partida dieron 32,1 FPS de media a 1280 × 720 en Chromium 141.0.7390.37 con AMD Radeon Vega 8 y Direct3D 11, sin reintentos ni errores de navegador.

Se ajustaron las marcas de la captura original de 110,28 s observando los fotogramas de cada acción. El navegador registró 409 inicios de sonido. Los cortes seleccionados conservan 75 de ellos e incluyen las ocho muestras. En el tráiler, los enemigos estallan a los 4,62 y 9,73 s. La voz acompaña al subtítulo a los 17,50 s. La onda, el pisotón y la embestida del jefe suenan a los 20,41, 22,55 y 23,96 s.

Se inspeccionó la hoja de montaje con un fotograma de cada segundo del tráiler. FFmpeg decodificó las dos versiones completas, cada una con 672 fotogramas de vídeo y sonido estéreo a 48 kHz. No detectó intervalos negros de 450 ms o más ni silencios de medio segundo por debajo de −48 dB. Al comparar la voz original con cada mezcla decodificada en mono a 2400 Hz, ambas coincidieron a los 17,498 s con una correlación de 0,902. Falta una escucha humana.

| Archivo | Vídeo y audio | Tamaño en bytes | Media y pico |
| --- | --- | ---: | --- |
| `public/trailer.mp4` | H.264 y AAC | 20 367 611 | −15,1 dB y −1,8 dB |
| `public/trailer.webm` | VP9 y Opus | 18 216 124 | −15,1 dB y −1,5 dB |
