# Tratamiento de las tomas de ElevenLabs

El juego carga archivos MP3 locales de `public/fx/`. Para revisar los archivos distribuidos desde la raíz del proyecto basta ejecutar el siguiente comando con Python 3.12, NumPy e imageio-ffmpeg.

```powershell
python tools/mix-samples.py --check
```

## Preparación

### Grabación y consumo

Se usó exclusivamente texto en la sesión conectada de ElevenLabs del 12 de diciembre de 2026. Una toma de voz con `eleven_v4` y ocho tomas de `eleven_text_to_sound_v2` dieron los ocho MP3 del juego. La onda usa dos capas de origen distinto. El conector informó de 33 créditos de voz y 8⅓ por cada efecto. Total aproximado de esta pasada, 99,67 créditos. Con la música anterior suman 2799,67 de los 10 000 autorizados.

El personaje utiliza la voz de catálogo Murdock en español latino. La comprobación local con faster-whisper small reconoció «¡Que tiemble el desierto!» antes y después de la edición.

| Uso | Archivo de origen | Generación |
| --- | --- | --- |
| Frase del Coloso | `intro.source` | `4lHo5Wkd4WhoRtSaV9kz` |
| Disparo pesado | `shotgun.source` | `VUp8ArPgOkwqMzA7m91W` |
| Disparo rápido | `smg.source` | `Mlia32QMEO9KTcWPjTrs` |
| Impacto metálico | `hit.source` | `67qhq44VBT2zfBNuMsDt` |
| Explosión | `kill.source` | `mQSeBuY1TIGv2WyIVhEP` |
| Borde de la onda | `wave.source` | `a9Sj4d9S3KhGMgfW6u0C` |
| Cuerpo grave de la onda | `wave-alt.source` | `0FMYbkJ7Voo257dkURS0` |
| Embestida | `charge.source` | `xpPFR2uVbnQWwu8hZ4h7` |
| Pisotón | `slam.source` | `eyntMBVzgZV7lh3gzeRY` |

### Edición local

Las nueve tomas descargadas se conservan fuera de Git en `test-results/eleven-fx/`, con los mismos nombres y la extensión `.source`. La segunda toma de la onda se llama `wave-alt.source`. El proceso local solo utiliza el audio de esos archivos. Para volver a exportarlos desde los originales no se necesitan claves, acceso a la cuenta ni nuevas generaciones.

```powershell
python tools/mix-samples.py --inspect
python tools/mix-samples.py
```

Se pueden indicar nombres individuales, por ejemplo `python tools/mix-samples.py --inspect smg shotgun`. La inspección representa el nivel cada 5 ms. Al sustituir una toma, ajusta el inicio y el final de su ventana en `EDITS` antes de exportar. El tercer valor es la duración máxima del fundido final y el cuarto es el nivel activo objetivo. Los tres tiempos se expresan en milisegundos.

El proceso recorta el silencio, reserva el comienzo del ataque o de la consonante y suaviza la salida. Filtra las frecuencias subsónicas y limita los picos con compensación de latencia. El codificador escribe una cabecera Xing para que el decodificador pueda descartar el retardo de codificación. Cada archivo se comprueba tras la compresión, antes de sustituir el MP3 distribuido.

- Las dos muestras de disparo contienen un único impacto. La envolvente de cada una cae antes de la cola. El comprobador detecta si vuelve a aparecer un golpe fuerte.
- La onda aprovecha ambas tomas. La segunda tenía el máximo en 23 Hz. Al reproducirla 2,6 veces más rápido, el máximo queda en unos 60 Hz. Una capa tenue y ralentizada de la primera toma permite distinguir el barrido en altavoces pequeños.
- La embestida usa el tramo de aceleración de la toma original. Su punto de mayor intensidad llega unos 600 ms después del comienzo.
- En «¡Que tiemble el desierto!» se conservan la voz, el tono y el ritmo originales. Un realce de 1,6 dB en 134 Hz y de 1,3 dB en 2550 Hz aporta peso y definición. Cuatro reflexiones de la propia voz entre 39 y 146 ms crean la sensación de un escenario amplio.

## Mediciones

El inicio es el primer bloque de 1 ms cuyo nivel RMS supera el 3 % del bloque más fuerte. El nivel activo es el RMS de las ventanas de 20 ms que están a menos de 20 dB de la más fuerte. Se estima el pico verdadero a 192 kHz, cuatro veces la frecuencia de salida. Las pruebas de nivel y duración no sustituyen una escucha de la mezcla en el equipo del jugador.

Los ocho MP3 estéreo a 48 kHz suman 234 880 bytes. FFmpeg 7.1 decodificó todos los archivos y comprobó que sus últimos 10 ms quedaran por debajo de −50 dBFS.

| Toma | Duración (ms) | Inicio (ms) | Nivel activo (dBFS) | Pico (dBTP) |
| --- | ---: | ---: | ---: | ---: |
| shotgun | 312 | 0 | −15,7 | −2,3 |
| smg | 146 | 0 | −16,2 | −2,7 |
| hit | 423 | 0 | −18,8 | −2,5 |
| kill | 1103 | 0 | −15,7 | −2,5 |
| wave | 1468 | 0 | −15,2 | −7,4 |
| charge | 1116 | 5 | −15,4 | −2,6 |
| slam | 1069 | 2 | −15,1 | −2,6 |
| intro | 2258 | 29 | −14,5 | −2,6 |
