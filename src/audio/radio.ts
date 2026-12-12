import type { Channel, Radio } from './index'
import './radio.css'

const icons = {
  close: 'M5 5l14 14M5 19L19 5',
  play: 'M6 3v18l14-9z',
  pause: 'M6 4v16h3V4zM15 4v16h3V4z',
  next: 'M4 5v14l12-7zM19 4v16',
  prev: 'M20 5v14L8 12zM5 4v16',
  shuffle: 'M3 6h3c4 0 8 12 12 12h3m-3-3 3 3-3 3M3 18h3l3-3m5-6 3-3h4m-3-3 3 3-3 3',
  repeat: 'M4 11V9q0-3 3-3h13l-3-3m0 6 3-3M20 13v2q0 3-3 3H4l3 3m0-6-3 3',
  upload: 'M12 16V3m-5 5 5-5 5 5M3 15v5h18v-5',
  sound: 'M3 9v6h4l5 4V5L7 9zM16 8q4 4 0 8m3-11q6 7 0 14',
  mute: 'M3 9v6h4l5 4V5L7 9zM16 9l6 6m0-6-6 6',
}

function icon(key: keyof typeof icons) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[key]}"/></svg>`
}

function label(button: HTMLButtonElement, name: keyof typeof icons, text: string) {
  button.setAttribute('aria-label', text)
  button.title = text
  button.innerHTML = icon(name)
}

function clock(seconds: number) {
  return Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0')
}

export class RadioDialog {
  readonly element = document.createElement('dialog')
  private bars: HTMLElement[]
  private timing: HTMLElement
  private progress: HTMLProgressElement
  private frame = 0
  private get = <T extends HTMLElement>(selector: string) => this.element.querySelector<T>(selector)!
  private button = (name: string) => this.get<HTMLButtonElement>('[data-radio="' + name + '"]')

  constructor(private radio: Radio) {
    this.element.className = 'metal-radio'
    this.element.setAttribute('aria-labelledby', 'radio-title')
    this.element.innerHTML = `
      <div class="mr-title">
        <h2 id="radio-title">Metal <em>Radio</em></h2>
        <button data-radio="mute"></button>
        <button data-radio="close" aria-label="Cerrar Metal Radio" autofocus>${icon('close')}</button>
      </div>
      <div class="mr-deck">
        <small></small>
        <strong aria-live="polite"></strong>
        <div class="mr-eq" aria-hidden="true">${'<i></i>'.repeat(40)}</div>
        <div class="mr-time">
          <progress max="1" value="0" aria-label="Progreso de la canción"></progress>
          <span></span>
        </div>
        <div class="mr-controls">
          <button data-radio="shuffle" title="Aleatorio" aria-label="Aleatorio">${icon('shuffle')}</button>
          <button data-radio="prev" title="Anterior" aria-label="Anterior">${icon('prev')}</button>
          <button data-radio="play"></button>
          <button data-radio="next" title="Siguiente" aria-label="Siguiente">${icon('next')}</button>
          <button data-radio="repeat" title="Repetir pista" aria-label="Repetir pista">${icon('repeat')}</button>
        </div>
      </div>
      <div class="mr-volumes"></div>
      <div class="mr-mode">
        <button data-radio="original">Original Soundtrack</button>
        <button data-radio="local">My Metal Playlist</button>
      </div>
      <div class="mr-songs">
        <ol aria-label="Canciones originales"></ol>
        <button data-radio="auto" title="El juego elige la música para cada zona">Seguir la partida</button>
      </div>
      <input hidden type="file" accept=".mp3,.wav,.ogg,.flac,audio/*" multiple>
      <button data-radio="upload">${icon('upload')} Añadir canciones o arrastrar aquí</button>
      <p role="status"></p>
      <ul></ul>
      <p>Tu música se reproduce en este dispositivo. Al recargar tendrás que volver a seleccionarla.</p>
    `
    document.body.append(this.element)
    this.element.onkeydown = event => {
      if (event.repeat || event.metaKey || event.altKey || event.ctrlKey) return
      if (event.code === 'KeyM') radio.close()
      else if (event.code === 'KeyJ') radio.previous()
      else if (event.code === 'KeyK') radio.next()
      else return
      event.stopPropagation()
    }
    const files = this.get<HTMLInputElement>('input[type=file]')
    files.onchange = () => {
      if (files.files) radio.add(files.files)
      files.value = ''
    }
    this.element.ondragover = e => {
      e.preventDefault()
      this.element.classList.add('mr-over')
    }
    this.element.ondragleave = () => this.element.classList.remove('mr-over')
    this.element.ondrop = e => {
      e.preventDefault()
      this.element.classList.remove('mr-over')
      if (e.dataTransfer?.files) radio.add(e.dataTransfer.files)
    }
    const names = { master: 'General', music: 'Música', effects: 'Efectos', voice: 'Voz' }
    for (const key of Object.keys(names) as Channel[]) {
      const volume = document.createElement('label')
      volume.textContent = names[key]
      const input = document.createElement('input')
      input.type = 'range'
      input.value = String(Math.round(100 * radio.levels[key]))
      input.oninput = () => radio.volume(key, Number(input.value))
      volume.append(input)
      this.get('.mr-volumes').append(volume)
    }
    this.button('close').onclick = () => radio.close()
    this.button('mute').onclick = () => radio.toggleMute()
    this.button('play').onclick = () => radio.toggle()
    this.button('next').onclick = () => radio.next()
    this.button('prev').onclick = () => radio.previous()
    this.button('upload').onclick = () => files.click()
    this.button('local').onclick = () => radio.list.current ? radio.select(radio.list.index) : files.click()
    this.button('original').onclick = () => radio.original()
    this.button('auto').onclick = () => radio.followGame()
    radio.score.tracks.forEach((entry, index) => {
      const li = document.createElement('li')
      const choose = document.createElement('button')
      choose.textContent = entry.name
      choose.onclick = () => radio.chooseSong(index)
      li.append(choose)
      this.get('ol').append(li)
    })
    for (const mode of ['shuffle', 'repeat'] as const) {
      this.button(mode).onclick = () => {
        radio.queue[mode] = !radio.queue[mode]
        if (!radio.local && radio.queue[mode]) radio.score.automatic = false
        this.render()
      }
    }
    this.timing = this.get('.mr-time span')
    this.progress = this.get('progress')
    this.bars = [...this.element.querySelectorAll('i')]
  }

  show(done: () => void) {
    this.element.onclose = () => {
      cancelAnimationFrame(this.frame)
      done()
    }
    this.render()
    this.element.showModal()
    this.draw()
  }

  private draw = () => {
    const { bass, mid, high } = this.radio.getBands()
    const { elapsed, duration } = this.radio
    const times = clock(elapsed) + ' / ' + (duration ? clock(duration) : '–:––')
    if (this.timing.textContent !== times) this.timing.textContent = times
    this.progress.value = duration ? elapsed / duration : 0
    this.bars.forEach((bar, i) => {
      const band = i < 12 ? bass : i < 25 ? mid : high
      const level = band * (.79 + .21 * Math.sin(47 * i + 4 * band))
      bar.style.transform = 'scaleY(' + (.055 + level) + ')'
    })
    this.frame = requestAnimationFrame(this.draw)
  }

  render() {
    const { playing, list, score, queue, message, track, muted, local } = this.radio
    this.get('strong').textContent = track
    this.get('small').textContent = local ? 'My Metal Playlist' : 'Original Soundtrack'
    this.get('[role=status]').textContent = message
    label(this.button('play'), playing ? 'pause' : 'play', playing ? 'Pausar' : 'Reproducir')
    label(this.button('mute'), muted ? 'mute' : 'sound', muted ? 'Activar sonido' : 'Silenciar')
    this.button('original').setAttribute('aria-pressed', String(!local))
    this.button('local').setAttribute('aria-pressed', String(local))
    this.button('auto').setAttribute('aria-pressed', String(score.automatic))
    this.get('.mr-songs').hidden = local
    this.get('ul').hidden = !local
    score.tracks.forEach((entry, index) => {
      const row = this.get('ol').children[index]
      row.classList.toggle('mr-error', !!entry.broken)
      row.querySelector('button')!.setAttribute('aria-pressed', String(score.index === index))
    })
    for (const mode of ['shuffle', 'repeat'] as const) {
      this.button(mode).setAttribute('aria-pressed', String(queue[mode]))
    }
    const ul = this.get('ul')
    if (ul.childElementCount !== list.tracks.length) {
      ul.replaceChildren()
      list.tracks.forEach((entry, index) => {
        const li = document.createElement('li')
        const choose = document.createElement('button')
        choose.textContent = entry.name
        choose.onclick = () => this.radio.select(index)
        const remove = document.createElement('button')
        label(remove, 'close', 'Eliminar ' + entry.name)
        remove.onclick = () => this.radio.remove(index)
        li.append(choose, remove)
        ul.append(li)
      })
    }
    list.tracks.forEach((entry, i) => {
      const li = ul.children[i]
      li.classList.toggle('mr-active', local && list.index === i)
      li.classList.toggle('mr-error', !!entry.broken)
    })
  }
}
