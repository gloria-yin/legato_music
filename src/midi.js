import { esc } from './ui.js'
function midiXml(m) {
  let tr = m.tracks.filter((t) => t.notes.length)
  if (!tr.length) throw Error('MIDI 没有音符')
  let pp = m.header.ppq,
    unit = pp / 4,
    beats = m.header.timeSignatures[0]?.timeSignature || [4, 4],
    size = (beats[0] * 16) / beats[1],
    count = Math.ceil(m.durationTicks / unit / size)
  if (!Number.isInteger(size) || count > 4000)
    throw Error('拍号或曲长超出转换范围')
  let names = tr.map((t, i) => t.name || t.instrument.name || '声部 ' + (i + 1))
  return (
    '<score-partwise version="3.1"><part-list>' +
    names
      .map(
        (n, j) =>
          `<score-part id="P${j}"><part-name>${esc(n)}</part-name><midi-instrument id="I${j}"><midi-channel>${(j % 16) + 1}</midi-channel><midi-program>${tr[j].instrument.number + 1}</midi-program></midi-instrument></score-part>`,
      )
      .join('') +
    '</part-list>' +
    tr
      .map((t, j) => {
        let a = Array.from(
          {
            length: count,
          },
          () => ({}),
        )
        for (let n of t.notes) {
          let start = Math.round(n.ticks / unit),
            end = Math.max(
              start + 1,
              Math.round((n.ticks + n.durationTicks) / unit),
            )
          for (let b = start; b < end && b < count * size; b++)
            (a[Math.floor(b / size)][b % size] ??= []).push(n)
        }
        return (
          '<part id="P' +
          j +
          '">' +
          a
            .map((bar, k) => {
              let line =
                '<measure number="' +
                (k + 1) +
                '">' +
                (k
                  ? ''
                  : `<attributes><divisions>4</divisions><time><beats>${beats[0]}</beats><beat-type>${beats[1]}</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes><direction><direction-type><words>♩</words></direction-type><sound tempo="${m.header.tempos[0]?.bpm || 120}"/></direction>`)
              for (let i = 0; i < size;) {
                let ns = bar[i] || [],
                  l = 1
                while (
                  i + l < size &&
                  (bar[i + l] || []).length === ns.length &&
                  ns.every((n, h) => bar[i + l][h] === n)
                )
                  l++
                let len = [16, 8, 4, 2, 1].find((x) => x <= l)
                for (let [q, n] of (ns.length ? ns : [null]).entries()) {
                  let p = n?.midi,
                    c = p % 12,
                    st = n && Math.round(n.ticks / unit) < k * size + i,
                    en =
                      n &&
                      Math.round((n.ticks + n.durationTicks) / unit) >
                        k * size + i + len
                  line +=
                    '<note>' +
                    (q ? '<chord/>' : '') +
                    (n
                      ? '<pitch><step>' +
                        'CCDDEFFGGAAB'[c] +
                        '</step>' +
                        ([1, 3, 6, 8, 10].includes(c)
                          ? '<alter>1</alter>'
                          : '') +
                        '<octave>' +
                        (Math.floor(p / 12) - 1) +
                        '</octave></pitch>'
                      : '<rest/>') +
                    '<duration>' +
                    len +
                    '</duration>' +
                    (st ? '<tie type="stop"/>' : '') +
                    (en ? '<tie type="start"/>' : '') +
                    '<type>' +
                    {
                      1: '16th',
                      2: 'eighth',
                      4: 'quarter',
                      8: 'half',
                      16: 'whole',
                    }[len] +
                    '</type><notations>' +
                    (st ? '<tied type="stop"/>' : '') +
                    (en ? '<tied type="start"/>' : '') +
                    '</notations></note>'
                }
                i += len
              }
              return line + '</measure>'
            })
            .join('') +
          '</part>'
        )
      })
      .join('') +
    '</score-partwise>'
  )
}
export { midiXml }
