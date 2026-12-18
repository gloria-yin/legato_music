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
import { state } from './state.js'
import { stop, start, seek } from './playback.js'
import { save } from './database.js'
import { subset, safeSVG, alteredIDs } from './notation.js'
import { Midi } from '../lib/vendor.js'
import { timbres } from './demo.js'
import { warm } from './audio.js'
import { home } from './library.js'
function layout() {
  main.innerHTML = `<div class="reader"><div class="bar">${B('back', 'arrow-left', '', '', '返回谱架')}<div class="grow cut"><strong>${esc(state.current.title)}</strong><p class="muted cut">${esc(state.current.author)}</p></div>${!isPDF() ? '<select id="part" aria-label="切换分谱"><option value="-1">总谱</option>' + state.current.names.map((n, i) => '<option value="' + i + '" ' + (i === state.part ? 'selected' : '') + '>' + esc(n) + '</option>').join('') + '</select>' : ''}${B('mark', 'pencil-line', '', '', '标注与升降号') + B('info', 'info', '', '', '乐谱信息') + B('export', 'file-down', '', '', '导出乐谱') + B('full', 'maximize', '', '', '全屏阅读')}</div><div id="desk"><section id="paper"></section></div><div class="paging">${B('perform', 'book-open', '演奏模式', 'enterStage') + sep + B('prev', 'chevron-left', '', '', '上一页')}<button data-a="jump" id="page"></button>${B('next', 'chevron-right', '', '', '下一页') + sep + B('minus', 'minus', '', '', '缩小')}<button id="zoom" data-a="fit">100%</button>${B('plus', 'plus', '', '', '放大')}</div><footer>${isPDF() ? '<span>PDF · 翻页阅读</span>' : `<div class="row control">${B('rewind', 'skip-back', '', '', '回到开头') + B('play', 'play', '', 'primary', '播放 / 暂停') + B('loop', 'repeat-2', '', '', '循环练习') + B('metro', 'metronome', '', '', '节拍器')}</div><div class="row grow progress"><small id="at">0:00</small><input class="grow" type="range" min="0" max="1000" value="0" id="seek" aria-label="播放位置"><small id="end"></small></div><button id="measure" data-a="go"></button><select id="rate" aria-label="播放速度">${[0.25, 0.5, 0.6, 0.7, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2].map((x) => '<option value="' + x + '" ' + (x === state.rate ? 'selected' : '') + '>' + x + '×</option>').join('')}</select>${B('mix', 'sliders-horizontal', '', '', '声部混音')}`}${B('original', 'headphones', '原曲', '', '对照原曲')}</footer></div>`
  if (!isPDF()) {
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
      state.zoom <= 1 &&
      Math.abs(dx) > 70 &&
      Math.abs(e.changedTouches[0].clientY - sy) < 50
    )
      turn(dx < 0 ? 1 : -1)
  }
}
async function openScore(r) {
  close()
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
  $('#paper').textContent = '正在排版…'
  state.bars = []
  state.pages = 0
  if (isPDF()) {
    let lib = await import('../lib/pdf.min.mjs')
    lib.GlobalWorkerOptions.workerSrc = new URL(
      '../lib/pdf.worker.min.mjs',
      import.meta.url,
    ).href
    let p = await lib.getDocument({
      data: await r.source.arrayBuffer(),
      isEvalSupported: false,
    }).promise
    if (state.current !== r) return
    state.pdf = p
    state.pages = p.numPages
    state.page = state.cfg.resume ? r.page || 1 : 1
    render()
    return
  }
  if (!state.kit) {
    let [{ default: init }, { VerovioToolkit }] = await Promise.all([
      import('../lib/verovio-module.mjs'),
      import('../lib/verovio.mjs'),
    ])
    state.vm = await init()
    state.kit = new VerovioToolkit(state.vm)
  }
  if (state.current === r) loadScore(state.cfg.resume ? (r.bar || 1) - 1 : 0)
}
function loadScore(b) {
  state.xml = subset(state.part)
  state.doc = parse(state.xml)
  let width = innerWidth < 600 ? 1150 : 2020
  state.kit.setOptions({
    svgViewBox: true,
    header: 'none',
    footer: 'none',
    pageWidth: width,
    pageHeight: width === 1150 ? 1850 : 2670,
    adjustPageHeight: true,
    breaks: 'auto',
    scale: 40,
    mnumInterval: 0,
    svgRemoveXlink: false,
  })
  if (!state.kit.loadData(state.xml))
    throw Error('无法排版此谱，请检查 MusicXML 内容')
  state.pages = state.kit.getPageCount()
  state.midi64 = state.kit.renderToMIDI()
  state.score = new Midi(
    Uint8Array.from(atob(state.midi64), (c) => c.charCodeAt(0)),
  )
  let times = state.kit.renderToTimemap({
    includeMeasures: true,
  })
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
  state.duration = Math.max(
    state.score.duration,
    times.at(-1).tstamp / 1000,
    0.1,
  )
  state.active = Math.min(b, state.bars.length - 1)
  state.position = state.bars[state.active].time
  state.page = state.bars[state.active].page || 1
  $('#end').textContent = clock(state.duration)
  render()
  sync()
  warm()
}
async function render() {
  let p = $('#paper')
  if (!p) return
  p.innerHTML = ''
  p.style.width = state.zoom * 100 + '%'
  p.style.maxWidth = state.zoom * 1040 + 'px'
  $('#desk').scrollTo(0, 0)
  $('#zoom').textContent = Math.round(state.zoom * 100) + '%'
  $('#page').textContent = state.page + ' / ' + state.pages
  if (isPDF()) {
    if (!state.pdf) return
    let sheet = await state.pdf.getPage(state.page),
      v = sheet.getViewport({
        scale: Math.min(3, 2200 / sheet.view[2]),
      }),
      c = document.createElement('canvas')
    c.width = v.width
    c.height = v.height
    if (state.current.marks?.[state.page])
      p.innerHTML =
        '<div class="noteBox">' +
        esc(state.current.marks[state.page]) +
        '</div>'
    p.append(c)
    await sheet.render({
      canvasContext: c.getContext('2d'),
      viewport: v,
    }).promise
    return
  }
  if (!state.kit) return
  if (state.page === 1)
    p.innerHTML =
      '<h2>' +
      esc(state.current.title) +
      '</h2><p>' +
      esc(state.current.author) +
      '</p>'
  let svg = safeSVG(state.kit.renderToSVG(state.page))
  p.append(svg)
  state.measures = all('.measure', svg)
  let altered = alteredIDs(state.kit)
  for (let n of all('.note', svg))
    if (altered.has(n.id)) n.classList.add('altered')
  p.style.setProperty('--accent', state.cfg.color)
  p.classList.toggle('acc', state.cfg.acc)
  for (let m of state.measures) {
    let b = state.bars.findIndex((t) => t.id === m.id)
    if (b < 0) continue
    let box = m.getBBox(),
      g = document.createElementNS(svg.namespaceURI, 'g')
    g.innerHTML = `<rect stroke="none" x="${box.x}" y="${box.y - 60}" width="${box.width}" height="${box.height + 120}" fill="transparent"/>`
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
  stop()
  if (document.fullscreenElement) document.exitFullscreen()
  if (state.mediaURL) URL.revokeObjectURL(state.mediaURL)
  home()
}
export { layout, openScore, loadScore, render, highlight, turn, sync, back }
