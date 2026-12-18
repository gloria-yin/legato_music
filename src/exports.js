import { stop } from './playback.js'
import { modal, isPDF, B, row, esc } from './ui.js'
import { state } from './state.js'
function exportMenu() {
  stop()
  modal(
    '导出乐谱',
    (isPDF()
      ? B('pagePDF', 'file-text', '导出含页备注的 PDF')
      : row(
          '<input type="checkbox" id="withText" ' +
            (state.withText ? 'checked' : '') +
            '>PDF 包含小节文字',
        ) +
        row(
          '<input type="checkbox" id="withColor" ' +
            (state.withColor || state.cfg.acc ? 'checked' : '') +
            '>PDF 标色升降音符<input id="pdfColor" type="color" value="' +
            esc(state.cfg.color) +
            '">',
        ) +
        B(
          'pdf',
          'file-text',
          '导出当前' + (state.part < 0 ? '总谱' : '分谱') + ' PDF',
        ) +
        B('parts', 'files', '全部分谱 PDF（ZIP）') +
        B('mp3', 'audio-lines', '导出 MP3 · 当前速度与混音') +
        B('xml', 'file-music', state.current.semitones ? '原调 MusicXML' : '当前乐谱 MusicXML') +
        B('mid', 'music', '当前乐谱 MIDI')) +
      B('source', 'download', '下载原始文件') +
      (state.current.media ? B('media', 'headphones', '下载原曲') : ''),
  )
}
export { exportMenu }
