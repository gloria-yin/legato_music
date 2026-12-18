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
  pauseFlow,
  stageTurn,
  startFlow,
  stageGo,
} from './pagination.js'
import { stageDraw } from './performance-layout.js'
import { turn } from './reader.js'
import { save } from './database.js'
import { prefs } from './settings.js'
function enterStage() {
  stop()
  $('#player video,#player audio')?.pause()
  const el = document.createElement('section')
  el.id = 'stage'
  el.innerHTML = `<div class="stageHead">${B('leave', 'chevron-left', '退出', '', '退出演奏模式')}<div class="grow cut"><strong>${esc(state.current.title)}</strong><small> · ${esc(state.part < 0 ? '演奏模式' : state.current.names[state.part])}</small></div>${B('wide', 'maximize', '', '', '切换全屏') + B('options', 'settings-2', '设置', '', '演奏设置')}</div>
  <div id="roll"></div><div class="stageFoot"><div class="stageProgress"></div>${B('prior', 'chevron-left', '', '', '向前翻页')}<button data-a="locate" id="folio" title="跳转页码"></button>${gap}<div id="running"></div>${gap}${B('advance', 'chevron-right', '下一页', 'primary', '快速翻页')}</div>`
  main.append(el)
  $('.reader').hidden = true
  $('.reader').inert = true
  const o = {
    mode: 'flow',
    seconds: 24,
    marks: true,
    acc: state.cfg.acc,
    nums: state.cfg.nums,
    color: state.cfg.color,
    corner: true,
    ...state.cfg.stage,
  }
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
    first: document.fullscreenElement,
    frames: [],
    observer: null,
  }
  const s = state.stage
  s.roll.onscroll = () => state.stage === s && stageProgress()
  s.roll.onwheel = s.roll.onpointerdown = () => {
    if (s.raf) pauseFlow()
  }
  let touch
  s.roll.ontouchstart = (e) => {
    touch = e.touches.length === 1 ? e.touches[0] : null
  }
  s.roll.ontouchend = (e) => {
    if (!touch || e.touches.length) return
    const dx = e.changedTouches[0].clientX - touch.clientX,
      dy = e.changedTouches[0].clientY - touch.clientY
    if (Math.abs(dx) > 65 && Math.abs(dy) < 40) stageTurn(dx < 0 ? 1 : -1)
    touch = null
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
  const visible = all('[data-num]', f).filter((m) => {
    const box = m.getBoundingClientRect()
    return box.bottom > top + 10 && box.top < top + s.roll.clientHeight - 10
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
    bar: m ? +m.dataset.num : undefined,
    fraction,
  }
}
function leaveStage() {
  const s = state.stage,
    where = stageLocation()
  pauseFlow()
  window.removeEventListener('resize', s.resize)
  document.removeEventListener('visibilitychange', s.visibility)
  clearTimeout(s.timer)
  s.observer?.disconnect()
  s.kit?.destroy()
  s.el.remove()
  state.stage = null
  $('.reader').hidden = false
  $('.reader').inert = false
  if (!s.first && document.fullscreenElement)
    document.exitFullscreen().catch(() => {})
  if (isPDF()) turn(where.index + 1 - state.page)
  else if (where.bar && state.bars[where.bar - 1]) {
    const id = [...new Set(state.bars.map((b) => b.id))][where.bar - 1]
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
    (o[k] ? 'checked' : '') +
    '></label>'
  modal(
    '演奏设置',
    `<div class="stageModes"><label><input type="radio" name="method" value="flow" ${o.mode === 'flow' ? 'checked' : ''}>${I('rows-3')}连续滚动</label><label><input type="radio" name="method" value="sheet" ${o.mode === 'sheet' ? 'checked' : ''}>${I('book-open')}整页翻阅</label></div>
  <div id="timing"><div class="row">滚动速度${gap}<strong id="speedText">每屏 ${o.seconds} 秒</strong></div><input style="width:100%" id="seconds" type="range" min="4" max="120" value="${o.seconds}"><div class="row muted">快${gap}慢</div></div>
  ${toggle('corner', '右下角快速翻页') + toggle('marks', isPDF() ? '显示页备注' : '显示文字标注')}
  ${isPDF() ? '<p class="muted">PDF 保留原始谱面，无法单独改变音符颜色。</p>' : toggle('nums', '显示小节号') + toggle('acc', '升降音符着色') + row('标注与音符颜色' + gap + '<input type="color" id="st-color" value="' + o.color + '">')}
  <p id="stageHint" class="muted"></p>${B('applyStage', 'check', '保存设置', 'primary')}`,
  )
  function hint() {
    const flow = $('input[name=method]:checked').value === 'flow'
    $('#timing').hidden = !flow
    $('#stageHint').textContent = flow
      ? '手动滑动或点「开始滚动」。触摸谱面暂停，快速翻页会保留少量上一屏内容。'
      : '左右轻扫或使用方向键翻页。整页模式会自动缩放谱面。'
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
    case 'wide':
      if (document.fullscreenElement) document.exitFullscreen()
      else if (document.documentElement.requestFullscreen)
        document.documentElement
          .requestFullscreen()
          .catch(() => toast('浏览器不支持全屏'))
      else toast('浏览器不支持全屏')
      break
    case 'options':
      stageSettings()
      break
    case 'applyStage': {
      const at = stageLocation()
      o.mode = $('input[name=method]:checked').value
      o.seconds = +$('#seconds').value
      for (const k of ['corner', 'marks', 'nums', 'acc'])
        if ($('#st-' + k)) o[k] = $('#st-' + k).checked
      if ($('#st-color')) o.color = $('#st-color').value
      state.cfg.stage = {
        ...o,
      }
      prefs()
      close()
      stageDraw(at)
      toast('已保存演奏设置')
      break
    }
    case 'prior':
      stageTurn(-1)
      break
    case 'advance':
      stageTurn(1)
      break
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
