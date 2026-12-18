import { state } from './state.js'
import { modal, row, gap, opts, B, $, dlg } from './ui.js'
import { mountUpdates } from './updates.js'
function prefs() {
  document.body.dataset.theme = state.cfg.theme
  localStorage.legato = JSON.stringify(state.cfg)
}
function settings(onReadingChange) {
  modal(
    '设置与备份',
    row(
      '阅读主题' +
        gap +
        '<select id="theme">' +
        opts(['暖纸', '白昼', '松林', '夜读'], state.cfg.theme) +
        '</select>',
    ) +
      row(
        '普通读谱方式' + gap +
        '<select id="readingMode" aria-label="普通读谱方式">' +
        opts(['翻页', '连续下滑'], state.cfg.continuous ? '连续下滑' : '翻页') +
        '</select>',
      ) +
      [
        ['spread', '横屏双页（翻页和连续下滑）'],
        ['resume', '记住上次练习位置'],
        ['follow', '播放时跟随乐谱'],
        ['instant', '点击小节立即播放'],
      ]
        .map(([k, t]) =>
          row(
            t +
              gap +
              '<input type="checkbox" id="' +
              k +
              '" ' +
              ((k === 'spread' ? state.cfg.spread !== false : state.cfg[k]) ? 'checked' : '') +
              '>',
          ),
        )
        .join('') +
      row(
        '播放音量' +
          gap +
          '<input id="vol" type="range" value="' +
          state.cfg.vol +
          '">',
      ) +
      B('backup', 'download', '导出全部资料（' + state.data.length + ' 本）') +
      B('restore', 'upload', '导入备份') +
      '<p class="muted">Legato · Verovio 6.4.1 · GeneralUser GS</p>',
  )
  mountUpdates($('.stack', dlg))
  $('#readingMode').onchange = (event) => {
    state.cfg.continuous = event.target.value === '连续下滑'
    prefs()
    onReadingChange?.()
  }
  for (let k of ['spread', 'resume', 'follow', 'instant', 'vol', 'theme'])
    $('#' + k).onchange = (e) => {
      state.cfg[k] =
        e.target.type === 'checkbox' ? e.target.checked : e.target.value
      prefs()
      if (k === 'spread') onReadingChange?.()
    }
}
export { prefs, settings }
