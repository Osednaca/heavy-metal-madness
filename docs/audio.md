# Metal Radio

## Banco de sonido

Audio original sintetizado en el navegador sin muestras externas, cuentas ni claves.
Las fuentes forman parte del código del proyecto. La voz nativa, si existe, permanece en el dispositivo. Se usó la ruta local prevista en Astra por el alcance de la autorización. No se inspeccionaron credenciales ni se generaron trabajos de pago. Guía consultada `threejs-audio-generator/SKILL.md` y referencia `references/audio-workflows.md`.

| Grupo | Fuente en src/audio | Señal | Duración y repetición |
| --- | --- | --- | --- |
| Música | score.ts | Guitarras distorsionadas, bajo, voz instrumental y batería sintetizados en PCM mono a 32 kHz, doblaje estéreo | 8 compases de 4/4 en mi menor a 148 BPM, 12,97 s por vuelta |
| Ambiente | effects.ts | Viento filtrado con oscilador lento | Ruido PCM de 2 s en bucle mientras se juega |
| Interfaz | effects.ts | click, confirm, back | 90–220 ms por gesto |
| Movimiento | effects.ts | step, jump, dodge y arrastre ocasional de cadenas | 140–500 ms por acción |
| Combate | effects.ts | knife, shotgun, smg, reload, hit, hurt, kill, wave, slam | 160–1150 ms por evento |
| Escenario | effects.ts | pickup, tower, intro, phase, victory, defeat, rugido y público | Hasta 4,38 s por evento |
| Voz | effects.ts | «¡Que tiemble el desierto!» con voz local española del sistema o tren de pulsos y filtros de formantes | Una vez por intro, unos 2 s |

`pattern` define las cinco variaciones del motivo y `synth` genera el banco bajo demanda. El secuenciador conserva el pulso al cambiar de sección. Para sustituir una muestra, devolver su AudioBuffer desde el banco de `Score`. Para usar una locución propia, reemplazar `announce` conectando la fuente al bus `voice`. Las voces del sistema usan sus propios dispositivos de salida y reciben los valores de volumen general y voz al hablar.

## Integración

`audio.unlock()` activa un solo AudioContext con el primer gesto. El volumen general y las tres mezclas se guardan en localStorage. La radio se abre con M, cambia de pista con J y K y se cierra con M o Escape. Al abrirla, la música continúa. Cambiar de pestaña suspende el contexto y pausa el elemento local. Volver conserva la posición. Si el navegador impide reproducir, el botón de reproducción permite reintentar.

Una lista de archivos sustituye el secuenciador, incluso en el jefe. Los nombres se insertan con textContent. El único elemento HTMLAudioElement lee URL de tipo blob locales y las libera al eliminar o salir. La selección vive en memoria. Una pista inválida se marca, se salta y se detiene la lista si no quedan candidatas. La repetición afecta al final natural. Los botones de pista siguen disponibles.

El analizador toma la música antes del control de volumen. Efectos y voz quedan fuera. FFT de 2048 puntos con bandas de 35–200, 200–2400 y 2400–12500 Hz. Usa media exponencial, envolventes de 40 y 190 ms e intervalo mínimo de 200 ms entre picos. Estima energía y no identifica golpes de batería de forma exacta. La reacción visual se puede reducir o desactivar sin afectar a la simulación.

## Pruebas locales

- `npm test -- src/audio/audio.test.ts` pasó 7 pruebas de bandas sintéticas a tres frecuencias de muestreo, lista, descarte, modos de avance y bucles.
- Con `npm run dev` activo, ejecutar `python src/audio/verify.py --port 5173` ajustando el puerto si cambia. Requiere Playwright de Python con Chromium e imageio-ffmpeg. La prueba genera tonos en memoria. En Chromium 141.0.7390.37 se reprodujeron WAV, MP3, OGG y FLAC. Pasaron el aislamiento del analizador, los ficheros dañados, la continuidad al jefe, la pausa, la vuelta a la banda original y la comprobación de red tras la selección sin peticiones externas. El diálogo se verificó a 320, 390 y 1440 px de ancho.
- Pendientes la escucha humana de la mezcla y los empalmes, la inteligibilidad del respaldo robótico y la compatibilidad en otros navegadores. La disponibilidad de voces locales y de códecs varía según el sistema.
