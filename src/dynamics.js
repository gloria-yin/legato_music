import { $, all, txt } from './ui.js'

const levels = { ppp: 0.2, pp: 0.3, p: 0.41, mp: 0.52, mf: 0.64, f: 0.76, ff: 0.88, fff: 1 }
const labels = Object.keys(levels)
function dynamicLabel(velocity) {
  return labels.reduce((best, label) =>
    Math.abs(levels[label] - velocity) < Math.abs(levels[best] - velocity)
      ? label : best)
}

// MusicXML positions are in divisions, while the playback map uses quarter notes.
function directions(part, bars) {
  let divisions = 1, marks = [], open = new Map()
  let measures = all('measure', part)
  let order = new Map()
  for (let bar of bars) {
    if (!order.has(bar.id)) order.set(bar.id, order.size)
    let measure = measures[bar.sourceIndex ?? order.get(bar.id)]
    if (!measure) continue
    let q = bar.q
    for (let item of measure.children) {
      let tag = item.localName
      if (tag === 'attributes') divisions = Number(txt(item, 'divisions')) || divisions
      if (tag === 'direction' || tag === 'sound') {
        let at = q + Number(txt(item, 'offset')) / divisions
        let symbol = $('dynamics > *', item)?.localName
        let sound = tag === 'sound' ? item : $('sound', item)
        let amount = sound?.getAttribute('dynamics')
        let value = levels[symbol] ?? (amount != null ? Number(amount) / 141 : undefined)
        if (Number.isFinite(value)) marks.push({ q: at, value })
        for (let wedge of all('wedge', item)) {
          let number = wedge.getAttribute('number') || '1'
          let type = wedge.getAttribute('type')
          if (type === 'stop') {
            let start = open.get(number)
            if (start && at > start.q) start.end = at
            open.delete(number)
          } else if (type === 'crescendo' || type === 'diminuendo') {
            let start = { q: at, delta: type === 'crescendo' ? 0.2 : -0.2 }
            marks.push(start)
            open.set(number, start)
          }
        }
      }
      if (tag === 'backup') q -= Number(txt(item, 'duration')) / divisions
      if (tag === 'forward' || (tag === 'note' && !$('chord', item)))
        q += Number(txt(item, 'duration')) / divisions
    }
  }
  return marks.sort((a, b) => a.q - b.q)
}

function shapeNotes(track, part, bars, ppq, original, shift = 0) {
  let marks = directions(part, bars)
  let velocities = new Map()
  if (original) {
    for (let note of original.notes) {
      let step = Math.round(note.ticks * 4 / original.ppq)
      velocities.set(step + '-' + (note.midi + shift), note.velocity)
    }
  }
  let index = 0, bar = 0, level, ramp
  function at(q) {
    if (!ramp) return level
    let progress = Math.min(1, (q - ramp.q) / (ramp.end - ramp.q))
    return level + (ramp.target - level) * progress
  }
  track.notes.sort((a, b) => a.ticks - b.ticks)
  for (let note of track.notes) {
    let q = note.ticks / ppq
    while (marks[index]?.q <= q + 0.001) {
      let mark = marks[index++]
      if (mark.value != null) {
        level = mark.value
        ramp = null
      } else if (mark.end) {
        level = at(mark.q) ?? 0.6
        let next = marks[index]
        let target = next?.value != null && Math.abs(next.q - mark.end) < 0.1
          ? next.value : level + mark.delta
        ramp = { ...mark, target }
      }
    }
    while (bars[bar + 1]?.q <= q + 0.001) bar++
    let beat = q - bars[bar].q
    let weight = beat < 0.01 ? 1.055 : Math.abs(beat - Math.round(beat)) < 0.01 ? 1 : 0.94
    let velocity = velocities.get(Math.round(q * 4) + '-' + note.midi)
    note.velocity = Math.min(1, Math.max(0, velocity ?? (at(q) ?? note.velocity) * weight))
  }
}
export { shapeNotes, dynamicLabel }
