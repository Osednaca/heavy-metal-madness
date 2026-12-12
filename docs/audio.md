# Metal Radio

## Temas originales

Tres instrumentales producidos con ElevenLabs Music se sirven como MP3 locales. Los archivos suman 8,46 MB y duran 5 min 50 s en conjunto. La aplicación solo solicita la pista en uso tras un gesto. El navegador del jugador no necesita una cuenta, clave ni conexión al proveedor.

| Tema | Ruta en public/music | Duración | Escena |
| --- | --- | --- | --- |
| Acero y ceniza | acero-y-ceniza.mp3 | 2 min | Portada, exploración y victoria |
| Motor de rabia | motor-de-rabia.mp3 | 2 min | Combate |
| El Coloso | el-coloso.mp3 | 1 min 50 s | Jefe |

### Sesión de producción

El 12 de diciembre de 2026 se pidieron tres instrumentales de dos minutos por texto al modelo `eleven_music_v2`. Se descargaron los MP3 estéreo a 48 kHz y 192 kb/s del conector de ElevenLabs Music. Los tiempos de la tabla son los obtenidos. La sesión consumió 900 créditos por tema, 2700 en total. No se enviaron grabaciones ni imágenes.

- **Acero y ceniza** · `UziPNK4PrIuyCfGQqwfl`. La referencia fue un himno de metal con dos guitarras que se responden en terceras.
- **Motor de rabia** · `IrizDJ5c5H28LS7Mcbum`. Se pidió un galope de thrash, cortes de la banda y bajo con púa al frente.
- **El Coloso** · `PWe5J0sj8JiTl0N2ASdo`. La dirección fue un riff grave y lento, toms profundos y ráfagas a doble tiempo.

## Reproducción

Pulsa M para abrir la radio. **Seguir la partida** selecciona el tema al cambiar de escena. Espera doce segundos al salir del combate por si vuelves a luchar. Entra en el tema del jefe sin esa espera. Los temas se encadenan al terminar. Elegir un título, usar J/K, repetir o activar el modo aleatorio desactiva el seguimiento hasta que vuelvas a marcarlo.

El catálogo de archivos vive en `src/audio/score.ts`. Para cambiar una grabación, conserva su nombre o actualiza el catálogo y vuelve a compilar. Si una canción no se puede leer, se marca y se pasa a la siguiente. Si fallan todas, aparece un aviso y se detiene la música.

## Integración y privacidad

`audio.unlock()` crea un solo AudioContext. Un elemento HTMLAudioElement comparte las pistas de la aplicación y los archivos privados. El cambio de canción atenúa la salida durante 160 ms antes de cambiar la fuente. Las posiciones se guardan en memoria. Al cambiar de pestaña, se suspende el contexto y se pausa el elemento. Si el navegador impide reproducir, se puede reintentar desde la radio.

La lista privada tiene prioridad incluso al llegar al jefe. Los nombres se insertan con textContent y las URL blob se revocan al quitar archivos o cerrar la página. Solo se guardan en localStorage los niveles de volumen general, música, efectos y voz.

El analizador recibe la música antes del volumen y por separado de los efectos y la voz. Usa FFT de 2048 puntos, bandas de 35–200, 200–2400 y 2400–12500 Hz y envolventes de 40 y 190 ms. El intervalo mínimo entre picos es de 200 ms. La intensidad visual es ajustable y no cambia la simulación.

Los efectos de interfaz, combate, ambiente y movimiento se sintetizan en `src/audio/effects.ts`. El anuncio del jefe usa una voz española local del sistema cuando está disponible o un respaldo por formantes. Ambos respetan los volúmenes de voz y general.

## Verificación

- `npm test -- src/audio` cubre las rutas de los tres temas, sus cambios, la selección manual, la lista y las bandas de frecuencia.
- `python src/audio/verify.py --port 5173` con Vite de desarrollo, Playwright para Python, Chromium e imageio-ffmpeg. En Chromium 141 se reprodujeron los tres MP3 de la aplicación y los tonos de prueba WAV, MP3, OGG y FLAC. Se comprobó el volumen de música, la pausa, el aislamiento de efectos, el retorno desde una lista privada, el manejo de pistas dañadas, el fallo de todos los temas originales y la ausencia de envíos de nombres o contenido privado. Se revisó el ancho del diálogo a 320, 390 y 1440 px.
- Se verificó el primer clic de sonido en la portada y el avance del reproductor a 390 px. Queda pendiente la escucha humana y la comprobación en dispositivos físicos.
