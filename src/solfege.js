import { all, $, parse, serial, B, gap, row } from './ui.js'

const names = { c: 'do', d: 're', e: 'mi', f: 'fa', g: 'so', a: 'la', b: 'si' }
const accidentals = { s: '♯', f: '♭', ss: '♯♯', x: '♯♯', ff: '♭♭', n: '♮' }
const xmlNS = 'http://www.w3.org/XML/1998/namespace'

export function nameSettings(record) {
  const mode = record.solfege?.mode
  return row('唱名' + gap + `<select id="nameMode" aria-label="演奏唱名">
    <option value="off">关闭</option>
    <option value="bass" ${mode === 'bass' ? 'selected' : ''}>自动 · 低音区</option>
    <option value="manual" ${mode === 'manual' ? 'selected' : ''}>手动 · 自选音符</option>
  </select>`) + '<div id="nameTools" hidden>' +
    B('editNames', 'pencil-line', '修改标注') + '</div>'
}

export function savedNames(record) {
  return new Set(Array.isArray(record.solfege?.keys) ? record.solfege.keys : [])
}

// Stable source addresses survive wrapping, transposition and extraction of a part.
export function addressNotes(doc, partIndex) {
  for (const [i, part] of all('part', doc).entries()) {
    let index = 0
    for (const note of all('note', part)) {
      if (!$('pitch', note)) continue
      note.id = 'lgp' + (partIndex < 0 ? i : partIndex) + 'n' + index++
    }
  }
}

function syllable(note) {
  const pitch = names[note.getAttribute('pname')]
  if (!pitch) return ''
  const acc = $('accid', note) || note
  const sign = acc.getAttribute('accid') || acc.getAttribute('accid.ges') || note.getAttribute('accid.ges')
  return (accidentals[sign] || '') + pitch
}

// Reuse the engraver's lyric spacing, after transposition. Give simultaneous
// voices and chord members separate rows below any existing words.
export function engraveNames(v, mode, chosen, editing) {
  const mei = parse(v.getMEI())
  const clefs = new Map(), lanes = new Map(), lyrics = new Map(), items = []
  const attr = (el, name) => el?.getAttribute(name)
  for (const node of all('clef, note, verse', mei)) {
    const staff = attr(node, 'staff') || attr(node.closest('staff, staffDef'), 'n')
    if (!staff) continue
    if (node.localName === 'clef') {
      clefs.set(staff, attr(node, 'shape'))
      continue
    }
    if (node.localName === 'verse') {
      lyrics.set(staff, Math.max(lyrics.get(staff) || 0, Number(attr(node, 'n')) || 1))
      continue
    }
    const key = attr(node, 'xml:id')
    if (!/^lgp\d+n\d+$/.test(key)) continue
    const bass = clefs.get(staff) === 'F' || Number(attr(node, 'oct')) < 4
    if (!editing && !(mode === 'bass' ? bass : chosen.has(key))) continue
    const text = syllable(node)
    if (!text) continue
    const event = node.closest('chord') || node
    const voice = attr(node.closest('layer'), 'n') || '1'
    if (!lanes.has(staff)) lanes.set(staff, new Map())
    const voices = lanes.get(staff)
    const previous = items.at(-1)
    const rank = previous?.event === event ? previous.rank + 1 : 0
    voices.set(voice, Math.max(voices.get(voice) || 0, rank + 1))
    items.push({ staff, voice, rank, event, key, text })
  }
  if (!items.length) return
  for (const { staff, voice, rank, event, key, text } of items) {
    let line = (lyrics.get(staff) || 0) + 1
    for (const [id, count] of lanes.get(staff)) {
      if (id === voice) break
      line += count
    }
    const verse = mei.createElementNS(event.namespaceURI, 'verse')
    verse.setAttributeNS(xmlNS, 'xml:id', 'sing-' + key)
    verse.setAttribute('n', String(line + rank))
    const syl = mei.createElementNS(event.namespaceURI, 'syl')
    syl.textContent = text
    verse.append(syl)
    event.append(verse)
  }
  v.setOptions({ transpose: '', lyricTopMinMargin: 3, lyricWordSpace: 2 })
  if (!v.loadData(serial(mei))) throw Error('唱名排版失败')
}

export function bindNames(svg, edit) {
  const notes = edit && new Map(all('.note', svg).map(n => [n.id, n]))
  for (const label of all('.verse[id^="sing-lgp"]', svg)) {
    label.classList.add('singName')
    if (!edit) continue
    const key = label.id.slice(5)
    const note = notes.get(key)
    if (!note) continue
    edit.pairs.set(key, { label, note })
    note.dataset.sing = label.dataset.sing = key
    paintName(edit, key)
  }
}
function paintName(edit, key) {
  const { label, note } = edit.pairs.get(key)
  label.style.visibility = edit.keys.has(key) ? 'visible' : 'hidden'
  note.classList.toggle('selectedTone', edit.keys.has(key))
}
export function toggleName(edit, e) {
  if (edit.saving) return
  const el = document.elementFromPoint(e.clientX, e.clientY)
  let key = el?.closest('[data-sing]')?.dataset.sing
  if (!key) {
    let distance = e.pointerType === 'mouse' ? 12 : 22
    const svg = el?.closest('.leaf')?.querySelector('svg')
    if (!svg) return
    for (const head of all('.note[data-sing] .notehead', svg)) {
      const b = head.getBoundingClientRect()
      const d = Math.hypot(e.clientX - b.x - b.width / 2, e.clientY - b.y - b.height / 2)
      if (d < distance) {
        distance = d
        key = head.closest('[data-sing]').dataset.sing
      }
    }
  }
  if (!edit.pairs.has(key)) return
  if (edit.keys.has(key)) edit.keys.delete(key)
  else edit.keys.add(key)
  paintName(edit, key)
  $('#nameCount').textContent = edit.keys.size
}
