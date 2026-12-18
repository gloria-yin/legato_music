import { state } from './state.js'
import { modal, row, gap, opts, B, $, dlg } from './ui.js'
import { mountUpdates } from './updates.js'
function prefs() {
  document.body.dataset.theme = state.cfg.theme
  localStorage.legato = JSON.stringify(state.cfg)
}
function settings() {
  modal(
    '设置与备份',
    row(
      '阅读主题' +
        gap +
        '<select id="theme">' +
        opts(['暖纸', '白昼', '松林', '夜读'], state.cfg.theme) +
        '</select>',
    ) +
      [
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
              (state.cfg[k] ? 'checked' : '') +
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
      '<p class="muted">曲谱、标注和原曲仅保存在本设备的当前浏览器。更换设备或清理数据前，请导出 ZIP 备份。</p><p class="muted">Legato · Verovio 6.4.1 · GeneralUser GS</p>',
  )
  mountUpdates($('.stack', dlg))
  for (let k of ['resume', 'follow', 'instant', 'vol', 'theme'])
    $('#' + k).onchange = (e) => {
      state.cfg[k] =
        e.target.type === 'checkbox' ? e.target.checked : e.target.value
      prefs()
    }
}
export { prefs, settings }
