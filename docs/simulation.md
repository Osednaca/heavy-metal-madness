# Reglas de Hell’s Junkyard

El Exiliado toca un concierto imposible. Al encender las tres torres, abre la arena del Coloso. Cada encuentro permite elegir entre perseguir bajas, gastar munición para ganar espacio o esquivar y reservarla. Las bajas y el tiempo se cuentan al final. La música acompaña sin modificar las reglas. Una caída devuelve a la entrada del desguace o al umbral de la arena, con salud y reservas completas.

## Recorrido

Desde el sur, un Corredor enseña a reconocer la embestida. El eje del escenario queda visible entre dos filas de coches. Al oeste hay dos pasos entre los motores hacia I, con un atajo norte. Al este, dos rampas flanquean la plataforma de II. Caer al oeste desde ella permite volver rápidamente al cruce. Al noroeste esperan tres clases de enemigos en III. Los suministros recompensan los desvíos. Cada activación enciende parte del escenario y atrae refuerzos. La puerta al norte requiere las tres marcas en cualquier orden. El Coloso primero pisa y genera ondas, luego embiste y dispara pulsos. Esquivar al final del aviso da más tiempo para contraatacar durante la recuperación.

Un solo jugador, sin red, progresión persistente ni dificultad adaptativa. La interfaz y el audio consumen el estado y los eventos de la simulación. La cámara y el personaje consultan la misma geometría para que asomarse por una esquina tenga un coste.

## Simulación y verificación

`src/game/simulation.ts` aplica entradas a 60 Hz. `WEAPONS` y `FOES` reúnen los valores de combate. El sprint alcanza 7,6 m/s. La esquiva recorre hasta 4,2 m y protege durante 0,42 s. El Coloso entra en su segunda fase al 50 % de vida. Los eventos se consumen después de cada paso.

Rapier calcula el movimiento de una cápsula cinemática con 0,37 m de radio. Hay 26 bloques, un suelo, tres torres, la cápsula y una puerta extra hasta la última activación. No hay cuerpos dinámicos, sensores ni CCD. El controlador barre la cápsula y respeta las rampas. La cámara barre una esfera de 16 cm. Para confirmar un impacto deben existir líneas de visión desde la cámara y desde el personaje. El grafo de navegación de 2 m usa A* por altura y obstáculos, con separación local entre enemigos.

`npm test -- src/game/simulation.test.ts` prueba las seis permutaciones con guardias aislados, ambas rampas, la colisión de la puerta, la cámara, la cobertura, el grafo, el inventario, los ataques y tres reinicios. La partida automatizada de I a III a II usa exclusivamente entradas normales, con los guardias activos. Es una ruta rápida, sin exploración. Su duración no mide la de una primera partida humana.
