# Tráiler de Heavy Metal Madness

El montaje dura 28 segundos. Combina la llegada al desguace, el combate y la activación de torres de una partida rápida, la emisora Metal Radio, la presentación y dos fases de El Coloso y la portada con la llamada a jugar. El vídeo procede de la aplicación web local. El vuelo inicial se ajusta al pulso de la música y se tapa el control de omisión de su banda negra.

## Origen y producción

- Playwright graba la ventana de Chromium a 1280 × 720. El recorrido aprovecha los controles de teclado y ratón de `tools/playthrough.py`. Lee el estado para marcar cortes sin modificar la simulación.
- La música procede exclusivamente de [Motor de rabia](../public/music/motor-de-rabia.mp3), el tema de combate de [ElevenLabs Music](audio.md). FFmpeg recorta el intervalo de 50,32 a 78,32 segundos, baja 3 dB la ganancia y aplica fundidos de 70 ms al principio y 1,05 s al final. El montaje reutiliza el archivo del juego sin consumir créditos adicionales. La mezcla excluye micrófono, voces del sistema, canciones personales y audio de escritorio.
- Los cortes siguen aproximadamente el pulso de este fragmento, estimado en 172 BPM a partir de sus ataques. FFmpeg codifica `public/trailer.mp4` en H.264 con píxeles YUV 4:2:0, 24 fotogramas por segundo y AAC estéreo a 48 kHz. La cabecera se guarda al inicio para facilitar el arranque. El vídeo usa los mismos recursos y licencias que la propia demo.

## Reproducción del proceso

1. Instalar las dependencias del juego. Para la captura se necesitan Python con `playwright`, su navegador Chromium e `imageio-ffmpeg`.
2. Ejecutar `npm run build` y dejar abierto `npm run preview` en el puerto 4173.
3. En otra terminal, ejecutar `python tools/trailer.py`. La opción `--port` cambia el puerto de la vista previa local. La carpeta ignorada `test-results/trailer/` conserva la captura original en WebM, las marcas de tiempo, el audio y la hoja de contacto `cuts.jpg`.
4. Revisar los cortes. El reloj de la grabación puede diferir del reloj del juego. Ajustar en `marks.json` los segundos de cada hito según el WebM. Se puede volver a montar con `python tools/trailer.py --edit-only` o preparar solo la pista con `--music-only`.
5. Ejecutar `python tools/webm.py` para actualizar también la versión VP9 con audio Opus y repetir `npm run build` para copiar ambas versiones a la distribución estática. El reproductor solo solicita una versión, al pulsar el botón. Al cerrarlo, la radio recupera su estado anterior.

La velocidad de captura depende de la GPU, el navegador y la carga del equipo. Los 24 fotogramas por segundo corresponden al contenedor final.

## Comprobaciones de la toma incluida

Partida rápida grabada con los modelos suavizados de Blender, el nuevo HUD de torres y los efectos de combate. Victoria en 76,1 segundos simulados, 346,8 metros recorridos, cuatro bajas y las tres torres activas. Las muestras de esta partida dieron 33,4 FPS de media a 1280 × 720 en Chromium 141.0.7390.37 con AMD Radeon Vega 8 y Direct3D 11, sin reintentos ni errores de navegador.

Se ajustaron las marcas observando la captura original de 119,12 s y se inspeccionó la hoja de montaje con un fotograma de cada segundo del tráiler. FFmpeg decodificó las dos versiones completas, cada una con 672 fotogramas de vídeo y sonido estéreo a 48 kHz. No detectó intervalos negros de 450 ms o más ni silencios de medio segundo por debajo de −48 dB. Falta una escucha humana.

| Archivo | Vídeo y audio | Tamaño en bytes | Media y pico |
| --- | --- | ---: | --- |
| `public/trailer.mp4` | H.264 y AAC | 18 290 783 | −16,4 dB y −2,8 dB |
| `public/trailer.webm` | VP9 y Opus | 16 207 453 | −16,4 dB y −2,6 dB |
