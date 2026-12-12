# Heavy Metal Madness

Demo para un jugador de Navium. En Hell’s Junkyard, El Exiliado tiene que activar tres torres y cruzar la puerta de la calavera para enfrentarse a El Coloso.

![Portada](docs/screens/cover.jpg)

## Jugar

Abre la URL del servidor en un PC con ratón, teclado, WebGL 2 y aceleración gráfica. En móvil están disponibles el tráiler, los personajes y Metal Radio. Si el navegador bloquea el puntero, permite su captura y pulsa **Reanudar**.

- **Nueva partida** inicia la campaña. Pulsa E junto a cada torre y permanece a menos de 16 metros para defenderla. Cada torre tiene ocho oleadas de 21 segundos con suministros renovables. El juego guarda un punto de control al completarla y otro al entrar en la arena, solo durante la partida.
- **Partida rápida** conserva el mapa, el combate, los enemigos y las dos fases del jefe. La interacción activa las torres de inmediato.
- **Metal Radio** reproduce la música original o una lista de archivos del equipo. Los archivos y sus nombres permanecen en la sesión del navegador. La página solo recuerda los ajustes. El volumen de música se controla por separado de efectos y voz.
- **Ajustes** permite regular la sensibilidad, los gráficos y la intensidad del escenario musical. El valor mínimo de Metal Sync desactiva la respuesta.

| Acción | Control |
| --- | --- |
| Moverse, correr y mirar | WASD, Mayús y ratón |
| Saltar, esquivar, activar | Espacio, Ctrl y E |
| Acción principal, apuntar | Botones izquierdo y derecho |
| Cambiar selección, recargar | 1, 2, 3 o rueda y R |
| Radio, pista anterior y siguiente | M, J y K |
| Pausa y liberar el cursor | Esc |
| Omitir presentación | Espacio o Intro |

## Desarrollo y distribución

Se probó con Node.js 22.22.3 y npm 10.9.8. Desde la raíz del proyecto se pueden ejecutar los siguientes comandos.

```sh
npm ci
npm run dev
npm run typecheck
npm test
npm run build
npm run preview -- --port 4173
```

El servidor de desarrollo y la vista previa escuchan en la interfaz local. La build de Vite utiliza rutas relativas. Para un hosting estático, sirve **el contenido de dist** bajo la ruta que elijas con index.html como documento inicial, módulos JavaScript, archivos GLB y vídeo MP4. No abras index.html desde el sistema de archivos. Para una base específica puedes usar `npm run build -- --base=/mi-demo/`. Los scripts de creación de arte y las pruebas de navegador son opcionales para servir la demo.

## Pruebas de navegador

Usamos Python 3.12, Playwright 1.56 con su Chromium e imageio-ffmpeg. Con el preview en el puerto 4173, ejecutar cada prueba por separado para reducir la competencia por GPU.

```sh
python tools/verify.py
python tools/playthrough.py
python tools/profile.py
python tools/deployment.py
```

`verify.py` revisa la portada, el visor, los menús, los cambios de tamaño y la sesión de juego. `playthrough.py` recorre la ruta rápida con ratón y teclado. Consulta instantáneas de diagnóstico de solo lectura para orientarse. Los dos scripts actualizan capturas de docs/screens. `profile.py` mide el escenario inicial en dos calidades. `deployment.py` sirve dist bajo un subdirectorio temporal y requiere Chrome instalado. Para probar fuentes locales con señales sintéticas, usa `python src/audio/verify.py --port 5173` con el servidor de **desarrollo** iniciado. Los resultados y limitaciones están en [Verificación](docs/verification.md).

## Código y recursos

- [Reglas, mapa y progresión](docs/simulation.md) y [cámara, controles y ciclo de vida](docs/engine.md).
- [Arte y manifiesto](docs/art.md), [personajes](docs/cast.md) y [vehículos](docs/wreck.md). Los scripts de Blender se ejecutan fuera del navegador. Los GLB se incluyen en public/models.
- [Música, voz y privacidad](docs/audio.md) y [captura del tráiler](docs/trailer.md).
- La portada se ilustró con la herramienta integrada de generación de imágenes a partir de una descripción original. El título y el lema están dibujados en SVG. La marca de Navium en la demo es una interpretación tipográfica. La interfaz usa fuentes instaladas en el dispositivo, sin redistribuirlas. La lámina del usuario se usó como guía visual y no forma parte de la distribución.
- El código 3D usa [Three.js](public/licenses/three.txt) y [Rapier](public/licenses/rapier.txt). Se incluyen sus licencias MIT y Apache 2.0 respectivamente. No se incluyen modelos externos de Meshy, archivos de música personales ni credenciales.

[Navium](https://navium.com.co) · [Instagram](https://www.instagram.com/naviumco/) · [TikTok](https://www.tiktok.com/@navium)
