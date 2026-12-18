import { nameSettings, savedNames, toggleName } from './solfege.js'
import { watchScreen } from './display.js'
import { practiceTimer } from './practice.js'
import { stop, seek } from './playback.js'
import {
  $,
  B,
  esc,
  gap,
  main,
  isPDF,
  all,
  modal,
  I,
  row,
  toast,
  close,
} from './ui.js'
import { state } from './state.js'
import {
  stageProgress,
  showSpeed,
  pauseFlow,
  stageTurn,
  startFlow,
  stageGo,
} from './pagination.js'
import { stageDraw } from './performance-layout.js'
import { turn, resizeReader } from './reader.js'
import { save } from './database.js'
import { prefs } from './settings.js'
function enterStage() {
  stop()
  $('#player video,#player audio')?.pause()
  const el = document.createElement('section')
  el.id = 'stage'
  el.innerHTML = `<div class="stageHead">
    ${B('leave', 'chevron-left', '退出', '', '退出演奏模式')}
    <div class="grow cut"><strong>${esc(state.current.title)}</strong><small> · ${esc(state.part < 0 ? '演奏模式' : state.current.names[state.part])}</small></div>
    <div class="practiceTime" title="本曲累计练习时长">
      <span>累计</span><time id="practiceTime" role="timer" aria-label="本曲累计练习时长"></time>
    </div>
    <button data-a="locate" id="folio" title="跳转页码"></button>
    <div id="flowControls" class="row">
      <div id="running"></div>
      <label class="row" title="向右加快滚动">
        <input id="flowSpeed" type="range" min="4" max="120" dir="rtl" aria-label="每屏滚动秒数">
        <span id="flowTime"></span>
      </label>
    </div>
    ${B('options', 'settings-2', '设置', '', '演奏设置')}
    <div class="stageProgress"></div>
  </div><div class="nameBar">
    ${B('cancelNames', '', '取消')}
    <div class="grow">手动唱名 · <strong id="nameCount"></strong><small>点音符添加或取消，上下滑动看谱</small></div>
    ${B('saveNames', '', '保存', 'primary')}
  </div><div id="roll"></div>`
  main.append(el)
  $('.reader').hidden = true
  $('.reader').inert = true
  const o = {
    mode: 'flow',
    split: 50,
    awake: true,
    seconds: 24,
    marks: true,
    acc: state.cfg.acc,
    nums: state.cfg.nums,
    color: state.cfg.color,
    ...state.cfg.stage,
  }
  o.split = Math.min(75, Math.max(25, Number(o.split) || 50))
  o.seconds = Math.min(120, Math.max(4, Number(o.seconds) || 24))
  if (!/^#[0-9a-f]{6}$/i.test(o.color)) o.color = '#c24836'
  state.stage = {
    el,
    o,
    roll: $('#roll'),
    index: 0,
    raf: 0,
    seq: 0,
    kit: null,
    frames: [],
    observer: null,
  }
  const s = state.stage
  if (o.awake) s.releaseScreen = watchScreen()
  s.stopTimer = practiceTimer(state.current, $('#practiceTime'))
  s.roll.onscroll = () => state.stage === s && stageProgress()
  $('#flowSpeed').oninput = (event) => {
    o.seconds = Number(event.target.value)
    showSpeed()
    state.cfg.stage = { ...o }
    prefs()
  }
  s.roll.onwheel = () => pauseFlow()
  let pointer
  s.roll.onpointerdown = (e) => {
    pauseFlow()
    pointer = e.isPrimary && e.button === 0
      ? { id: e.pointerId, x: e.clientX, y: e.clientY }
      : null
    if (pointer) s.roll.setPointerCapture(e.pointerId)
  }
  s.roll.onpointercancel = () => { pointer = null }
  s.roll.onpointerup = (e) => {
    let start = pointer
    pointer = null
    if (!start || start.id !== e.pointerId) return
    let dx = e.clientX - start.x, dy = e.clientY - start.y
    if (s.edit) {
      if (Math.hypot(dx, dy) <= 10) toggleName(s.edit, e)
      return
    }
    if (Math.abs(dx) > 65 && Math.abs(dy) < 40) {
      stageTurn(dx < 0 ? 1 : -1)
      return
    }
    if (Math.hypot(dx, dy) > 10) return
    let box = s.roll.getBoundingClientRect()
    stageTurn(e.clientX < box.left + box.width / 2 ? -1 : 1)
  }
  stageDraw(
    isPDF()
      ? {
          index: state.page - 1,
        }
      : {
          bar: printedBar(state.active),
        },
  )
  s.resize = () => {
    clearTimeout(s.timer)
    s.timer = setTimeout(() => {
      if (state.stage === s && s.frames.length) stageDraw(stageLocation())
    }, 220)
  }
  window.addEventListener('resize', s.resize)
  s.visibility = () => {
    if (document.hidden) pauseFlow()
  }
  document.addEventListener('visibilitychange', s.visibility)
}
function printedBar(i) {
  if (state.bars[i]?.printed) return state.bars[i].printed
  const ids = [...new Set(state.bars.map((b) => b.id))]
  return ids.indexOf(state.bars[i]?.id) + 1
}
function stageLocation() {
  const s = state.stage,
    f = s.frames[s.index]
  if (!f)
    return {
      index: 0,
    }
  const fraction = Math.max(
    0,
    (s.roll.scrollTop - f.offsetTop) / Math.max(1, f.offsetHeight),
  )
  const top = s.roll.getBoundingClientRect().top
  const frames = s.frames.slice(s.index, s.index + (s.spread ? 2 : 1))
  const visible = frames.flatMap((frame) => all('[data-num]', frame)).filter((m) => {
    const box = m.getBoundingClientRect()
    const cutoff = s.half ? s.roll.clientHeight * s.o.split / 100 : 0
    return box.bottom > top + cutoff + 10 && box.top < top + s.roll.clientHeight - 10
  })
  const currentNumber = printedBar(state.active)
  const m =
    visible.find(
      (m) =>
        +m.dataset.num === currentNumber &&
        m.getBoundingClientRect().top >= top - 10,
    ) ||
    visible.find((m) => m.getBoundingClientRect().top >= top - 10) ||
    visible[0]
  return {
    index: s.index,
    half: s.half,
    bar: m ? +m.dataset.num : undefined,
    fraction,
  }
}
function leaveStage() {
  if (state.stage.edit) return finishNames(false)
  const s = state.stage,
    where = stageLocation()
  pauseFlow()
  s.releaseScreen?.()
  s.stopTimer()
  window.removeEventListener('resize', s.resize)
  document.removeEventListener('visibilitychange', s.visibility)
  clearTimeout(s.timer)
  s.observer?.disconnect()
  s.kit?.destroy()
  s.el.remove()
  state.stage = null
  $('.reader').hidden = false
  $('.reader').inert = false
  resizeReader()
  if (isPDF()) turn(where.index + 1 - state.page)
  else if (where.bar && state.bars[where.bar - 1]) {
    const id = state.bars.find((bar) => bar.printed === where.bar)?.id ??
      [...new Set(state.bars.map((b) => b.id))][where.bar - 1]
    if (id !== state.bars[state.active].id)
      seek(
        (state.bars.find((b) => b.id === id) || state.bars[where.bar - 1]).time,
        false,
      )
    $('.measure.active')?.scrollIntoView({
      block: 'center',
    })
    save([state.current])
  }
}
function editNames() {
  const s = state.stage, at = stageLocation()
  pauseFlow()
  close()
  s.edit = { previous: s.o, keys: savedNames(state.current), pairs: new Map() }
  s.o = { ...s.o, mode: 'flow' }
  s.el.classList.add('editingNames')
  $('#nameCount').textContent = s.edit.keys.size
  stageDraw(at)
}

async function finishNames(commit) {
  const s = state.stage, edit = s.edit
  if (!edit || edit.saving) return
  if (commit) {
    if (!edit.keys.size && !Array.isArray(state.current.solfege?.keys)) {
      toast('请先点选需要显示唱名的音符')
      return
    }
    edit.saving = true
    const record = state.current, previous = record.solfege
    record.solfege = { mode: 'manual', keys: [...edit.keys] }
    try {
      await save([record])
    } catch {
      record.solfege = previous
      edit.saving = false
      toast('保存失败，请检查存储空间后重试')
      return
    }
  }
  const at = stageLocation()
  s.o = edit.previous
  s.edit = null
  s.el.classList.remove('editingNames')
  stageDraw(at)
  if (commit) toast('手动唱名已保存')
}
function stageSettings() {
  pauseFlow()
  const o = state.stage.o
  const toggle = (k, label) =>
    '<label class="row stageOption">' +
    label +
    gap +
    '<input type="checkbox" id="st-' +
    k +
    '" ' +
    ((k === 'spread' ? state.cfg.spread !== false : o[k]) ? 'checked' : '') +
    '></label>'
  modal(
    '演奏设置',
    `<div class="stageModes"><label><input type="radio" name="method" value="flow" ${o.mode === 'flow' ? 'checked' : ''}>${I('rows-3')}连续滚动</label><label><input type="radio" name="method" value="sheet" ${o.mode === 'sheet' ? 'checked' : ''}>${I('book-open')}整页翻阅</label><label><input type="radio" name="method" value="half" ${o.mode === 'half' ? 'checked' : ''}>${I('rows-3')}半页翻谱</label></div>
  <label id="halfSettings">分隔线位置 <span id="splitValue">${o.split}%</span>
    <input id="splitPoint" type="range" min="25" max="75" value="${o.split}">
  </label>
  <div id="spreadSettings">${toggle('spread', '横屏双页')}</div>
  ${toggle('awake', '演奏时保持屏幕常亮')}
  <div id="timing"><div class="row">滚动速度${gap}<strong id="speedText">每屏 ${o.seconds} 秒</strong></div><input style="width:100%" id="seconds" dir="rtl" aria-label="每屏滚动秒数" type="range" min="4" max="120" value="${o.seconds}"><div class="row muted">慢${gap}快</div></div>
  ${toggle('marks', isPDF() ? '显示页备注' : '显示文字标注')}
  ${isPDF() ? '<p class="muted">PDF 保留原始谱面，无法单独改变音符颜色。</p>' : toggle('nums', '显示小节号') + toggle('acc', '升降音符着色') + row('标注与音符颜色' + gap + '<input type="color" id="st-color" value="' + o.color + '">')}
  ${isPDF() ? '' : nameSettings(state.current)}
  <p id="stageHint" class="muted"></p>${B('applyStage', 'check', '保存设置', 'primary')}`,
  )
  if ($('#nameMode')) {
    const updateNames = () => {
      const manual = $('#nameMode').value === 'manual'
      const saved = Array.isArray(state.current.solfege?.keys)
      $('#nameTools').hidden = !manual || !saved
      const button = $('[data-a="applyStage"]')
      const caption = !manual ? '保存设置' : saved ? '使用已保存的标注' : '开始标注'
      button.textContent = caption
      button.title = caption
      button.setAttribute('aria-label', caption)
    }
    $('#nameMode').onchange = updateNames
    updateNames()
  }
  function hint() {
    const mode = $('input[name=method]:checked').value
    $('#timing').hidden = mode !== 'flow'
    $('#halfSettings').hidden = mode !== 'half'
    $('#spreadSettings').hidden = mode !== 'sheet'
    $('#stageHint').textContent = {
      flow: '单列连续滚动，顶栏可调速，触碰谱面暂停滚动。',
      sheet: '轻点左右半屏或用方向键翻页。宽屏双页时每次翻两页。',
      half: '整页居中显示。轻点右侧先预览下一页上半部，再点一次显示完整下一页。',
    }[mode]
  }
  $('#splitPoint').oninput = (event) => {
    $('#splitValue').textContent = event.target.value + '%'
  }
  all('input[name=method]').forEach((e) => (e.onchange = hint))
  $('#seconds').oninput = (e) =>
    ($('#speedText').textContent = '每屏 ' + e.target.value + ' 秒')
  hint()
}
function stageAction(a) {
  const s = state.stage,
    o = s.o
  switch (a) {
    case 'leave':
      return leaveStage()
    case 'options':
      stageSettings()
      break
    case 'cancelNames':
    case 'saveNames':
      return finishNames(a === 'saveNames')
    case 'editNames':
    case 'applyStage': {
      const at = stageLocation()
      o.mode = $('input[name=method]:checked').value
      o.seconds = +$('#seconds').value
      o.split = +$('#splitPoint').value
      state.cfg.spread = $('#st-spread').checked
      o.awake = $('#st-awake').checked
      if (o.awake && !s.releaseScreen) s.releaseScreen = watchScreen()
      if (!o.awake) {
        s.releaseScreen?.()
        s.releaseScreen = null
      }
      for (const k of ['marks', 'nums', 'acc'])
        if ($('#st-' + k)) o[k] = $('#st-' + k).checked
      if ($('#st-color')) o.color = $('#st-color').value
      state.cfg.stage = {
        ...o,
      }
      prefs()
      const selected = $('#nameMode')?.value
      if (a === 'editNames' || (selected === 'manual' && !Array.isArray(state.current.solfege?.keys)))
        return editNames()
      if (selected && selected !== (state.current.solfege?.mode || 'off')) {
        const record = state.current, before = record.solfege
        record.solfege = { ...before, mode: selected }
        save([record]).catch(() => {
          record.solfege = before
          if (state.stage === s) stageDraw(at)
          toast('唱名设置未保存，请检查存储空间')
        })
      }
      close()
      stageDraw(at)
      toast('已保存演奏设置')
      break
    }
    case 'auto':
      s.raf ? pauseFlow() : startFlow()
      break
    case 'locate':
      pauseFlow()
      modal(
        '跳转页码',
        '<label>共 ' +
          s.frames.length +
          ' 页<input id="stageDest" type="number" min="1" max="' +
          s.frames.length +
          '" required value="' +
          (s.index + 1) +
          '"></label>' +
          B('toSheet', 'check', '跳转', 'primary'),
      )
      break
    case 'toSheet':
      if ($('#stageDest').reportValidity()) {
        const i = +$('#stageDest').value - 1
        close()
        stageGo(i)
      }
      break
  }
}
export {
  enterStage,
  printedBar,
  stageLocation,
  leaveStage,
  stageSettings,
  stageAction,
}
