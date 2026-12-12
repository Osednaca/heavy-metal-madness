# Reglas de Hell’s Junkyard

El Exiliado toca un concierto imposible. Al encender las tres torres, abre la arena del Coloso. Cada encuentro permite elegir entre perseguir bajas, gastar munición para ganar espacio o esquivar y reservarla. Las bajas y el tiempo se cuentan al final. La música acompaña sin modificar las reglas. Reintentar devuelve al último punto de control con salud y reservas completas.

## Dos formas de jugar

En campaña, sigue la flecha hasta la torre más cercana o elige otra. Entra en el círculo de 6 m para iniciar la defensa automáticamente. También puedes pulsar E hasta a 8 m. En Fundición sube por la rampa. El círculo se amplía a 16 m al empezar la defensa. Quédate dentro hasta llenar la barra. Salir pone la cuenta en pausa y los enemigos siguen activos. El progreso se conserva al volver.

La primera torre que elijas tarda como máximo 30 segundos dentro de la zona, la segunda 40 y la última 50. Sobrevivir basta. Cada baja mientras estás dentro resta 3 segundos y devuelve 4 de salud. Al comenzar y cada 15 segundos recuperas hasta 24 de salud y se reponen las reservas mínimas y los suministros próximos. Los refuerzos llegan cada 6 segundos en la primera torre y cada 5 en las siguientes. En la última pueden venir en parejas. Se suspende su llegada si ya hay tres enemigos activos cerca.

Al llenar la barra, los refuerzos se retiran, recuperas la salud y queda guardado el avance de esa partida. Si caes en la siguiente torre deberás reiniciar su defensa. Con las tres torres activas se abre la puerta de la calavera. Crúzala para enfrentarte al Coloso y guardar el punto de control de la arena.

En la partida rápida, E activa la torre al instante y atrae refuerzos. El punto de control está a la entrada de la arena.

## Recorrido

Las flechas pintadas en el suelo y la brújula siguen una ruta que rodea los coches y aprovecha las rampas. El cian señala el camino hacia la torre recomendada y el ámbar guía hasta la puerta. Las marcas desaparecen cerca del destino y durante la defensa.

Desde el sur, un Corredor enseña a reconocer la embestida. El eje del escenario queda visible entre dos filas de coches. Al oeste hay dos pasos entre los motores hacia I, con un atajo norte. Al este, dos rampas flanquean la plataforma de II. Caer al oeste desde ella permite volver rápidamente al cruce. Al noroeste esperan tres clases de enemigos en III. Los suministros recompensan los desvíos. Cada activación enciende parte del escenario y atrae refuerzos. La puerta al norte requiere las tres marcas en cualquier orden. El Coloso primero pisa y genera ondas, luego embiste y dispara pulsos. Esquivar al final del aviso da más tiempo para contraatacar durante la recuperación.

Un solo jugador, sin red, progresión persistente ni dificultad adaptativa. La interfaz y el audio consumen el estado y los eventos de la simulación. La cámara y el personaje consultan la misma geometría para que asomarse por una esquina tenga un coste.

## Simulación y verificación

`src/game/simulation.ts` aplica entradas a 60 Hz. `WEAPONS` y `FOES` reúnen los valores de combate. El sprint alcanza 7,6 m/s. La esquiva recorre hasta 4,2 m y protege durante 0,42 s. El Coloso entra en su segunda fase al 50 % de vida. Los eventos se consumen después de cada paso.

Rapier calcula el movimiento de una cápsula cinemática con 0,37 m de radio. Hay 26 bloques, un suelo, tres torres, la cápsula y una puerta extra hasta la última activación. No hay cuerpos dinámicos, sensores ni CCD. El controlador barre la cápsula y respeta las rampas. La cámara barre una esfera de 16 cm. Para confirmar un impacto deben existir líneas de visión desde la cámara y desde el personaje. El grafo de navegación de 2 m usa A* por altura y obstáculos, con separación local entre enemigos.

`npm test -- src/game/simulation.test.ts` prueba las seis permutaciones con guardias aislados, ambas rampas, la colisión de la puerta, la cámara, la cobertura, el grafo, el inventario, los ataques y tres reinicios. Las pruebas de partida rápida (I, III, II) y campaña (III, I, II) usan entradas normales con los guardias activos hasta vencer al Coloso. Se verifican el inicio automático sin pulsar E, la alternativa manual, los tiempos de carga, la bonificación por baja, la pausa por distancia, la apertura y el regreso a la última torre tras una derrota. La duración de estas rutas automáticas no mide la de una primera partida humana.

Con la demo servida en `http://127.0.0.1:4173/`, ejecuta `python tools/tower_run.py` con Playwright y Chromium instalados. La prueba usa teclado y ratón, llega sin pulsar E a la torre I, captura la barra en `docs/screens/defense.jpg` y comprueba el aviso 1/3 y la indicación hacia el Foso. Añade `--full` para seguir por las torres III y II. Comprueba que la puerta siga cerrada en 2/3 y que el panel indique cómo cruzarla en 3/3. Termina tras pasar bajo la calavera y ver la presentación del Coloso, antes del combate. Usa `--url` si la demo está en otro puerto.
