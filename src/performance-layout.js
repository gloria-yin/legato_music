import { addressNotes, engraveNames, savedNames, bindNames } from './solfege.js'
import { pauseFlow, flowButton, stageGo, stageProgress } from './pagination.js'
import { landscapeSpread, scorePageSize } from './display.js'
import { measureSpans } from './rests.js'
import { state } from './state.js'
import { $, isPDF, all, parse } from './ui.js'
import { printXml, alteredIDs, safeSVG, transposeOption } from './notation.js'
async function stageDraw(at) {
  pauseFlow()
  const s = state.stage,
    o = s.o,
    r = s.roll,
    seq = ++s.seq,
    fit = o.mode !== 'flow'
  s.spread = o.mode === 'sheet' && landscapeSpread() && (!isPDF() || state.pages > 1)
  s.half = false
  r.classList.toggle('spread', s.spread)
  r.style.setProperty('--split', o.split + '%')
  s.observer?.disconnect()
  r.replaceChildren()
  s.frames = []
  r.classList.toggle('sheet', fit)
  s.el.style.setProperty('--stageInk', o.color)
  s.el.classList.toggle('colored', o.acc)
  flowButton()
  const pageWidth = r.clientWidth / (s.spread ? 2 : 1)
  const add = () => {
    const f = document.createElement('div')
    f.className = 'leaf'
    s.frames.push(f)
    r.append(f)
    return f
  }
  if (isPDF()) {
    const source = state.pdf
    for (let j = 1; j <= state.pages; j++) {
      const f = add()
      f.dataset.page = j
      if (o.marks && state.current.marks?.[j]) {
        let p = document.createElement('p')
        p.textContent = state.current.marks[j]
        f.append(p)
      }
      const c = document.createElement('canvas')
      f.append(c)
      if (!fit) c.style.aspectRatio = '1/1.414'
    }
    s.observer = new IntersectionObserver(
      (entries) =>
        entries.forEach(async (entry) => {
          const f = entry.target,
            c = $('canvas', f)
          if (!entry.isIntersecting) {
            if (c.dataset.loaded === 'ready') {
              c.width = 1
              c.height = 1
              delete c.dataset.loaded
            }
            return
          }
          if (c.dataset.loaded) return
          c.dataset.loaded = '1'
          const sheet = await source.getPage(+f.dataset.page)
          if (state.stage !== s || s.seq !== seq) return
          const base = sheet.getViewport({
              scale: 1,
            }),
            v = sheet.getViewport({
              scale:
                Math.min(2400, pageWidth * devicePixelRatio * 1.25) /
                base.width,
            })
          c.width = v.width
          c.height = v.height
          if (!fit) c.style.aspectRatio = v.width + '/' + v.height
          await sheet.render({
            canvasContext: c.getContext('2d'),
            viewport: v,
          }).promise
          c.dataset.loaded = 'ready'
        }),
      {
        root: r,
        rootMargin: '150% 0px',
      },
    )
    s.frames.forEach((f) => s.observer.observe(f))
  } else {
    s.kit ??= new state.kit.constructor(state.vm)
    const v = s.kit
    const half = o.mode === 'half'
    let [w, h] = scorePageSize()
    if (s.edit) {
      w = 1100
      h = 1680
    } else if (!half) {
      w = Math.max(1100, Math.min(2250, Math.round(pageWidth * 2.05)))
      h = fit
        ? Math.max(900, Math.min(3200, Math.floor((w * (r.clientHeight - 12)) / pageWidth)))
        : Math.round(w * 1.35)
    }
    v.setOptions({
      transpose: transposeOption(),
      lyricTopMinMargin: 2,
      lyricWordSpace: 1.2,
      svgViewBox: true,
      header: 'none',
      footer: 'none',
      pageWidth: w,
      pageHeight: h,
      adjustPageHeight: !half,
      breaks: 'auto',
      mnumInterval: o.nums ? 1 : 0,
    })
    const mode = state.current.solfege?.mode
    const sing = s.edit || mode === 'bass' || mode === 'manual'
    const xml = printXml(state.part, o.marks, o.color, sing ? addressNotes : undefined)
    if (!v.loadData(xml)) throw Error('演奏谱面排版失败')
    if (sing) {
      s.edit?.pairs.clear()
      engraveNames(v, mode, s.edit?.keys || savedNames(state.current), !!s.edit)
    }
    if (v.getPageCount() === 1) {
      s.spread = false
      r.classList.remove('spread')
    }
    const altered = o.acc ? alteredIDs(v) : new Set()
    const ids = measureSpans(parse(v.getMEI()))
    let count = 0
    for (let j = 1; j <= v.getPageCount(); j++) {
      const f = add(),
        svg = safeSVG(v.renderToSVG(j))
      if (sing) bindNames(svg, s.edit)
      if (half) svg.setAttribute('preserveAspectRatio', 'xMidYMid meet')
      for (const n of all('.note', svg))
        if (altered.has(n.id)) n.classList.add('altered')
      for (const m of all('.measure', svg)) {
        count++
        m.dataset.num = ids.get(m.id)?.number || count
      }
      all('.mNum', svg).forEach((n) => n.remove())
      f.append(svg)
      if (o.nums)
        for (const m of all('.measure', svg)) {
          const box = m.getBBox(),
            label = document.createElementNS(svg.namespaceURI, 'text')
          label.setAttribute('x', box.x + 12)
          label.setAttribute('y', box.y - 32)
          label.setAttribute('font-size', w <= 1150 ? '255' : '218')
          label.setAttribute('font-family', 'sans-serif')
          label.setAttribute('fill', 'currentColor')
          label.setAttribute('stroke', 'none')
          label.textContent = m.dataset.num
          m.append(label)
        }
    }
  }
  const target = at.bar && $('[data-num="' + at.bar + '"]', r)
  const i = target
    ? s.frames.indexOf(target.closest('.leaf'))
    : Math.min(at.index || 0, s.frames.length - 1)
  stageGo(i, at.fraction || 0, at.half && o.mode === 'half')
  if (!fit && target) {
    const box = target.getBoundingClientRect(),
      top = r.getBoundingClientRect().top
    if (box.top < top || box.bottom > top + r.clientHeight)
      r.scrollTop += box.top - top - 40
  }
  stageProgress()
}
export { stageDraw }
