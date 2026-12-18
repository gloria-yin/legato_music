import { state } from './state.js'
import { printXml, alteredIDs, safeSVG, transposeOption } from './notation.js'
import { all, serial, modal, dlg, $, download, close } from './ui.js'
import { zipSync } from '../lib/vendor.js'
async function makePDF(i) {
  let { jsPDF } = await import('../lib/pdf.js'),
    v = new state.kit.constructor(state.vm)
  try {
    v.setOptions({
      transpose: transposeOption(),
      pageWidth: 2100,
      pageHeight: 2700,
      header: 'none',
      footer: 'none',
      svgViewBox: true,
      breaks: 'auto',
    })
    if (!v.loadData(printXml(i))) throw Error('无法生成分谱')
    let altered = alteredIDs(v)
    let out = new jsPDF(),
      canvas = document.createElement('canvas')
    canvas.width = 2100
    canvas.height = 2970
    let c = canvas.getContext('2d')
    for (let j = 1; j <= v.getPageCount(); j++) {
      let svg = safeSVG(v.renderToSVG(j))
      if (state.withColor)
        for (let n of all('.note', svg))
          if (altered.has(n.id))
            for (let el of [n, ...all('*', n)]) {
              el.style.color = state.printColor
              el.style.fill = state.printColor
              el.style.stroke = state.printColor
            }
      svg.setAttribute('width', 2100)
      svg.setAttribute('height', 2700)
      let img = new Image(),
        u = URL.createObjectURL(
          new Blob([serial(svg)], {
            type: 'image/svg+xml',
          }),
        )
      img.src = u
      await img.decode()
      URL.revokeObjectURL(u)
      c.fillStyle = '#fff'
      c.fillRect(0, 0, 2100, 2970)
      c.fillStyle = '#151515'
      c.textAlign = 'center'
      c.font = 'bold 68px serif'
      c.fillText(state.current.title, 1050, 100, 1900)
      c.font = '36px sans-serif'
      c.fillText(
        (i < 0 ? '总谱' : state.current.names[i]) +
          '    ' +
          state.current.author,
        1050,
        164,
        1900,
      )
      c.drawImage(img, 0, 174)
      c.fillText(String(j), 1050, 2910)
      if (j > 1) out.addPage()
      out.addImage(canvas.toDataURL('image/jpeg', 0.94), 'JPEG', 0, 0, 210, 297)
    }
    return out.output('blob')
  } finally {
    v.destroy()
  }
}
async function exportPDF(allParts = false) {
  modal('正在排版 PDF', '<p id="status">正在准备…</p>')
  if (allParts) {
    let z = {}
    for (let i = 0; i < state.current.names.length; i++) {
      if (!dlg.open || !$('#status')) return
      $('#status').textContent =
        '分谱 ' + (i + 1) + ' / ' + state.current.names.length
      z[i + 1 + '-' + state.current.names[i].replace(/[\\/]/g, '_') + '.pdf'] =
        new Uint8Array(await (await makePDF(i)).arrayBuffer())
    }
    download(new Blob([zipSync(z)]), state.current.title + '-分谱.zip')
  } else
    download(
      await makePDF(state.part),
      state.current.title +
        '-' +
        (state.part < 0 ? '总谱' : state.current.names[state.part]) +
        '.pdf',
    )
  close()
}
async function annotatedPages() {
  let { jsPDF } = await import('../lib/pdf.js'),
    out
  modal('导出页备注', '<p id="status">正在生成 PDF…</p>')
  for (let j = 1; j <= state.pdf.numPages; j++) {
    if (!$('#status')) return
    $('#status').textContent = '第 ' + j + ' / ' + state.pdf.numPages + ' 页'
    let sheet = await state.pdf.getPage(j),
      v = sheet.getViewport({
        scale:
          2000 /
          sheet.getViewport({
            scale: 1,
          }).width,
      }),
      c = document.createElement('canvas'),
      g = c.getContext('2d')
    c.width = v.width
    c.height = v.height + 100
    g.fillStyle = 'white'
    g.fillRect(0, 0, c.width, c.height)
    await sheet.render({
      canvasContext: g,
      viewport: v,
      transform: [1, 0, 0, 1, 0, 100],
    }).promise
    g.fillStyle = state.cfg.color
    g.font = '42px sans-serif'
    g.fillText(state.current.marks?.[j] || '', 65, 65, 1870)
    let size = [210, (210 * c.height) / c.width],
      orientation = size[1] > 210 ? 'p' : 'l'
    if (!out)
      out = new jsPDF({
        format: size,
        orientation,
      })
    else out.addPage(size, orientation)
    out.addImage(c.toDataURL('image/jpeg', 0.94), 'JPEG', 0, 0, ...size)
  }
  out.save(state.current.title + '-页备注.pdf')
  close()
}
export { makePDF, exportPDF, annotatedPages }
