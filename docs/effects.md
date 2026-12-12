# Efectos de combate

El destello ámbar sigue la pose del Exiliado. La estela termina en el primer obstáculo o en el objetivo confirmado por la simulación. Un impacto levanta chispas y una nube corta. Al derrotar a un Maldito, el núcleo estalla entre brasas naranjas y esquirlas cian. La descarga en el suelo se rompe en puntas para distinguirla de las ondas de ataque.

![El Amplificador al estallar](screens/fracture.jpg)

## Despiece del personaje

El evento de baja conserva la clase y la orientación aunque el último golpe también complete una torre y retire al enemigo de la simulación. El cuerpo y su sombra se ocultan en ese mismo cuadro. `src/game/fracture.ts` usa las cuatro mallas de enemigos ya cargadas desde los GLB de Blender. Si falta un modelo se usa su versión de respaldo. El despiece se prepara al construir la escena.

Los vértices conectados se agrupan en trece piezas rígidas. Se conservan el color, los perfiles y las normales de la malla. Los codos y las rodillas se separan sin estirar la ropa. Los altavoces se desprenden con las hombreras. El lanzamiento parte de la pose base orientada hacia donde miraba el personaje. Cada pieza tiene un centro de giro, una velocidad y una trayectoria propios.

Las piezas rebotan en el suelo, las rampas, las paredes, los coches, las cajas y la puerta mientras permanezca cerrada. El cálculo usa los volúmenes simplificados del mapa y una esfera por pieza. Se conserva la velocidad tangencial al rozar una pared. Algún extremo puede solaparse con el decorado. Los restos no bloquean al jugador.

Los restos de los Malditos se desvanecen en 1,21 s. El Coloso tiene una segunda detonación a los 250 ms y sus piezas desaparecen al cabo de 1,46 s. Esta secuencia avanza con el reloj de la cámara de victoria mientras la simulación está detenida.

![Segunda detonación del Coloso](screens/reactor.jpg)

**Reducir movimiento** quita los fogonazos, las estelas, la descarga del suelo y la segunda explosión. Se mantienen el aviso de baja, la separación de las piezas con impulso reducido y tres esquirlas pequeñas. La figura desaparece a los 650 ms. Cambiar el ajuste o reiniciar la partida limpia los efectos anteriores.

## Coste y comprobación

Las partículas usan cinco lotes de dibujo y menos de 2500 triángulos incluso al llenarse. Las sombras de contacto se agrupan en una llamada. Cada figura desarmada se dibuja en una sola llamada con un esqueleto independiente. Se reservan dos figuras por clase común y una para el jefe. Si coinciden tres bajas de una misma clase se recicla la más antigua. Las geometrías se comparten por clase y cada esqueleto utiliza una pequeña textura de matrices al dibujarse por primera vez. El escenario libera los recursos al salir.

`npm test -- src/game/combatFx.test.ts` comprueba la oclusión por muros, la diferencia entre impacto y baja, los triángulos rígidos, los rebotes, la limpieza al reiniciar, el modo reducido, la segunda detonación y la saturación de los lotes.

Se inspeccionaron los cuatro modelos en Chromium a 1280 × 720 y el jefe con movimiento reducido a 844 × 390. La prueba aislada usó el escenario de la demo con cada objetivo colocado cerca de la cámara y a un golpe de caer. El primer cuadro de la baja del Corredor pasó de 130 a 133 llamadas, de 294 780 a 295 216 triángulos y de 23 a 24 texturas. La segunda detonación del jefe usó 32 llamadas y 160 458 triángulos en la arena. Las cifras son muestras de cuadros individuales en un equipo de escritorio.
