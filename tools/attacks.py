"""Sample the real enemy state machine in isolated scenes, without changing a live match."""
import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright

BOOT = """async () => {
    const T = await import('/node_modules/.vite/deps/three.js')
    const { createWorld } = await import('/src/game/visual.ts')
    const { Shot } = await import('/src/game/engineCamera.ts')
    const { Simulation, DT } = await import('/src/game/simulation.ts')
    const scene = new T.Scene()
    const world = await createWorld(scene)
    const camera = new T.PerspectiveCamera(58, innerWidth / innerHeight, .045, 500)
    const shot = new Shot(camera)
    const renderer = new T.WebGLRenderer({ antialias: true })
    renderer.toneMapping = T.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.2
    renderer.setSize(innerWidth,innerHeight)
    renderer.domElement.style.filter='contrast(1.07) saturate(1.12)'
    document.body.append(renderer.domElement)
    const sim = await Simulation.create()
    const bands = { bass: .5, mid: .4, high: .34 }
    window.sample = ({name, phase, distance, attacks, frames, reduced, strafe}) => {
        sim.checkpoint = true
        sim.restart()
        sim.skipIntro()
        Object.assign(sim.boss, { phase, attacks, z: sim.player.z - distance })
        shot.reset()
        for (let n=0;n<Math.max(1,frames);n++) {
            if (frames) sim.step({pitch: -.09, right: strafe && n>56 ? 1:0, yaw: strafe && n===frames-1 ? -.53:0})
            world.update(sim, DT, bands, sim.time, sim.events, reduced)
            shot.play(sim,sim.events, DT, reduced)
        }
        renderer.render(scene,camera)
        const {calls,triangles} = renderer.info.render
        return {name, phase, attack: sim.boss.attack, state: sim.boss.state,
            radii:sim.waves.map(w=>+w.radius.toFixed(1)), calls,triangles, ...renderer.info.memory}
    }
    window.finish = () => { sim.dispose(); world.dispose(); renderer.dispose() }
}"""

def sample(url, prefix, reduced):
    path = Path("test-results/attacks")
    path.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chromium")
        size = (844, 390) if reduced else (1280, 720)
        page = browser.new_page(viewport={"width":size[0], "height":size[1]})
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console",lambda e: errors.append(e.text) if e.type=='error' else None)
        page.route(url, lambda r: r.fulfill(content_type="text/html", body="<body style='margin:0'></body>"))
        page.goto(url)
        page.evaluate(BOOT)
        for name,phase,distance,attacks,frames in [
                ('idle',1,18,0,0), ('windup',1,16,0,68), ('wave',1,16,0,178),
                ('pulse',2,16,0,154), ('mark',2,16,1,66), ('charge',2,16,1,111),
                ('side',2,16,1,117), ('danger',1,6,1,71), ('slam',1,6,1,89)]:
            state = dict(name=name, phase=phase, distance=distance, attacks=attacks,
                         frames=frames, reduced=reduced, strafe=name=='side')
            print(page.evaluate("state=>sample(state)", state), flush=True)
            page.screenshot(path=path / f"{prefix}-{name}.jpg", quality=94)
        page.evaluate("finish()")
        browser.close()
        assert not errors, errors

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", default="http://127.0.0.1:5173/")
    parser.add_argument("--prefix", default="sample")
    parser.add_argument("--reduced", action="store_true")
    args = parser.parse_args()
    sample(args.url, args.prefix, args.reduced)
