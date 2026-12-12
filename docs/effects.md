# Efectos de combate

El Exiliado y los Malditos deben seguir siendo legibles en movimiento. El destello ámbar nace en la pose animada del personaje. La estela termina al primer obstáculo o en el objetivo confirmado por la simulación. El impacto levanta chispas cálidas y una nube corta. La baja se reconoce por el anillo cian, los fragmentos de metal y mezclilla que giran y el polvo que queda tras la caída. Las señales de peligro y de defensa conservan sus propias formas y colores.

Los efectos se construyen a partir de mallas instanciadas y el halo radial ya cargado. Comparten cinco lotes de dibujo como máximo entre chispas y estelas, resplandor, polvo, fragmentos y ondas. Los fragmentos usan la luz existente del escenario. El resto usa materiales sin iluminación. El presupuesto añadido es de menos de 2500 triángulos y cinco llamadas por cuadro, sin texturas adicionales, luces, sombras ni posprocesado. Los lotes se ocultan al vaciarse y se liberan junto con el mundo.

La opción de movimiento reducido elimina el fogonazo, la estela y los resplandores. También atenúa la reacción luminosa del enemigo y acorta la expansión del anillo. Se conservan el marcador de impacto, el aviso de baja y tres fragmentos. Al cambiar la opción o reiniciar la partida se descartan los efectos anteriores.

## Comprobación

[Destello e impacto](screens/impact.jpg) · [Anillo y fragmentos al caer](screens/drop.jpg)

Ejecuta `npm test -- src/game/combatFx.test.ts` para comprobar la oclusión por muros, la diferencia entre impacto y baja, el modo reducido y los límites de los lotes. Para revisar el resultado en pantalla, avanza unos pasos desde el inicio de una partida rápida y dispara al primer Maldito con la escopeta. La primera imagen debe mostrar el fogonazo junto a la mano. El anillo dura 480 ms y los últimos fragmentos desaparecen antes de un segundo.

En Chromium 141 a 1280 × 720, la primera baja añadió 5 llamadas de dibujo y 439 triángulos. Con movimiento reducido a 844 × 390 añadió 4 llamadas y 139 triángulos. Ambas pruebas mantuvieron las 23 texturas del escenario y volvieron al número inicial de llamadas al desaparecer los efectos. Las dos resoluciones se probaron en el mismo equipo de escritorio.
