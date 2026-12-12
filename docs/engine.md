# Cámara y partida

En PC, el clic de Nueva partida, Reanudar o Reintentar solicita el puntero. Al soltarlo, cambiar de aplicación o pulsar Esc se borran las teclas activas y se pausa el mundo. Si el navegador deniega el puntero, permite su uso y pulsa Reanudar. M abre la radio, J y K cambian de tema. Espacio o Intro omiten la presentación del jefe o el vuelo de entrada.

La cámara usa la consulta de obstrucción de Rapier compartida con la simulación. Sobre el hombro derecho el encuadre deja al Exiliado a la izquierda. Al mantener el botón derecho el campo de visión vertical pasa de 58° a 42°. Si el brazo de cámara se comprime contra una pared, se oculta el cuerpo cercano para que no tape la vista. La rotación breve de impacto conserva el eje central. La opción de movimiento reducido desactiva esa rotación, el impulso óptico al correr y el vuelo.

El motor consume entradas en pasos de 1/60 s, con un máximo de seis pasos por fotograma. Los eventos de cada paso se reúnen antes del dibujo. El modo bajo limita el dibujo a unos 30 FPS y reduce la resolución base. Medio y alto admiten 1 y 1,5 píxeles por píxel CSS respectivamente antes del factor de resolución. El posprocesado opcional ajusta contraste y saturación sobre el lienzo.

La vista previa usa la misma escena durante 28 segundos. Alterna panorámica, combate simulado, torre, entrada del jefe y escenario. Iniciar una partida siempre reinicia este recorrido de exhibición desde cero. Los reinicios reutilizan el renderizador. Al salir, el motor cancela el único ciclo de dibujo, retira los eventos y libera los recursos de la escena y del mundo de física.

## Comprobación local

`npm test -- src/game/engine.test.ts` verifica pulsaciones entre fotogramas, cambio de selección, tres pérdidas de foco, limpieza de eventos y orientación de la cámara. Durante la ejecución `window.__THREE_GAME_DIAGNOSTICS__` devuelve copias independientes de los contadores del renderizador, FPS, cámara y estado jugable para las pruebas de navegador. Las instantáneas omiten toda información de la lista musical.
