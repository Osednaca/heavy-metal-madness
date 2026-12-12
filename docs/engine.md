# Cámara y partida

## Entrada

En PC, el clic de Nueva partida, Reanudar o Reintentar solicita el puntero. Al soltarlo, cambiar de aplicación o pulsar Esc se borran las teclas activas y se pausa el mundo. Si el navegador deniega el puntero, permite su uso y pulsa Reanudar. M abre la radio, J y K cambian de tema. Espacio o Intro omiten la presentación del jefe o el vuelo de entrada.

Antes de la corrección, una sola muestra horizontal de 2856 píxeles con sensibilidad 1 bastaba para reproducir un giro de casi 360° en seis pasos, incluso con el ratón ya quieto. El suavizado seguía aplicando todo el desplazamiento acumulado. El movimiento con WASD era independiente del giro.

Ahora `Controls` comprueba que el lienzo conserva el puntero y descarta muestras no finitas, de más de 512 píxeles o de más de 0,8 radianes tras aplicar la sensibilidad. Cada eje admite como máximo un radián pendiente de suavizar. El giro sostenido conserva su escala de 0,0022 radianes por píxel a sensibilidad 1, con un factor de 0,66 al apuntar. La pausa descarta el giro pendiente.

En equipos híbridos, el gesto que inicia o reanuda la partida selecciona la entrada. Con pantalla táctil, `TouchControls` captura cada contacto por separado, sin solicitar el bloqueo del cursor. El pulgar izquierdo controla una palanca analógica con un 10 % de zona muerta y activa la carrera al 86 % del recorrido. El otro pulgar puede girar la cámara al deslizar sobre el escenario o al arrastrar el botón de ataque. Si hay un tercer dedo mirando alrededor, su gesto tiene prioridad sobre el arrastre del botón.

El motor consume los toques breves una sola vez y mantiene el movimiento y el ataque mientras corresponda. Al cancelar un contacto se libera su acción. Al cambiar el tamaño de la pantalla, pausar o salir, se limpian los contactos y se desactiva la mira. La [tabla de controles](../README.md#jugar) recoge los gestos y las teclas.

## Encuadre y ciclo de vida

La cámara usa la consulta de obstrucción de Rapier compartida con la simulación. Sobre el hombro derecho el encuadre deja al Exiliado a la izquierda. En horizontal, al apuntar, el campo de visión vertical pasa de 58° a 42°. En vertical, la cámara se acerca al eje del personaje, retrocede y amplía el campo de visión para mantenerlo dentro del encuadre. El ajuste se aplica antes de consultar obstáculos, de modo que la imagen y la mira parten del mismo punto. Si el brazo de cámara se comprime contra una pared, se oculta el cuerpo cercano para que no tape la vista. La rotación breve de impacto conserva el eje central. La opción de movimiento reducido desactiva esa rotación, el impulso óptico al correr y el vuelo.

El motor consume entradas en pasos de 1/60 s, con un máximo de seis pasos por fotograma. Los eventos de cada paso se reúnen antes del dibujo. El modo bajo limita el dibujo a unos 30 FPS y reduce la resolución base. Medio y alto admiten 1 y 1,5 píxeles por píxel CSS respectivamente antes del factor de resolución. El posprocesado opcional ajusta contraste y saturación sobre el lienzo.

La vista previa usa la misma escena durante 28 segundos. Alterna panorámica, combate simulado, torre, entrada del jefe y escenario. Iniciar una partida siempre reinicia este recorrido de exhibición desde cero. Los reinicios reutilizan el renderizador. Al salir, el motor cancela el único ciclo de dibujo, retira los eventos y libera los recursos de la escena y del mundo de física.

## Comprobación local

`npm test -- src/game/engine.test.ts src/game/touch.test.ts` cubre las pulsaciones entre fotogramas, los saltos del ratón, el cambio de selección, la pérdida del puntero, la orientación de la cámara y la cancelación de contactos simultáneos. Para repetir la ruta táctil desde la portada, sigue las [pruebas de navegador](../README.md#pruebas-de-navegador).

Durante la ejecución `window.__THREE_GAME_DIAGNOSTICS__` devuelve copias independientes de los contadores del renderizador, FPS, cámara y estado jugable para las pruebas de navegador. Las instantáneas omiten toda información de la lista musical.
