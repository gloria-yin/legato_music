import { modal, esc, I, B, all, dlg } from './ui.js'
import { state } from './state.js'
import { timbres } from './demo.js'
import { stop, start } from './playback.js'
function mixer() {
  modal(
    '声部混音',
    state.tracks
      .map(
        (t, i) =>
          `<div><div class="row"><strong class="grow cut">${esc(t.name)}</strong><select data-i="${i}" data-k="sound">${Object.entries(
            timbres,
          )
            .map(
              ([n, v]) =>
                '<option value="' +
                v +
                '" ' +
                (v === t.sound ? 'selected' : '') +
                '>' +
                n +
                '</option>',
            )
            .join(
              '',
            )}</select></div><div class="row">${I('volume-2')}<input class="grow" type="range" data-i="${i}" data-k="vol" value="${t.vol}">${B('solo' + i, '', '独奏', t.solo ? 'primary' : 'outline') + B('mute' + i, '', '静音', t.mute ? 'primary' : 'outline')}</div></div>`,
      )
      .join('') +
      B(
        'play',
        state.playing ? 'pause' : 'play',
        state.playing ? '暂停试听' : '播放试听',
        'primary',
      ),
  )
  all('[data-k]', dlg).forEach(
    (el) =>
      (el.onchange = () => {
        state.tracks[+el.dataset.i][el.dataset.k] = +el.value
        if (state.playing) {
          stop()
          start()
        }
      }),
  )
}
export { mixer }
