# Heavy Metal Madness

Demo para un jugador de Navium. En Hell’s Junkyard, El Exiliado tiene que activar tres torres y cruzar la puerta de la calavera para enfrentarse a El Coloso.

![Portada](docs/screens/cover.jpg)

## Jugar

Abre la demo en un navegador con WebGL 2 y aceleración gráfica. En móvil, toca **Jugar demo** y elige una partida. Puedes jugar en vertical u horizontal. Mueve al Exiliado con el pulgar izquierdo y desliza el derecho sobre la estrella para disparar mientras giras. En PC, si el navegador bloquea el puntero, permite su captura y pulsa **Reanudar**.

- En **Nueva partida**, sigue las flechas cian y entra en el círculo de una torre. La carga empieza sola. Quédate dentro hasta llenar la barra. Cada baja resta tres segundos y devuelve cuatro puntos de salud. Si sales del círculo, la cuenta se pausa hasta que vuelvas. Las torres tardan como máximo 30, 40 y 50 segundos dentro del área, en el orden que elijas. El juego guarda el avance al completar cada torre y al entrar en la arena durante esa partida.
- En **Partida rápida**, acércate a cada torre y toca **Activar torre** o pulsa E. Se activa de inmediato. En ambos modos, al llegar a **3/3**, las flechas cambian a ámbar. Síguelas y cruza la puerta bajo la calavera.
- **Metal Radio** incluye tres instrumentales de ElevenLabs Music. Elige una canción o deja activo **Seguir la partida** para cambiar de tema al entrar en combate y llegar al jefe. Puedes reproducir archivos del equipo. Los archivos y sus nombres permanecen en la sesión del navegador. El volumen de música se controla por separado de efectos y voz.
- **El Coloso** anuncia su entrada con «¡Que tiemble el desierto!». Salta cuando la cresta de la onda se acerque a tus pies. En la segunda fase hay tres pulsos seguidos. Cuando aparezca un carril con flechas rojas, sal por un lado antes de la embestida. Los fragmentos de los enemigos derrotados son decorativos.
- **Ajustes** permite regular la sensibilidad, los gráficos y la intensidad del escenario musical. El valor mínimo de Metal Sync desactiva la respuesta.

| Acción | Teclado y ratón | Pantalla táctil |
| --- | --- | --- |
| Moverse y correr | WASD, Mayús para correr | Arrastra la palanca izquierda hasta el borde para correr |
| Mirar | Mueve el ratón | Desliza sobre el escenario |
| Saltar y esquivar | Espacio y Ctrl | Flecha hacia arriba y doble flecha |
| Atacar | Botón izquierdo | Mantén la estrella y desliza para orientar el ataque |
| Apuntar | Mantén el botón derecho | Toca la mira para activar o desactivar el zoom |
| Cambiar arma y recargar | 1, 2, 3 o rueda para cambiar, R para recargar | Toca la munición para cambiar y la flecha circular para recargar |
| Radio, pista anterior y siguiente | M, J y K | **Pausa** → **Metal Radio** y botones del reproductor |
| Pausa | Esc | Botón de pausa |
| Omitir presentación | Espacio o Intro | **Omitir** |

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

El servidor de desarrollo y la vista previa de Vite escuchan en `127.0.0.1`. Ambos aceptan además el nombre exacto `organic-memphis-external-brown.trycloudflare.com` mediante `server.allowedHosts`. Para jugar desde el teléfono con ese enlace, el túnel debe estar activo y apuntar al puerto local de la demo. Vite no inicia el túnel.

La build de Vite utiliza rutas relativas. Para un hosting estático, sirve **el contenido de dist** bajo la ruta que elijas con index.html como documento inicial, módulos JavaScript, archivos GLB y vídeo MP4. No abras index.html desde el sistema de archivos. Para una base específica puedes usar `npm run build -- --base=/mi-demo/`. Los scripts de creación de arte y las pruebas de navegador son opcionales para servir la demo.

## Pruebas de navegador

Usamos Python 3.12, Playwright 1.56 con su Chromium e imageio-ffmpeg. La prueba táctil requiere también Pillow para medir el contraste de las capturas. Con la vista previa en el puerto 4173, ejecuta cada prueba por separado para reducir la competencia por GPU.

```sh
python tools/verify.py
python tools/touch.py --port 4173
python tools/tower_run.py --full
python tools/playthrough.py
python tools/profile.py
python tools/deployment.py
```

`touch.py` emula una pantalla multitáctil en Chromium. Comprueba la disposición de los mandos en ambas orientaciones, las acciones simultáneas, la pausa, el reinicio y la activación de la primera torre en partida rápida. Guarda capturas y métricas en `test-results/touch/`.

`verify.py` revisa la portada, el visor, los menús, los cambios de tamaño y la sesión de juego. `tower_run.py` comprueba la primera defensa en campaña y con `--full` continúa hasta la arena. `playthrough.py` recorre la ruta rápida con ratón y teclado. Los tres scripts actualizan capturas de docs/screens. `profile.py` mide el escenario inicial en dos calidades. `deployment.py` sirve dist bajo un subdirectorio temporal y requiere Chrome instalado. Para probar los MP3 y los archivos privados, usa `python src/audio/verify.py --port 5173` con el servidor de **desarrollo** iniciado. Los resultados y limitaciones están en [Verificación](docs/verification.md).

## Código y recursos

- [Reglas, mapa y progresión](docs/simulation.md) y [cámara, controles y ciclo de vida](docs/engine.md).
- [Arte y manifiesto](docs/art.md), [personajes](docs/cast.md), [vehículos](docs/wreck.md) y [efectos de combate](docs/effects.md). Los scripts de Blender se ejecutan fuera del navegador. Los GLB se incluyen en public/models.
- [Música, voz y privacidad](docs/audio.md), [efectos y voz de ElevenLabs](docs/samples.md), [ataques del Coloso](docs/attacks.md) y [captura del tráiler](docs/trailer.md).
- La portada se ilustró con la herramienta integrada de generación de imágenes a partir de una descripción original. El título y el lema están dibujados en SVG. La marca de Navium en la demo es una interpretación tipográfica. La interfaz usa fuentes instaladas en el dispositivo, sin redistribuirlas. La lámina del usuario se usó como guía visual y no forma parte de la distribución.
- El código 3D usa [Three.js](public/licenses/three.txt) y [Rapier](public/licenses/rapier.txt). Se incluyen sus licencias MIT y Apache 2.0 respectivamente. No se incluyen modelos externos de Meshy, archivos de música personales ni credenciales.

[Navium](https://navium.com.co) · [Instagram](https://www.instagram.com/naviumco/) · [TikTok](https://www.tiktok.com/@navium)
