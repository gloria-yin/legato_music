import { state } from './state.js'
import { parse, modal, esc, all, $, txt, B, isPDF, row, gap } from './ui.js'
import { pitchShift } from './notation.js'
import { stop } from './playback.js'
function info() {
  let r = state.current,
    d = r.xml && parse(r.xml)
  modal(
    r.title,
    '<p>' +
      esc(r.author || '未知作者') +
      '</p><p>' +
      esc(r.names.join(' · ')) +
      '</p><p>' +
      r.kind +
      '　' +
      state.pages +
      ' 页' +
      (d
        ? '　' +
          all('measure', $('part', d)).length +
          ' 小节　' +
          esc(txt(d, 'beats')) +
          '/' +
          esc(txt(d, 'beat-type')) +
          '　♩ = ' +
          Math.round(state.score.header.tempos[0]?.bpm || 120)
        : '') +
      '</p><p class="muted">' +
      esc(r.filename || '内置练习谱') +
      '</p><p>' +
      esc(r.notes) +
      '</p>' +
      (d
        ? all('creator,rights,movement-title,credit-words', d)
            .map((x) => '<small>' + esc(x.textContent) + '</small>')
            .join('')
        : '') +
      B('fav', 'heart', r.fav ? '取消收藏' : '收藏乐谱', r.fav ? 'fav' : '') +
      B('edit', 'square-pen', '编辑乐谱') +
      B('readsettings', 'settings', '阅读设置'),
  )
}
function transposeControls() {
  const choices = Array.from({ length: 25 }, (_, i) => {
    const value = i - 12
    const label = value === 0 ? '原调' : (value > 0 ? '+' : '') + value + ' 半音'
    return `<option value="${value}" ${value === pitchShift() ? 'selected' : ''}>${label}</option>`
  })
  return `<div>
    <label for="transpose">移调</label>
    <div class="transposeControls">
      <button type="button" id="pitchDown" aria-label="降低半音">−</button>
      <select id="transpose">${choices.join('')}</select>
      <button type="button" id="pitchUp" aria-label="升高半音">+</button>
      <button type="button" id="pitchReset">原调</button>
    </div>
    ${state.current.media ? '<small class="muted">关联原曲保留原音高，移调后请用自动演奏或钢琴试听。</small>' : ''}
  </div>`
}
function mark() {
  if (state.playing) stop()
  let n = isPDF() ? state.page : state.active + 1
  modal(
    '练习标注',
    (isPDF()
      ? ''
      : transposeControls() + row(
          '标出升降音符' +
            gap +
            '<input id="acc" type="checkbox" ' +
            (state.cfg.acc ? 'checked' : '') +
            '>',
        ) +
        row(
          '标注颜色' +
            gap +
            '<input type="color" id="color" value="' +
            esc(state.cfg.color) +
            '">',
        ) +
        row(
          '显示小节序号' +
            gap +
            '<input id="nums" type="checkbox" ' +
            (state.cfg.nums ? 'checked' : '') +
            '>',
        )) +
      `<label>第 ${n} ${isPDF() ? '页' : '小节'}<input id="comment" maxlength="40" placeholder="练习提示，留空可删除" value="${esc(state.current.marks?.[n])}"></label>` +
      B('marked', 'check', isPDF() ? '保存标注' : '应用并保存', 'primary') +
      Object.entries(state.current.marks || {})
        .filter(([k, v]) => v)
        .map(([k, v]) => B('goto' + +k, 'bookmark', +k + ' · ' + esc(v)))
        .join(''),
  )
  if (isPDF()) return
  const select = $('#transpose')
  function adjust(delta) {
    select.value = String(Number(select.value) + delta)
    $('#pitchDown').disabled = select.value === '-12'
    $('#pitchUp').disabled = select.value === '12'
    $('#pitchReset').disabled = select.value === '0'
  }
  $('#pitchDown').onclick = () => adjust(-1)
  $('#pitchUp').onclick = () => adjust(1)
  $('#pitchReset').onclick = () => adjust(-Number(select.value))
  select.onchange = () => adjust(0)
  adjust(0)
}
export { info, mark }
