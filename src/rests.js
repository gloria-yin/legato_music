import { $, all, txt } from './ui.js'

const minimumRestBars = 4

// Keep every source measure for playback and MusicXML export.
function groupRests(doc, marks) {
  let part = $('part', doc)
  if (!part || all('staves', part).some((el) => Number(el.textContent) > 1)) return
  let divisions = 1, beats = 0, run = []
  function finish() {
    if (run.length >= minimumRestBars) {
      let first = run[0]
      let attrs = $('attributes', first)
      if (!attrs) {
        attrs = doc.createElement('attributes')
        first.insertBefore(attrs, first.firstElementChild)
      }
      let style = doc.createElement('measure-style')
      let rest = doc.createElement('multiple-rest')
      rest.setAttribute('use-symbols', 'no')
      rest.textContent = String(run.length)
      style.append(rest)
      attrs.append(style)
    }
    run = []
  }
  let covered = 0
  for (let [i, measure] of all('measure', part).entries()) {
    divisions = Number(txt(measure, 'attributes > divisions')) || divisions
    let meter = $('attributes > time', measure)
    if (meter) {
      beats = all('beats', meter).reduce((total, el) => {
        let count = el.textContent.split('+').reduce((sum, n) => sum + Number(n), 0)
        return total + 4 * count / Number(el.nextElementSibling?.textContent)
      }, 0)
    }
    let existing = Number(txt(measure, 'multiple-rest'))
    if (existing > 0) covered = existing
    if (covered > 0) {
      finish()
      covered--
      continue
    }
    let notes = all('note', measure)
    let duration = notes.reduce((sum, note) => sum + Number(txt(note, 'duration')), 0)
    let whole = notes.length === 1 && $('rest[measure="yes"]', notes[0])
    let fullLength = beats > 0 && Math.abs(duration - beats * divisions) < 0.001
    let unsafe = measure.getAttribute('implicit') === 'yes' || marks?.[i + 1] ||
      $('pitch, unpitched, grace, cue, chord, backup, forward, harmony, figured-bass, notations, lyric, measure-style', measure)
    if (unsafe || !notes.length || notes.some((n) => !$('rest', n)) ||
        !(fullLength || (whole && !beats))) {
      finish()
      continue
    }
    // Directions at the start remain visible on the first bar of a new group.
    let firstNote = notes[0]
    let afterNote = (node) => !!(firstNote.compareDocumentPosition(node) & 4)
    if (all('direction, sound, attributes', measure).some(afterNote) ||
        all('direction > offset', measure).some((el) => Number(el.textContent) !== 0) ||
        $('barline[location="middle"]', measure)) {
      finish()
      continue
    }
    if ($('direction, sound, key, time, clef, transpose, barline[location="left"]', measure))
      finish()
    run.push(measure)
    if ($('barline:not([location="left"])', measure)) finish()
  }
  finish()
}

// Map the engraved block back to its original bar numbers, including repeats.
function measureSpans(mei) {
  let number = 1, spans = new Map()
  for (let measure of all('measure', mei)) {
    let count = Number($('multiRest', measure)?.getAttribute('num')) || 1
    spans.set(measure.getAttribute('xml:id'), { number, count })
    number += count
  }
  return spans
}
function expandRests(bars, spans, end) {
  return bars.flatMap((bar, index) => {
    let span = spans.get(bar.id)
    if (!span) return [bar]
    let next = bars[index + 1] || end
    return Array.from({ length: span.count }, (_, offset) => ({
      ...bar,
      printed: span.number,
      sourceIndex: span.number - 1 + offset,
      time: bar.time + (next.time - bar.time) * offset / span.count,
      q: bar.q + (next.q - bar.q) * offset / span.count,
    }))
  })
}
export { groupRests, measureSpans, expandRests }
