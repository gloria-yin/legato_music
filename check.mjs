import init from './lib/verovio-module.mjs'
import { VerovioToolkit } from './lib/verovio.mjs'
import { example, books } from './src/demo.js'
import { Midi } from './lib/vendor.js'
import assert from 'node:assert'
let v = new VerovioToolkit(await init())
for (let i = 0; i < 8; i++) {
  for (let pageWidth of [1150, 2020]) {
    v.setOptions({
      pageWidth,
      pageHeight: 1850,
      header: 'none',
      footer: 'none',
      svgViewBox: true,
    })
    assert(v.loadData(example(i)))
    let m = new Midi(Buffer.from(v.renderToMIDI(), 'base64'))
    let a = v
      .renderToTimemap({ includeMeasures: true })
      .filter((t) => t.measureOn)
    assert(m.duration > 10 && m.tracks.length >= books[i][3].split(' ').length)
    assert(a.every((t) => v.getPageWithElement(t.measureOn) >= 1))
    assert(v.renderToSVG(1).includes('class="note"'))
    console.log(i, pageWidth, m.duration.toFixed(1), a.length, v.getPageCount())
  }
}
v.destroy()
