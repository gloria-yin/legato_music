import { $, all, txt } from './ui.js'

const units = {
  breve: 8, whole: 4, half: 2, quarter: 1, eighth: 0.5,
  '16th': 0.25, '32nd': 0.125, '64th': 0.0625,
}

// MusicXML sound tempo is always in quarter notes per minute. A printed
// metronome mark may instead count eighths, dotted quarters, etc.
function printedTempo(mark) {
  if (!mark) return 0
  const unit = units[txt(mark, 'beat-unit').trim()]
  const dots = all('beat-unit-dot', mark).length
  const bpm = Number(txt(mark, 'per-minute').trim())
  return unit * (2 - 2 ** -dots) * bpm
}

function xmlChanges(doc, bars) {
  const order = new Map(), starts = new Map()
  for (const bar of bars) {
    if (!order.has(bar.id)) order.set(bar.id, order.size)
    const index = bar.sourceIndex ?? order.get(bar.id)
    if (!starts.has(index)) starts.set(index, [])
    starts.get(index).push(bar.q)
  }
  const changes = new Map()
  for (const part of all('part', doc)) {
    const marked = new Set(all('sound[tempo], metronome', part).map(el => el.closest('measure')))
    if (!marked.size) continue
    let divisions = 1
    for (const [index, measure] of all('measure', part).entries()) {
      if (!marked.has(measure)) {
        for (const value of measure.getElementsByTagName('divisions'))
          divisions = Number(value.textContent) || divisions
        continue
      }
      let q = 0
      for (const el of measure.children) {
        const tag = el.localName
        if (tag === 'attributes') divisions = +txt(el, 'divisions') || divisions
        if (tag === 'backup') q -= +txt(el, 'duration') / divisions
        if (tag === 'forward' || (tag === 'note' && !$('chord, grace', el)))
          q += +txt(el, 'duration') / divisions
        if (tag !== 'direction' && tag !== 'sound') continue
        const sound = tag === 'sound' ? el : $('sound[tempo]', el)
        const explicit = Number(sound?.getAttribute('tempo'))
        const bpm = explicit > 0 ? explicit : printedTempo($('metronome', el))
        if (!(bpm > 0 && Number.isFinite(bpm))) continue
        const offset = (sound && $('offset', sound)) || $('offset[sound="yes"]', el)
        const delta = q + Number(offset?.textContent || 0) / divisions
        for (const start of starts.get(index) || []) {
          const at = Math.max(0, start + delta)
          const prior = changes.get(at)
          if (!prior || (explicit > 0 && !prior.explicit))
            changes.set(at, { q: at, bpm, explicit: explicit > 0 })
        }
      }
    }
  }
  return [...changes.values()]
}

export function scoreTempo(doc, bars, times, midi) {
  const changes = midi ?? xmlChanges(doc, bars)
  if (!midi && !changes.length) {
    for (const t of times)
      if (t.tempo > 0) changes.push({ q: t.qstamp, bpm: Number(t.tempo) })
  }
  const ordered = [...changes].sort((a, b) => a.q - b.q)
  if (!ordered.length || ordered[0].q > 0) ordered.unshift({ q: 0, bpm: 120 })
  return ordered
}

// The MIDI note getters, the cursor, the metronome and the playhead all use
// this header. Never derive a new tempo from the isolated part.
export function applyTempo(score, bars, times, changes) {
  const h = score.header
  const byTick = new Map()
  for (const { q, bpm } of changes) byTick.set(Math.round(q * h.ppq), bpm)
  const tempos = []
  for (const [ticks, bpm] of byTick)
    if (tempos.at(-1)?.bpm !== bpm) tempos.push({ ticks, bpm })
  const changed = h.tempos.length !== tempos.length || tempos.some(({ ticks, bpm }, i) =>
    ticks !== h.tempos[i].ticks || Math.round(60000000 / bpm) !== Math.round(60000000 / h.tempos[i].bpm))
  h.tempos = tempos
  h.update()
  for (const bar of bars) bar.time = h.ticksToSeconds(bar.q * h.ppq)
  for (const stamp of times) stamp.tstamp = 1000 * h.ticksToSeconds(stamp.qstamp * h.ppq)
  return changed
}
