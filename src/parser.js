import { parse, $, all, txt } from './ui.js'
import { unzipSync, strFromU8, Midi } from '../lib/vendor.js'
import { midiXml } from './midi.js'
import { randomArt } from './library.js'
function spec(xml) {
  let d = parse(xml)
  if (d.documentElement.localName !== 'score-partwise' || !$('part measure', d))
    throw Error('请使用分部式 MusicXML')
  let parts = all('score-part', d)
  let names = parts.map((p, i) => {
    let n =
      txt(p, 'part-name') || txt(p, 'instrument-name') || '声部 ' + (i + 1)
    return (
      {
        piano: '钢琴',
        flute: '长笛',
        violin: '小提琴',
        guitar: '吉他',
        cello: '大提琴',
        clarinet: '单簧管',
        harp: '竖琴',
      }[n.toLowerCase()] || n
    )
  })
  if (!names.length) throw Error('没有声部')
  return {
    names,
    title: txt(d, 'work-title') || txt(d, 'movement-title'),
    author: txt(d, 'creator[type="composer"]') || txt(d, 'creator'),
    xml,
  }
}
async function convert(f) {
  let ext = f.name.split('.').pop().toLowerCase(),
    r = {
      id: crypto.randomUUID(),
      title: f.name.replace(/\.[^.]*$/, ''),
      author: '',
      art: randomArt(),
      kind: 'MusicXML',
      added: Date.now(),
      source: f,
      filename: f.name,
    }
  if (ext === 'pdf') {
    if (!(await f.slice(0, 100).text()).includes('%PDF'))
      throw Error('PDF 无效')
    return {
      ...r,
      kind: 'PDF',
      names: [],
    }
  }
  let x
  if (ext === 'mxl') {
    let z = unzipSync(new Uint8Array(await f.arrayBuffer())),
      path = $(
        'rootfile',
        parse(strFromU8(z['META-INF/container.xml'])),
      )?.getAttribute('full-path')
    x = strFromU8(z[path])
  } else if (['mid', 'midi'].includes(ext)) {
    let m = new Midi(await f.arrayBuffer())
    x = midiXml(m)
    r.kind = 'MIDI'
  } else x = await f.text()
  let v = spec(x)
  return {
    ...r,
    ...v,
    title: v.title || r.title,
  }
}
export { spec, convert }
