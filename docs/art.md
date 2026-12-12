# Arte de Hell’s Junkyard

La lámina conceptual suministrada guio las siluetas, los tonos de cobre y las banderas. La geometría, el emblema y los materiales de la partida se construyeron para este proyecto. No se distribuye la lámina dentro del juego. No se consultaron credenciales ni se encargó generación externa para estas mallas. No hay licencias de modelos de terceros ni gasto asociado a este proceso. Three.js y sus complementos tienen licencia MIT.

## Piezas y sustitución

| Pieza | Origen y edición |
| --- | --- |
| El Exiliado, Corredor, Amplificador, Blindado y Coloso | `src/assets/actors.ts` genera cuerpos articulados con pesos rígidos, esqueleto compartido por diseño, respiración con AnimationMixer y poses controladas por la simulación. El visor usa la misma fábrica sin cargar el mapa. |
| La Boca | `node --experimental-strip-types tools/art-skull.mjs` escribe `public/models/la-boca.glb` con GLTFExporter de Three.js. Ejecutar desde la raíz con Node 22. El archivo contiene 3096 triángulos y ocupa 275784 bytes. GLTFLoader lo coloca en (0, 15, −64), de frente hacia +Z. Conservar este origen al sustituirlo para alinear ojos y horno. Si falla la carga aparece una versión simplificada. |
| Coches, rampas, graderío, escenarios, banderas y pintura | `src/assets/forge.ts` y `src/game/visualLand.ts` reúnen superficies por color de vértice. Los coches se instancian en cuatro variantes. El suelo usa ruido y rodadas en una textura de 1024² con oclusión estática aparte. |
| Reactividad, antorchas y cielo | `src/game/visual.ts` y `visualLand.ts` generan fuego y nubes en GLSL. Graves en altavoces y reactor, medios en señalización y ojos, agudos en el tamaño de las partículas. La simulación no lee estas señales. |
| Inventario técnico | `src/assets/manifest.ts` contiene la URL local de la calavera y las rutas fuente de los personajes generados. Los personajes no requieren peticiones HTTP independientes. Para cambiar sus mallas, conservar el contrato de `createActor`, los pies en Y=0 y la mirada en −Z. |

La guía visual se adaptó a una estética facetada. Los gestos de combate, caída y giro se resuelven en ejecución y no son clips GLB independientes. El cambio de detalle de enemigos ocurre al cruzar 26 m hacia afuera o 22 m hacia adentro. Los personajes y el entorno no generan texturas de red.

## Verificación

- `npm test -- src/assets/actors.test.ts` comprueba los cinco esqueletos, altura, pies, pesos, presupuesto de polígonos y cambios de detalle.
- En una prueba aislada de Playwright con Chromium headless a 1152 × 648, sin sombras dinámicas, se observaron la entrada, las dos caras del protagonista, la torre I y la arena. La primera versión dejó un hombro unido a una extremidad equivocada. Se corrigió el peso y se repitió la inspección.
- En la entrada las llamadas de dibujo bajaron de 176 a 122 y los triángulos de 390432 a 316016 tras agrupar el fuego y añadir niveles de detalle. El plano de arena sin jugador mostró 32 llamadas y 260087 triángulos. El búfer de ceniza y chispas mantiene 770 puntos. Al liberar el mundo, el renderizador informó 0 geometrías y 1 textura antes de liberar el propio renderizador.
- Estas mediciones corresponden a planos fijos de desarrollo y no certifican FPS ni calidad de producción. El inspector registró advertencias de lectura de píxeles al capturar los planos.
