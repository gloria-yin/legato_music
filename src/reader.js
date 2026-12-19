import {
  main,
  B,
  esc,
  isPDF,
  sep,
  $,
  close,
  parse,
  all,
  txt,
  clock,
  toast,
} from './ui.js'
import { landscapeSpread, scorePageSize } from './display.js'
import { state } from './state.js'
import { stop, start, seek } from './playback.js'
import { save } from './database.js'
import { subset, safeSVG, alteredIDs, pitchShift, transposeOption } from './notation.js'
import { measureSpans, expandRests } from './rests.js'
import { scoreTempo, applyTempo } from './tempo.js'
import { shapeNotes } from './dynamics.js'
import { Midi } from '../lib/vendor.js'
import { timbres } from './demo.js'
import { setupSource, releaseMedia } from './media.js'
import { warm } from './audio.js'
import { home } from './library.js'
let lastScore, lastPDF, enginePromise, pageObserver
let altered, pageTemplates = new Map()
function loadEngine() {
  enginePromise ??= Promise.all([
    import('../lib/verovio-module.mjs'),
    import('../lib/verovio.mjs'),
  ]).then(async ([{ default: init }, { VerovioToolkit }]) => {
    state.vm = await init()
    state.kit = new VerovioToolkit(state.vm)
  }).catch((error) => {
    enginePromise = null
    throw error
  })
  return enginePromise
}
function spreadView() {
  return !state.cfg.continuous && state.pages > 1 && landscapeSpread()
}
function spreadStart(page) {
  return page - (page - 1) % 2
}
function flip(direction) {
  if (!spreadView()) return turn(direction)
  const next = spreadStart(state.page) + 2 * direction
  if (next >= 1 && next <= state.pages) turn(next - state.page)
}
function resizeReader() {
  const paper = $('#paper')
  if (!paper || state.stage || !state.pages) return
  if (paper.classList.contains('spread') !== spreadView()) render(true)
}
function layout() {
  window.addEventListener('resize', resizeReader)
  main.innerHTML = `<div class="reader"><div class="bar">${B('back', 'arrow-left', '', '', '返回谱架')}<div class="grow cut"><strong>${esc(state.current.title)}</strong><p class="muted cut">${esc(state.current.author)}</p></div><div class="paging">${B('perform', 'book-open', '演奏模式', 'enterStage') + sep + B('prev', 'chevron-left', '', '', '上一页')}<button data-a="jump" id="page"></button>${B('next', 'chevron-right', '', '', '下一页') + sep + B('minus', 'minus', '', '', '缩小')}<button id="zoom" data-a="fit">100%</button>${B('plus', 'plus', '', '', '放大')}</div>${!isPDF() ? '<select id="part" aria-label="切换分谱"><option value="-1">总谱</option>' + state.current.names.map((n, i) => '<option value="' + i + '" ' + (i === state.part ? 'selected' : '') + '>' + esc(n) + '</option>').join('') + '</select>' : ''}${B('readsettings', 'settings', '', '', '阅读设置') + B('mark', 'pencil-line', '', '', '练习标注与移调') + B('info', 'info', '', '', '乐谱信息') + B('export', 'file-down', '', '', '导出乐谱')}</div><div id="desk"><section id="paper"></section></div><footer>${isPDF() ? '<span>PDF</span>' : `<select id="audioSource" aria-label="播放音源" title="播放音源"><option value="score">自动演奏</option><option value="piano">钢琴</option></select><output id="dynamics" title="演奏力度" aria-label="演奏力度"></output>${state.current.media ? '<video id="alignedMedia" playsinline hidden preload="metadata"></video>' : ''}<div class="row control">${B('rewind', 'skip-back', '', '', '回到开头') + B('play', 'play', '', 'primary', '播放 / 暂停') + B('loop', 'repeat-2', '', '', '循环练习') + B('metro', 'metronome', '', '', '节拍器')}</div><div class="row grow progress"><small id="at">0:00</small><input class="grow" type="range" min="0" max="1000" value="0" id="seek" aria-label="播放位置"><small id="end"></small></div><button id="measure" data-a="go"></button><select id="rate" aria-label="播放速度">${[0.25, 0.5, 0.6, 0.7, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2].map((x) => '<option value="' + x + '" ' + (x === state.rate ? 'selected' : '') + '>' + x + '×</option>').join('')}</select>${B('mix', 'sliders-horizontal', '', '', '声部混音')}`}${B('original', 'headphones', state.current.media ? '试听' : '关联原曲', '', state.current.media ? '独立试听原曲' : '关联原曲')}</footer></div>`
  if (!isPDF()) {
    setupSource()
    $('#part').onchange = (e) => {
      let b = state.active
      stop()
      $('[data-a=loop]').classList.remove('on')
      state.part = +e.target.value
      state.loop = null
      loadScore(b)
    }
    $('#rate').onchange = (e) => {
      let p = state.playing
      stop()
      state.rate = +e.target.value
      let player = $('#player audio,#player video')
      if (player) player.playbackRate = state.rate
      if (p) start()
    }
    $('#seek').oninput = (e) => seek((+e.target.value * state.duration) / 1000)
  }
  let sx = 0,
    sy = 0
  $('#desk').ontouchstart = (e) => {
    sx = e.touches[0].clientX
    sy = e.touches[0].clientY
  }
  $('#desk').ontouchend = (e) => {
    let dx = e.changedTouches[0].clientX - sx
    if (
      !state.cfg.continuous && state.zoom <= 1 &&
      Math.abs(dx) > 70 &&
      Math.abs(e.changedTouches[0].clientY - sy) < 50
    )
      flip(dx < 0 ? 1 : -1)
  }
}
async function openScore(r) {
  close()
  pageObserver?.disconnect()
  state.current = r
  state.part = -1
  state.rate = state.zoom = 1
  state.loop = null
  state.metro = false
  state.page = 1
  state.position = state.active = 0
  state.pdf = null
  r.last = Date.now()
  save([r])
  layout()
  let bar = state.cfg.resume ? (r.bar || 1) - 1 : 0
  const [width] = scorePageSize()
  if (lastScore?.record === r && lastScore.width === width) {
    state.bars = lastScore.bars
    state.pages = lastScore.pages
    state.tracks = lastScore.tracks.map((track) => ({ ...track }))
    showScore(bar)
    return
  }
  $('#paper').textContent = '正在排版…'
  state.bars = []
  state.pages = 0
  state.measures = []
  if (isPDF()) {
    if (lastPDF && lastPDF.source === r.source) {
      state.pdf = lastPDF.document
      state.pages = state.pdf.numPages
      state.page = state.cfg.resume ? r.page || 1 : 1
      render(true)
      return
    }
    let lib = await import('../lib/pdf.min.mjs')
    lib.GlobalWorkerOptions.workerSrc = new URL(
      '../lib/pdf.worker.min.mjs',
      import.meta.url,
    ).href
    let p = await lib.getDocument({
      data: await r.source.arrayBuffer(),
      isEvalSupported: false,
    }).promise
    if (state.current !== r) {
      p.destroy()
      return
    }
    lastPDF?.document.destroy()
    lastPDF = { source: r.source, document: p }
    state.pdf = p
    state.pages = p.numPages
    state.page = state.cfg.resume ? r.page || 1 : 1
    render(true)
    return
  }
  lastScore = null
  if (!state.kit) await loadEngine()
  if (state.current !== r) return
  state.midiTracks = []
  state.midiTempo = null
  if (r.kind === 'MIDI' && r.source) {
    let midi = new Midi(await r.source.arrayBuffer())
    if (state.current !== r) return
    state.midiTempo = midi.header.tempos.map(({ ticks, bpm }) => ({
      q: ticks / midi.header.ppq, bpm,
    }))
    state.midiTracks = midi.tracks.filter((t) => t.notes.length)
      .map((t) => ({ notes: t.notes, ppq: midi.header.ppq }))
  }
  loadScore(bar)
}
function loadScore(b) {
  lastScore = null
  pageTemplates.clear()
  altered = null
  state.xml = subset(state.part)
  state.doc = parse(state.xml)
  const [width, height] = scorePageSize()
  state.kit.setOptions({
    transpose: transposeOption(),
    svgViewBox: true,
    header: 'none',
    footer: 'none',
    pageWidth: width,
    pageHeight: height,
    adjustPageHeight: true,
    breaks: 'auto',
    scale: 40,
    mnumInterval: 0,
    svgRemoveXlink: false,
  })
  if (!state.kit.loadData(state.xml))
    throw Error('无法排版此谱，请检查 MusicXML 内容')
  state.pages = state.kit.getPageCount()
  state.midiBytes = Uint8Array.from(atob(state.kit.renderToMIDI()), (c) => c.charCodeAt(0))
  state.score = new Midi(state.midiBytes)
  let times = state.kit.renderToTimemap({
    includeMeasures: true,
  })
  // Verovio suffixes repeated events with -rend2, -rend3, etc. The
  // displayed notation and source tempo marks still use the original IDs.
  const repeated = times.some(t => t.measureOn && /-rend\d+$/.test(t.measureOn))
  if (repeated) {
    const original = id => id.replace(/-rend\d+$/, '')
    for (const t of times) {
      if (t.measureOn) t.measureOn = original(t.measureOn)
      if (t.on) t.on = t.on.map(original)
    }
  }
  state.playTimes = times.filter((t) => t.on?.length)
  state.bars = times
    .filter((t) => t.measureOn)
    .map((t) => ({
      id: t.measureOn,
      time: t.tstamp / 1000,
      page: state.kit.getPageWithElement(t.measureOn),
      q: t.qstamp,
    }))
  if (!state.bars.length) throw Error('未找到可播放的小节')
  if (repeated || $('multiple-rest', state.doc)) {
    let spans = measureSpans(parse(state.kit.getMEI()))
    let time = Math.max(state.score.duration, times.at(-1).tstamp / 1000)
    state.bars = expandRests(state.bars, spans, {
      time,
      q: times.at(-1).qstamp,
    })
  }
  if (state.part < 0)
    state.tempoMap = scoreTempo(state.doc, state.bars, times, state.midiTempo)
  state.midiTempoChanged = applyTempo(state.score, state.bars, times, state.tempoMap)
  let parts = all('part', state.doc),
    idx = 0
  state.tracks = parts.map((p, i) => {
    let name = state.current.names[state.part < 0 ? i : state.part],
      count = +txt(p, 'staves') || 1,
      ts = state.score.tracks.slice(idx, idx + count)
    idx += count
    let num = ts[0]?.instrument.number || 0,
      sound =
        timbres[name] ??
        (num >= 24 && num <= 31
          ? 24
          : num === 42
            ? 42
            : num === 46
              ? 46
              : num >= 40 && num < 48
                ? 40
                : num === 71
                  ? 71
                  : num >= 72 && num < 80
                    ? 73
                    : num >= 48 && num < 56
                      ? 48
                      : 0)
    return {
      name,
      sound,
      vol: 80,
      notes: ts.flatMap((t) => t.notes),
    }
  })
  if (idx < state.score.tracks.length)
    state.tracks
      .at(-1)
      .notes.push(...state.score.tracks.slice(idx).flatMap((t) => t.notes))
  state.tracks.forEach((track, i) => {
    let original = state.midiTracks[state.part < 0 ? i : state.part]
    shapeNotes(track, parts[i], state.bars, state.score.header.ppq, original, pitchShift())
  })
  state.duration = Math.max(
    state.score.duration,
    times.at(-1).tstamp / 1000,
    0.1,
  )
  if (state.part === -1) {
    lastScore = {
      record: state.current, width, bars: state.bars, pages: state.pages,
      tracks: state.tracks.map((track) => ({ ...track })),
    }
  }
  showScore(b)
}
function showScore(b) {
  const shift = pitchShift()
  $('.bar strong').textContent = state.current.title +
    (shift ? ' · ' + (shift > 0 ? '+' : '') + shift + ' 半音' : '')
  state.active = Math.max(0, Math.min(b, state.bars.length - 1))
  state.position = state.bars[state.active].time
  state.page = state.bars[state.active].page || 1
  $('#end').textContent = clock(state.duration)
  render(true)
  sync()
  warm()
}
function render(refresh = false) {
  let p = $('#paper')
  if (!p) return
  let desk = $('#desk')
  p.style.width = state.zoom * 100 + '%'
  const spread = spreadView()
  const first = spread ? spreadStart(state.page) : state.page
  const last = spread ? Math.min(first + 1, state.pages) : first
  p.classList.toggle('spread', spread)
  p.style.maxWidth = state.zoom * (spread ? 2080 : 1040) + 'px'

  $('#zoom').textContent = Math.round(state.zoom * 100) + '%'
  $('#page').textContent = (first === last ? first : first + '–' + last) + ' / ' + state.pages
  if (spread && !refresh && p.dataset.first === String(first) &&
      p.children.length === last - first + 1) return
  p.dataset.first = spread ? String(first) : ''
  if (!state.pages) return
  if (!state.cfg.continuous || refresh || !p.children.length) {
    pageObserver?.disconnect()
    p.replaceChildren()
    desk.onscroll = null
    p.classList.toggle('continuous', !!state.cfg.continuous)
    if (state.cfg.continuous) setupScroll(p, desk)
  }
  if (state.cfg.continuous) {
    let page = p.children[state.page - 1]
    if (!page) return
    drawPage(page, state.page)
    desk.scrollTop = page.offsetTop
  } else {
    desk.scrollTo(0, 0)
    for (let number = first; number <= last; number++) {
      let page = document.createElement('div')
      p.append(page)
      drawPage(page, number)
    }
  }
}
function setupScroll(paper, desk) {
  let observer = new IntersectionObserver((entries) => {
    if (observer !== pageObserver || !paper.isConnected || state.stage) return
    for (let entry of entries) {
      let page = entry.target
      if (entry.isIntersecting) drawPage(page, Number(page.dataset.page))
      else if (page.dataset.drawn) {
        page.style.aspectRatio = page.offsetWidth + '/' + Math.max(1, page.offsetHeight)
        page.replaceChildren()
        delete page.dataset.drawn
      }
    }
    state.measures = all('.measure', paper)
  }, { root: desk, rootMargin: '80% 0px' })
  pageObserver = observer
  for (let i = 1; i <= state.pages; i++) {
    let page = document.createElement('div')
    page.dataset.page = i
    page.style.aspectRatio = '1 / 1.414'
    paper.append(page)
    observer.observe(page)
  }
  desk.onscroll = () => {
    if (!paper.isConnected || state.stage) return
    let top = desk.scrollTop + desk.clientHeight * 0.2
    let low = 0, high = paper.children.length - 1
    while (low < high) {
      let mid = Math.ceil((low + high) / 2)
      if (paper.children[mid].offsetTop <= top) low = mid
      else high = mid - 1
    }
    const page = low + 1
    if (page === state.page) return
    state.page = page
    $('#page').textContent = page + ' / ' + state.pages
    if (isPDF()) state.current.page = page
    else if (!state.playing) {
      let index = state.bars.findIndex((bar) => bar.page === page)
      if (index >= 0) {
        state.active = index
        state.position = state.bars[index].time
        sync()
        highlight()
      }
    }
  }
}
async function drawPage(p, number) {
  if (p.dataset.drawn) return
  p.dataset.drawn = '1'
  if (isPDF()) {
    if (!state.pdf) return
    let sheet = await state.pdf.getPage(number),
      v = sheet.getViewport({
        scale: Math.min(3, 2200 / sheet.view[2]),
      }),
      c = document.createElement('canvas')
    if (!p.isConnected || !p.dataset.drawn || p.children.length) return
    p.style.aspectRatio = ''
    c.width = v.width
    c.height = v.height
    if (state.current.marks?.[number])
      p.innerHTML =
        '<div class="noteBox">' +
        esc(state.current.marks[number]) +
        '</div>'
    p.append(c)
    await sheet.render({
      canvasContext: c.getContext('2d'),
      viewport: v,
    }).promise
    return
  }
  if (!state.kit) return
  p.style.aspectRatio = ''
  if (number === 1)
    p.innerHTML =
      '<h2>' +
      esc(state.current.title) +
      '</h2><p>' +
      esc(state.current.author) +
      '</p>'
  if (!pageTemplates.has(number)) {
    if (pageTemplates.size >= 3) pageTemplates.delete(pageTemplates.keys().next().value)
    pageTemplates.set(number, safeSVG(state.kit.renderToSVG(number)))
  }
  let svg = pageTemplates.get(number).cloneNode(true)
  p.append(svg)
  let measures = all('.measure', svg)
  state.measures = all('.measure', $('#paper'))
  if (state.cfg.acc) {
    altered ??= alteredIDs(state.kit)
    for (let n of all('.note', svg))
      if (altered.has(n.id)) n.classList.add('altered')
  }
  p.style.setProperty('--accent', state.cfg.color)
  p.classList.toggle('acc', state.cfg.acc)
  let boxes = measures.map((measure) => measure.getBBox())
  for (let [index, m] of measures.entries()) {
    let b = state.bars.findIndex((t) => t.id === m.id)
    if (b < 0) continue
    let box = boxes[index],
      g = document.createElementNS(svg.namespaceURI, 'g')
    g.innerHTML = `<rect class="measureHit" pointer-events="all" stroke="none" x="${box.x}" y="${box.y - 60}" width="${box.width}" height="${box.height + 120}" fill="none"/>`
    m.prepend(g)
    let mark = state.current.marks?.[b + 1]
    if (state.cfg.nums || mark) {
      let label = document.createElementNS(svg.namespaceURI, 'text')
      label.setAttribute('x', box.x + 20)
      label.setAttribute('y', box.y - 28)
      label.setAttribute('font-size', mark ? '260' : '205')
      label.setAttribute('stroke', 'none')
      label.setAttribute('fill', mark ? state.cfg.color : 'currentColor')
      label.textContent =
        b +
        1 +
        (mark
          ? ' · ' +
            mark.slice(0, Math.max(2, Math.floor(box.width / 275) - 2)) +
            (mark.length > Math.max(2, Math.floor(box.width / 275) - 2)
              ? '…'
              : '')
          : '')
      g.append(label)
    }
    if (mark) m.classList.add('marked')
    m.onclick = () => {
      let j = state.bars.findIndex((t, k) => t.id === m.id && k >= state.active)
      if (j < 0) j = b
      seek(state.bars[j].time, state.cfg.instant || state.playing)
      if (mark) toast(mark)
    }
  }
  highlight()
}
function highlight() {
  for (let m of state.measures)
    m.classList.toggle('active', m.id === state.bars[state.active]?.id)
}
function turn(delta) {
  let n = Math.min(state.pages, Math.max(1, state.page + delta))
  if (n === state.page || !n) return
  state.page = n
  if (isPDF()) state.current.page = n
  else if (!state.playing) {
    let i = state.bars.findIndex((b) => b.page === state.page)
    if (i >= 0) {
      state.position = state.bars[i].time
      state.active = i
      sync()
    }
  }
  render()
  save([state.current])
}
function sync() {
  if (!$('#seek')) return
  $('#seek').value = (state.position / state.duration) * 1000
  $('#at').textContent = clock(state.position)
  $('#measure').textContent = '第 ' + (state.active + 1) + ' 小节'
  state.current.bar = state.active + 1
}
function back() {
  window.removeEventListener('resize', resizeReader)
  pageObserver?.disconnect()
  pageObserver = null
  stop()
  releaseMedia()
  home()
}
export { loadEngine, layout, openScore, loadScore, render, highlight, turn, flip, resizeReader, sync, back }
