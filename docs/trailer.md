# Tráiler de Heavy Metal Madness

El montaje dura 28 segundos. Combina la llegada al desguace, el combate y la activación de torres de una partida rápida, la emisora Metal Radio, la presentación y dos fases de El Coloso y la portada con la llamada a jugar. El vídeo procede de la aplicación web local. El vuelo inicial se ajusta al pulso de la música y se tapa el control de omisión de su banda negra.

## Origen y producción

- Playwright graba la ventana de Chromium a 1280 × 720. El recorrido aprovecha los controles de teclado y ratón de `tools/playthrough.py`. Lee el estado para marcar cortes sin modificar la simulación.
- La música procede exclusivamente de `src/audio/score.ts`. Un OfflineAudioContext interpreta los instrumentos originales del juego a 148 BPM a través de un compresor y un limitador suave. La mezcla no contiene el micrófono, voces del sistema, canciones personales ni sonido de escritorio.
- FFmpeg monta los cortes por compases y codifica `public/trailer.mp4` en H.264 con píxeles YUV 4:2:0, 24 fotogramas por segundo y AAC estéreo a 48 kHz. La cabecera se guarda al inicio para facilitar el arranque. El vídeo usa los mismos recursos y licencias que la propia demo.

## Reproducción del proceso

1. Instalar las dependencias del juego. Para la captura se necesitan Python con `playwright`, su navegador Chromium e `imageio-ffmpeg`.
2. Ejecutar `npm run build` y dejar abierto `npm run preview` en el puerto 4173.
3. En otra terminal, ejecutar `python tools/trailer.py`. La opción `--port` cambia el puerto de la vista previa local. La carpeta ignorada `test-results/trailer/` conserva la captura original en WebM, las marcas de tiempo, el audio y la hoja de contacto `cuts.jpg`.
4. Revisar los cortes antes de publicar. El reloj de la grabación puede diferir del reloj del juego. Ajustar en `marks.json` los segundos de cada hito según el WebM. Se puede volver a montar con `python tools/trailer.py --edit-only` o generar solo la pista con `--music-only`. Repetir `npm run build` para copiar la versión final a la distribución estática.

5. Ejecutar `python tools/webm.py` para actualizar también la versión VP9 con audio Opus y volver a compilar. El reproductor solo solicita una versión, al pulsar el botón. Al cerrarlo, la radio recupera su estado anterior.

La velocidad de captura depende de la GPU, el navegador y la carga del equipo. Los 24 fotogramas por segundo corresponden al contenedor final. La batería sintetizada incluye ruido aleatorio y el resultado puede variar entre tomas.

## Comprobaciones de la toma incluida

Partida rápida grabada con los modelos de Blender. Victoria en 88 segundos simulados, 367,9 metros recorridos, cuatro bajas y las tres torres activas. Se registraron 33 FPS de media en las muestras de esta partida, sin reintentos ni errores de navegador. Se ajustaron las marcas observando la captura original.

FFmpeg decodificó los 672 fotogramas y la pista AAC del MP4 de 17 192 454 bytes. No detectó intervalos negros de 450 ms o más, ni silencios de medio segundo por debajo de −48 dB. La potencia media de la mezcla fue de −14,2 dB. Se inspeccionó una hoja con un fotograma de cada segundo. Falta una escucha humana. La reproducción del MP4 requiere soporte para H.264 y AAC.
