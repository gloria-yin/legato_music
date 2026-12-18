export const books = [
  [
    '月光奏鸣曲',
    'L. van Beethoven',
    'Moonlight',
    '钢琴',
    64,
    '56 61 64 56 61 64 56 61|56 61 64 56 61 64 56 61|57 61 64 57 61 64 57 61|57 62 66 57 62 66 57 62|56 60 66 56 60 66 56 60|56 61 64 56 61 64 56 61|56 60 63 56 60 63 56 60|56 61 64 68 64 61 56 61',
    '37 35 33 30 32 37 32 37',
  ],
  [
    '致爱丽丝',
    'L. van Beethoven',
    'Für Elise',
    '钢琴',
    78,
    '76 75 76 75 76 71|74 72 69:3 60|64 69 71:3 64|68 71 72:3 64|76 75 76 75 76 71|74 72 69:3 60|64 69 71:3 64|72 71 69:4',
    '0 45 40 45 0 45 40 45',
  ],
  [
    '四季 · 春',
    'Antonio Vivaldi',
    'La Primavera',
    '小提琴 钢琴',
    106,
    '64 68 68 68 66 64 71:2|71 69 68 68 68 66 64:2|71 69 68 69 71 69 68 66|64:2 71:2 68:2 64:2|66 68 69 68 66 64 63 66|64:4 0:4',
    '40 45 47 40 47 40',
  ],
  [
    'D 大调卡农',
    'Johann Pachelbel',
    'Canon in D',
    '长笛 小提琴 大提琴',
    76,
    '78:4 76:4|74:4 73:4|71:4 69:4|71:4 73:4|74:4 73:4|71:4 69:4|67:4 66:4|67:4 64:4|62:2 66:2 69:2 67:2|66:2 62:2 66:2 64:2|62:2 59:2 62:2 69:2|67:2 71:2 69:2 67:2',
    '50 45 47 42 43 38 43 45',
  ],
  [
    '欢乐颂',
    'L. van Beethoven',
    'Ode to Joy',
    '吉他 长笛',
    92,
    '64:2 64:2 65:2 67:2|67:2 65:2 64:2 62:2|60:2 60:2 62:2 64:2|64:3 62 62:4|64:2 64:2 65:2 67:2|67:2 65:2 64:2 62:2|60:2 60:2 62:2 64:2|62:3 60 60:4',
    '48 43 48 43 48 43 48 48',
  ],
  [
    'G 大调小步舞曲',
    'Christian Petzold',
    'Menuet in G',
    '小提琴 钢琴',
    92,
    '74:2 67 69 71 72|74:2 67:2 67:2|76:2 72 74 76 78|79:2 67:2 67:2|72:2 74 72 71 69|71:2 72 71 69 67|66:2 67 69 71 67|69:4 0:2',
    '43 47 48 47 45 43 50 38',
  ],
  [
    '天鹅湖',
    'P. I. Tchaikovsky',
    'Swan Lake',
    '小提琴 竖琴',
    72,
    '78:4 71 73 74 76|78:3 74 78:4|74:3 71 74:2 71:2|67:2 74 73 71:4|78:4 71 73 74 76|78:3 74 78:4|74:3 71 74:2 71:2|67:2 74 73 71:4',
    '47 47 43 40 47 47 43 47',
  ],
  [
    '小星星变奏练习',
    'W. A. Mozart',
    'Variations',
    '长笛 钢琴',
    86,
    '72:2 72:2 79:2 79:2|81:2 81:2 79:4|77:2 77:2 76:2 76:2|74:2 74:2 72:4|79:2 79:2 77:2 77:2|76:2 76:2 74:4|79:2 79:2 77:2 77:2|76:2 76:2 74:4',
    '48 41 41 48 43 43 43 43',
  ],
]
export const timbres = {
  钢琴: 0,
  小提琴: 40,
  长笛: 73,
  吉他: 24,
  大提琴: 42,
  单簧管: 71,
  竖琴: 46,
  弦乐: 48,
}
export function example(i) {
  let [title, author, en, ins, bpm, m, b] = books[i],
    names = ins.split(' '),
    bars = m.split('|'),
    bass = b.split(' '),
    len = [1, 5].includes(i) ? 6 : 8
  function note(x, staff = 1, index = 0) {
    let [p, d = 1] = x.split(':').map(Number),
      k = p % 12,
      alter = [1, 3, 6, 8, 10].includes(k)
    return (
      '<note>' +
      (p
        ? '<pitch><step>' +
          'CCDDEFFGGAAB'[k] +
          '</step>' +
          (alter ? '<alter>1</alter>' : '') +
          '<octave>' +
          (Math.floor(p / 12) - 1) +
          '</octave></pitch>'
        : '<rest/>') +
      '<duration>' +
      (i === 0 ? (staff === 1 ? 2 : 24) : d) +
      '</duration><type>' +
      ['', 'eighth', 'quarter', 'quarter', 'half', '', 'half', '', 'whole'][d] +
      '</type>' +
      ([3, 6].includes(d) ? '<dot/>' : '') +
      (alter && i !== 0 ? '<accidental>sharp</accidental>' : '') +
      (i === 0 && staff === 1
        ? '<time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification>'
        : '') +
      '<staff>' +
      staff +
      '</staff>' +
      (i === 0 && staff === 1 && index % 3 !== 1
        ? '<notations><tuplet type="' +
          (index % 3 === 0 ? 'start' : 'stop') +
          '"/></notations>'
        : '') +
      '</note>'
    )
  }
  return (
    '<?xml version="1.0" encoding="UTF-8"?><score-partwise version="3.1"><work><work-title>' +
    title +
    '</work-title></work><identification><creator type="composer">' +
    author +
    '</creator></identification><part-list>' +
    names
      .map(
        (n, j) =>
          `<score-part id="P${j}"><part-name>${n}</part-name><score-instrument id="I${j}"><instrument-name>${n}</instrument-name></score-instrument><midi-instrument id="I${j}"><midi-channel>${j + 1}</midi-channel><midi-program>${timbres[n] + 1}</midi-program></midi-instrument></score-part>`,
      )
      .join('') +
    '</part-list>' +
    names
      .map((n, j) => {
        let low = j && !(i === 3 && j === 1) && i !== 4,
          grand = names.length === 1
        return (
          '<part id="P' +
          j +
          '">' +
          Array.from({ length: bars.length * 2 }, (_, a) => {
            let l = bass[(a * 2) % bass.length],
              r = bass[(a * 2 + 1) % bass.length],
              line = bars[a % bars.length]
            if (i === 0)
              line =
                line +
                ' ' +
                line.split(' ')[2] +
                ' ' +
                line.split(' ').slice(0, 3).join(' ')
            if (i === 3 && j === 1)
              line = a < 2 ? '0:8' : bars[(a - 2) % bars.length]
            if (i === 4 && !j) low = true
            return (
              '<measure number="' +
              (a + 1) +
              '">' +
              (a
                ? ''
                : `<attributes><divisions>${i === 0 ? 6 : 2}</divisions>${i === 0 ? '<key><fifths>4</fifths></key>' : ''}<time><beats>${len / 2}</beats><beat-type>4</beat-type></time>${grand ? '<staves>2</staves>' : ''}<clef number="1"><sign>${low ? 'F' : 'G'}</sign><line>${low ? 4 : 2}</line></clef>${grand ? '<clef number="2"><sign>F</sign><line>4</line></clef>' : ''}</attributes>${j ? '' : '<direction><direction-type><words>' + (i === 0 ? 'Adagio' : bpm > 100 ? 'Allegretto' : 'Andante') + '</words></direction-type><sound tempo="' + bpm + '"/></direction>'}`) +
              (low
                ? note(l + ':' + len / 2) + note(r + ':' + len / 2)
                : line
                    .split(' ')
                    .map((x, h) => note(x, 1, h))
                    .join('')) +
              (grand
                ? '<backup><duration>' +
                  (i === 0 ? 24 : len) +
                  '</duration></backup>' +
                  note(bass[a % bass.length] + ':' + len, 2)
                : '') +
              '</measure>'
            )
          }).join('') +
          '</part>'
        )
      })
      .join('') +
    '</score-partwise>'
  )
}
