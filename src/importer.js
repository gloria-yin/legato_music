import { state } from './state.js'
import { modal, esc, row, B, $, close, toast } from './ui.js'
import { convert } from './parser.js'
import { save } from './database.js'
import { prefs } from './settings.js'
import { reset } from './library.js'
function review(items, errors = [], settings) {
  state.incomingCfg = settings
  let seen = new Set()
  state.pending = []
  for (let r of items) {
    let key = keyOf(r)
    if (seen.has(key)) {
      errors.push(r.title + '（批次内重复）')
      continue
    }
    seen.add(key)
    state.pending.push({
      ...r,
      dup: state.data.find((x) => x.id === r.id || keyOf(x) === key)?.id,
    })
  }
  let n = state.pending.filter((x) => x.dup).length
  modal(
    '确认导入',
    `<p>共 ${state.pending.length} 本乐谱，新增 ${state.pending.length - n} 本，重复 ${n} 本。</p><div style="max-height:30vh;overflow:auto">${state.pending.map((r) => '<p>' + esc(r.title) + (r.dup ? ' · 已存在' : '') + '</p>').join('')}${errors.map((x) => '<p class="danger">' + esc(x) + '</p>').join('')}</div>` +
      (n
        ? '<label>重复乐谱<select id="dup"><option>跳过</option><option>覆盖</option></select></label>'
        : '') +
      (settings
        ? row(
            '<input type="checkbox" checked id="settingsCopy">同时恢复阅读设置',
          )
        : '') +
      (state.pending.length || settings
        ? B('commit', 'check', '确认导入', 'primary')
        : '请选择可用的乐谱文件。'),
  )
}
const keyOf = (r) => (r.title + '|' + r.author).trim().toLowerCase()
async function batch(files) {
  modal('解析乐谱', '请稍候…')
  let a = [],
    errors = []
  for (let f of files)
    try {
      a.push(await convert(f))
    } catch (e) {
      errors.push(f.name + ' · ' + e.message)
    }
  review(a, errors)
}
async function commit() {
  let a = state.pending
    .filter((r) => !r.dup || $('#dup').value === '覆盖')
    .map(({ dup, ...r }) => ({
      ...r,
      id: dup || r.id,
    }))
  await save(a)
  state.data = state.data.filter((x) => !a.some((r) => r.id === x.id)).concat(a)
  if ($('#settingsCopy')?.checked) {
    state.cfg = {
      ...state.cfg,
      ...state.incomingCfg,
    }
    prefs()
  }
  state.pending = []
  close()
  reset()
  toast('已导入 ' + a.length + ' 本乐谱')
}
function askImport() {
  modal(
    '导入乐谱',
    B('files', 'upload', '选择文件或拖放到这里', 'drop') +
      '<p class="muted">支持批量导入 XML、MusicXML、MXL、MID、MIDI 和 PDF。MIDI 按十六分音符近似转谱，PDF 仅支持翻页、页备注和原曲。</p>' +
      B('restore', 'folder-open', '从 ZIP 备份恢复'),
  )
}
export { review, keyOf, batch, commit, askImport }
