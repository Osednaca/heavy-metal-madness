# Ataques del Coloso y los Malditos

[Pulso triple](screens/pulse.jpg) · [Aviso de embestida](screens/charge-mark.jpg) · [Carga frontal](screens/charge.jpg) · [Pisotón](screens/slam.jpg)

## Dirección y presupuesto

La amenaza debe leerse desde la cámara al hombro, con el cielo naranja y el horno de fondo. La onda necesita una cresta clara con borde oscuro y una falda roja, la pisada delimita una zona y la embestida traza dos carriles con puntas de flecha. La arena y las brasas quedan detrás del frente para que se vea dónde saltar. El tono marfil marca el borde activo y el rojo identifica peligro. El cian sigue reservado a las otras señales de juego.

Los cuerpos siguen usando los cinco GLB de Blender. El esqueleto ya presente permite separar la preparación de hombros, brazos y torso de cada ataque. La señal del suelo y las estelas se generan sobre las coordenadas de la simulación. Se presupuestan tres llamadas de dibujo para todo el conjunto, sin nuevas luces, sombras, texturas ni posprocesado. Se mantiene la cámara del juego. Con movimiento reducido se recortan primero partículas, estelas y oscilaciones secundarias.

## Lectura en partida

- El Amplificador y el Coloso abren los brazos antes de emitir la onda. La cresta quebrada avanza en el radio real de cada pulso y su pie alcanza los 48 cm de margen exterior. El velo naranja y las brasas se levantan por detrás. Los tres pulsos de la segunda fase aparecen uno por uno.
- El Corredor y el Coloso bajan un hombro y se preparan para la embestida. Las flechas siguen su dirección. El extremo redondeado incluye el alcance de contacto y la trayectoria se acorta en los obstáculos. Durante la carrera, el arrastre de los hombros y la arena se abren hacia los lados. Las cuatro salidas del Coloso expulsan fuego a partir de la segunda fase.
- El Blindado y el Coloso levantan los brazos antes de golpear el suelo. El borde delimita el área de la pisada, de 4,5 o 7 m de radio respectivamente. El dibujo interior crece durante la preparación. La cortina de polvo al caer dura 350 ms.
- Las señales marcan el alcance geométrico. Las colisiones y la cobertura siguen a cargo de la simulación. El renderizador no recalcula la visibilidad del jugador desde cada punto de una onda.

## Verificación

Las pruebas de `src/game/attackFx.test.ts` cubren el frente de los pulsos, la orientación y límite de la carrera, la altura del terreno, el reinicio y el cambio de fase de los escapes.

`python tools/attacks.py --url http://127.0.0.1:5261/ --prefix normal` requiere Vite de desarrollo y Chromium con Playwright. Cambia el puerto al que use Vite. Repite con `--reduced --prefix reduced` para comprobar la variante de movimiento reducido. El script crea una escena aparte y elige la fase, la distancia y el turno del jefe para llegar mediante pasos de simulación a nueve instantes concretos. Guarda los encuadres en `test-results/attacks/`. Se comprueba la escena sin la interfaz y sin sombras dinámicas.

En la primera inspección de la arena se veían tres aros planos, sin estelas al embestir. Las capturas posteriores muestran el borde elevado, las chispas tras la onda y los chorros de los hombros durante el avance. La versión reducida conserva los límites del aviso y los pulsos.

| Escena | Llamadas | Triángulos | Geometrías | Texturas |
| --- | ---: | ---: | ---: | ---: |
| Triple pulso inicial, 1280 × 720 | 38 | 161 801 | 35 | 6 |
| Triple pulso actualizado, 1280 × 720 | 33 | 166 283 | 30 | 6 |
| Embestida frontal, 1280 × 720 | 33 | 161 629 | 30 | 6 |
| Triple pulso reducido, 844 × 390 | 32 | 164 429 | 29 | 6 |
| Embestida frontal reducida, 844 × 390 | 32 | 161 365 | 29 | 6 |

Medidas de Chromium en un equipo de escritorio. El recuento abarca la escena de cada plano. La primera inspección provocó errores en el temporizador de la radio al reemplazar la portada. Se aisló la prueba en un documento vacío y se repitieron las dos secuencias con los últimos ajustes de la flecha, las llamas y la pose. Los 18 fotogramas de comprobación terminaron sin errores. Para las mediciones de FPS, consulta el [informe de verificación](verification.md).
