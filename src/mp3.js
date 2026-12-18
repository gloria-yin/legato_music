import { stop } from './playback.js'
import { modal, dlg, $, download, close } from './ui.js'
import { prepare, tone } from './audio.js'
import { state } from './state.js'
import { Mp3Encoder } from '../lib/vendor.js'
async function mp3() {
  stop()
  modal('导出 MP3', '<p id="status">准备音色…</p>')
  await prepare()
  if (!state.events.length) throw Error('无可导出音符，请检查静音设置')
  let sr = 32000,
    encoder = new Mp3Encoder(1, sr, 128),
    parts = [],
    dur = state.duration / state.rate + 0.5,
    filename = state.current.title
  for (let from = 0; from < dur; from += 18) {
    if (!dlg.open || !$('#status')) return
    $('#status').textContent =
      '正在渲染 ' + Math.floor((from / dur) * 100) + '%'
    let lead = Math.min(8, from),
      len = Math.min(dur - from, 18),
      c = new OfflineAudioContext(1, Math.ceil((len + lead) * sr), sr)
    for (let { t, n, time } of state.events) {
      let w = time / state.rate - from + lead
      if (w >= 0 && w < lead + len && w + n.duration / state.rate + 0.5 >= lead)
        tone(c, c.destination, t, n, w, n.duration / state.rate)
    }
    let a = (await c.startRendering()).getChannelData(0).subarray(lead * sr)
    for (let j = 0; j < a.length; j += 1152)
      parts.push(
        encoder.encodeBuffer(
          Int16Array.from(
            a.subarray(j, j + 1152),
            (x) => Math.max(-1, Math.min(1, x * 1.85)) * 32767,
          ),
        ),
      )
    await new Promise((ok) => setTimeout(ok, 1))
  }
  parts.push(encoder.flush())
  download(
    new Blob(parts, {
      type: 'audio/mpeg',
    }),
    filename + '.mp3',
  )
  close()
}
export { mp3 }
