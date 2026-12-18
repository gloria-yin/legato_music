import { groupRests } from './rests.js'
import { state } from './state.js'
import { parse, all, serial, $ } from './ui.js'
function pitchShift() {
  const value = state.current?.semitones
  return Number.isInteger(value) && Math.abs(value) <= 12 ? value : 0
}
function transposeOption() {
  const shift = pitchShift()
  return shift ? String(shift) : ''
}
function subset(i) {
  if (i < 0) return state.current.xml
  let d = parse(state.current.xml)
  for (let tag of ['score-part', 'part'])
    all(tag, d).forEach((p, j) => {
      if (i !== j) p.remove()
    })
  all('part-group', d).forEach((p) => p.remove())
  groupRests(d, state.current.marks)
  return serial(d)
}
function safeSVG(s) {
  let d = new DOMParser().parseFromString(s, 'image/svg+xml')
  all('script,foreignObject,image,iframe,object,embed', d).forEach((n) =>
    n.remove(),
  )
  for (let el of all('*', d))
    for (let a of [...el.attributes])
      if (
        /^on/i.test(a.name) ||
        (/href/i.test(a.name) && !a.value.startsWith('#'))
      )
        el.removeAttribute(a.name)
  return document.importNode(d.documentElement, true)
}
function alteredIDs(v) {
  let noteInfo = parse(v.getMEI())
  return new Set(
    all('note', noteInfo)
      .filter((n) => {
        let a = $('accid', n) || n
        return ['s', 'f', 'ss', 'ff', 'x', 'xs', 'tf', 'ts'].includes(
          a.getAttribute('accid.ges') || a.getAttribute('accid'),
        )
      })
      .map((n) => n.getAttribute('xml:id')),
  )
}
function printXml(i, include = state.withText, ink = state.printColor, prepare) {
  let d = parse(subset(i))
  prepare?.(d, i)
  if (include)
    all('measure', $('part', d)).forEach((m, j) => {
      let text = state.current.marks?.[j + 1]
      if (!text) return
      let dir = d.createElement('direction'),
        type = d.createElement('direction-type'),
        word = d.createElement('words')
      word.setAttribute('color', ink)
      word.setAttribute('font-weight', 'bold')
      word.textContent = text
      dir.setAttribute('placement', 'above')
      type.append(word)
      dir.append(type)
      m.insertBefore(dir, $('note', m))
    })
  return serial(d)
}
export { pitchShift, transposeOption, subset, safeSVG, alteredIDs, printXml }
