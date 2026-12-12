# Arte de Hell’s Junkyard

La lámina conceptual suministrada guio las siluetas, los tonos de cobre y las banderas. La geometría, el emblema y los materiales de la partida se construyeron para este proyecto. La lámina queda fuera de la distribución. Three.js y sus complementos tienen licencia MIT.

La versión final usa los [personajes](cast.md), la calavera y los [coches](wreck.md) de Blender. La tabla también describe las variantes procedurales que sirvieron de prototipo y se conservan como respaldo.

![La Boca y sus altavoces](screens/boca.jpg)

## Piezas y sustitución

| Pieza | Origen y edición |
| --- | --- |
| El Exiliado, Corredor, Amplificador, Blindado y Coloso | `src/assets/actors.ts` genera cuerpos articulados con pesos rígidos, esqueleto compartido por diseño, respiración con AnimationMixer y poses controladas por la simulación. El visor usa la misma fábrica sin cargar el mapa. |
| La Boca | `tools/art-skull.py` genera en Blender las órbitas excavadas, colmillos, remaches y cuernos estriados de `public/models/la-boca.glb`. La malla de 12 404 triángulos ocupa 314 344 bytes y usa un material. GLTFLoader la coloca en (0, 15, −64), de frente hacia +Z. Conservar este origen al sustituirla para alinear ojos y horno. Si falla la carga aparece una versión simplificada. |
| Coches, rampas, graderío, escenarios, banderas y pintura | `src/assets/forge.ts` y `src/game/visualLand.ts` agrupan las superficies por color de vértice. El perfil de los altavoces mantiene unidos el aro, la suspensión, el cono y el guardapolvo. El terreno combina arena de 1024² con una segunda textura fija de rodadas y sombras de apoyo. Las crestas del cañón comparten una malla sin sombras dinámicas. |
| Reactividad, antorchas y cielo | `src/game/visual.ts` y `visualLand.ts` generan fuego y nubes en GLSL. Graves en altavoces y reactor, medios en señalización y ojos, agudos en el tamaño de las partículas. La simulación no lee estas señales. |
| Inventario técnico | `src/assets/manifest.ts` contiene las URL relativas de los GLB de la calavera, el coche y los personajes. Para cambiar las mallas, conservar el contrato de `createActor`, los pies en Y=0 y la mirada en −Z. |

Para regenerar la calavera desde la raíz del proyecto en PowerShell con Blender 5.2.2 LTS

```powershell
& 'E:\blender.exe' --background --factory-startup --python-exit-code 1 --python tools/art-skull.py
```

Las superficies curvas emplean normales suavizadas y colores de vértice para marcar los huecos y el desgaste. Los gestos de combate, caída y giro se resuelven en ejecución y no son clips GLB independientes. Los personajes y el entorno no generan texturas de red.

## Verificación

- `npm test -- src/assets/actors.test.ts` comprueba los cinco esqueletos, altura, pies, pesos, presupuesto de polígonos y cambios de detalle.
- En una prueba aislada de Playwright con Chromium headless a 1152 × 648, sin sombras dinámicas, se observaron la entrada, las dos caras del protagonista, la torre I y la arena. La primera versión dejó un hombro unido a una extremidad equivocada. Se corrigió el peso y se repitió la inspección.
- Con la cámara en (0, 2, 58), sin personajes ni sombras dinámicas, la entrada pasó de 297 571 triángulos y 43 llamadas a 226 063 y 49. Desde (6, 1.3, 50), junto a los coches, pasó de 212 354 triángulos y 15 llamadas a 245 878 y 17. El plano de La Boca mostró 131 458 triángulos y 18 llamadas. Las cinco vistas inspeccionadas mantuvieron ocho texturas. Las medidas incluyen los cambios simultáneos de señalización.
- Estas mediciones corresponden a planos fijos de desarrollo y no certifican FPS ni calidad de producción. El inspector registró advertencias de lectura de píxeles al capturar los planos.
