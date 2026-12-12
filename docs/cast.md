# Personajes de Blender

La versión de juego carga los cinco modelos locales de `public/models/cast/`. El visor solicita únicamente el personaje que se está mirando. Si no se puede abrir una malla, se conserva la variante procedural de `src/assets/actors.ts`, descrita en [Arte de Hell’s Junkyard](art.md). La partida utiliza esa misma familia de respaldo para niveles de detalle lejanos de enemigos comunes.

El diseño toma las siluetas y el color de la lámina de referencia del proyecto. Blender 5.2.2 LTS genera los cuerpos, el aparejo de once huesos y la pintura de vértices mediante el script local. Se puede ejecutar en segundo plano sin abrir Blender ni conectar el MCP. No requiere Meshy ni mapas PBR externos.

Los perfiles de rostro, brazos, torso, ropa y botas comparten vértices y normales suavizadas. Los mechones de pelo y la cresta siguen secciones curvas que se estrechan hacia la punta. Los remates planos conservan una arista definida. Las hombreras del Blindado y los altavoces del Amplificador y del Coloso forman parte de la malla de Blender.

## Regeneración

Desde la raíz del proyecto, ejecutar en PowerShell con Blender instalado en la ruta indicada o ajustar la ruta al ejecutable.

```powershell
& 'E:\blender.exe' --background --factory-startup --python-exit-code 1 --python tools/art-cast.py
npm test -- src/assets --maxWorkers=1
```

Se reemplazan solo los cinco GLB de la tabla. El emblema de la espalda, el brillo de los ojos y el reactor se acoplan después al esqueleto en `actors.ts`. La postura de reposo mantiene los brazos abajo, pies en el origen y frente a −Z. Cada personaje utiliza un árbol de huesos propio y comparte la geometría. Los pesos se interpolan en codos y rodillas. Los gestos de combate y la respiración se animan al ejecutar el juego.

Al superar los 26 m, los enemigos comunes cambian a geometría simplificada. Los índices de sus huesos se traducen por nombre al orden del esqueleto importado. A menos de 22 m vuelve la malla original.

| Modelo | Archivo | Triángulos de cuerpo | Bytes |
| --- | --- | ---: | ---: |
| El Exiliado | hero.glb | 13172 | 616172 |
| Corredor | runner.glb | 12208 | 573988 |
| Amplificador | amp.glb | 13736 | 655328 |
| Blindado | tank.glb | 12776 | 595696 |
| El Coloso | boss.glb | 14396 | 679884 |

## Comprobación

Las pruebas leen los archivos con GLTFLoader y verifican color, normales unitarias, pesos mixtos y normalizados, encuadre vertical, instancias independientes, animación y cambio de detalle. La inspección local en Chromium mediante Playwright a 1500 × 880 cubrió los cinco personajes, el frente y la espalda del protagonista y el arranque de la campaña. En una muestra de la entrada se registraron 134 llamadas de dibujo y 479690 triángulos de escena. El recuento varía con la cámara y los enemigos visibles.
