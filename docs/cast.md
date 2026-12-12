# Personajes de Blender

La versión de juego carga los cinco modelos locales de `public/models/cast/`. El visor solicita únicamente el personaje que se está mirando. Si no se puede abrir una malla, se conserva la variante procedural de `src/assets/actors.ts`, descrita en [Arte de Hell’s Junkyard](art.md). La partida utiliza esa misma familia de respaldo para niveles de detalle lejanos de enemigos comunes.

El diseño toma las siluetas y el color de la lámina de referencia del proyecto. Los cuerpos, el aparejo de once huesos y la pintura de vértices se generaron de forma reproducible en Blender 5.2.2 LTS mediante el script local. Ningún GLB de Meshy interviene en este proceso. Los modelos usan materiales de color interpolado, iluminación de Three.js y sombreado facetado. No incluyen mapas PBR externos.

## Regeneración

Desde la raíz del proyecto, ejecutar en PowerShell con Blender instalado en la ruta indicada o ajustar la ruta al ejecutable.

```powershell
& 'E:\blender.exe' --background --factory-startup --python-exit-code 1 --python tools/art-cast.py
npm test -- src/assets --maxWorkers=1
```

Se reemplazan solo los cinco GLB de la tabla. Los accesorios distintivos, el emblema de la espalda, el brillo de los ojos y el reactor se acoplan después al esqueleto en `actors.ts`. La postura de reposo mantiene los brazos abajo, pies en el origen y frente a −Z. Cada personaje utiliza un árbol de huesos propio y comparte la geometría. Las articulaciones de pesos rígidos, los gestos de combate y la respiración con AnimationMixer se animan al ejecutar el juego. Los GLB contienen el aparejo en reposo, sin desplazamiento de raíz ni clips horneados.

| Modelo | Archivo | Triángulos de cuerpo | Bytes |
| --- | --- | ---: | ---: |
| El Exiliado | hero.glb | 7488 | 644572 |
| Corredor | runner.glb | 6760 | 567824 |
| Amplificador | amp.glb | 6760 | 567820 |
| Blindado | tank.glb | 6760 | 567820 |
| El Coloso | boss.glb | 7592 | 653932 |

## Comprobación

Las pruebas leen los archivos con el parser real de GLTFLoader y verifican color, articulaciones, encuadre vertical, instancias independientes y animación. La inspección aislada en Chromium headless mediante Playwright a 1152 × 648 cubrió entrada, frente y espalda del protagonista, torre I y arena del jefe junto a los coches nuevos. En la vista inicial se registraron 137 llamadas de dibujo y 364540 triángulos de escena, sin sombras dinámicas. Tras liberar el mundo quedaron 0 geometrías y 1 textura informadas por el renderizador. La captura de evaluación precedió los ajustes de boca y ojos del Exiliado y las costillas del reactor. Son medidas de una escena local, no una prueba de rendimiento sostenido.
