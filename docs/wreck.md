# Los coches del desguace

Modelo original construido por script en Blender 5.2.2 LTS. Los neumáticos tienen hombros curvos y pasos de rueda continuos. Se biselan los paneles grandes y se suavizan las normales hasta unos 57°. La pintura usa colores por vértice y un mapa de arañazos y óxido de 256 × 256 generado en el navegador con semilla fija. Este recurso no incluye geometría ni texturas de proveedores.

![Detalle del nuevo muro de coches](screens/detail.jpg)

[Ver la primera versión para comparar](screens/wreck.png)

## Regeneración

Desde la raíz del proyecto, con el directorio `public/models` disponible, ejecutar en PowerShell

```powershell
& 'E:\blender.exe' --background --factory-startup --python-exit-code 1 --python tools/art-car.py
```

El script parte de una escena vacía en un proceso aislado. Sobrescribe `public/models/wreck.glb`. Para sustituir este modelo hay que conservar el eje longitudinal X, el origen a ras de suelo y la escala aproximada de 4,27 m de largo, 2 m de ancho y 1,39 m de alto. El archivo contiene dos mallas estáticas con UV, colores de vértice y un material compartido.

| Malla | Triángulos | Uso |
| --- | ---: | --- |
| `wreck_near` | 4312 | Primer plano |
| `wreck_far` | 488 | A partir de 17 m del centro de cada tramo, con 13 % de histéresis. Mantiene los radios de las ruedas, los pilares de ventanilla y los faros |
| `forge-car` | 878 | Respaldo local generado con Three.js si el GLB falta o es ilegible |

## Comprobación

El GLB mide 330 452 bytes. Se verificó con Chromium y Playwright que el entorno carga diez tramos de instancias y cambia de resolución según la cámara. Al sustituir la respuesta de `wreck.glb` por datos inválidos se mantuvieron los diez tramos con la malla de respaldo. Los colisionadores de Rapier se generan por separado a partir del mapa y conservan las mismas dimensiones en ambos casos.
