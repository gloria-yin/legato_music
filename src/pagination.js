import { leaveStage, stageAction } from './performance.js'
import { state } from './state.js'
import { $, B, toast } from './ui.js'
function stageKey(e) {
  if (
    [
      'ArrowRight',
      'ArrowDown',
      'PageDown',
      'ArrowLeft',
      'ArrowUp',
      'PageUp',
      'Space',
      'Escape',
      'Home',
      'End',
    ].includes(e.code)
  )
    e.preventDefault()
  else return
  if (e.code === 'Escape') return leaveStage()
  if (state.stage.edit && e.code === 'Space') return
  if (e.code === 'Space' && state.stage.o.mode === 'flow') {
    if (!e.repeat) stageAction('auto')
    return
  }
  if (e.code === 'Home' || e.code === 'End') {
    pauseFlow()
    return stageGo(e.code === 'Home' ? 0 : state.stage.frames.length - 1)
  }
  stageTurn(['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.code) ? -1 : 1)
}
function stageGo(i, fraction = 0, half = false) {
  const s = state.stage
  if (!s.frames[i]) return
  if (s.half) {
    s.frames[s.index + 1].classList.remove('upperHalf')
  }
  s.index = s.spread ? i - i % 2 : i
  s.half = !!half && s.o.mode === 'half' && i + 1 < s.frames.length
  const frame = s.frames[s.index]
  if (s.half) {
    s.frames[i + 1].classList.add('upperHalf')
  }
  s.roll.scrollTop = frame.offsetTop +
    (s.o.mode === 'flow' ? frame.offsetHeight * fraction : 0)
  stageProgress()
}
function stageTurn(direction) {
  pauseFlow()
  const s = state.stage
  if (s.o.mode === 'half') {
    const step = s.index * 2 + Number(s.half) + direction
    if (step >= 0 && step <= (s.frames.length - 1) * 2)
      stageGo(Math.floor(step / 2), 0, step % 2 === 1)
  } else if (s.o.mode === 'sheet') {
    stageGo(s.index + direction * (s.spread ? 2 : 1))
  } else {
    s.roll.scrollTop += direction * s.roll.clientHeight * 0.83
    stageProgress()
  }
}
function stageProgress() {
  const s = state.stage, r = s.roll, total = s.frames.length
  if (!total) return
  let progress
  if (s.o.mode === 'flow') {
    const max = r.scrollHeight - r.clientHeight
    const end = r.scrollTop >= max - 1
    s.index = end && max > 1 ? total - 1 : Math.max(0,
      s.frames.findLastIndex((f) => f.offsetTop <= r.scrollTop + r.clientHeight * 0.23))
    progress = max > 1 ? r.scrollTop / max : 1
    if (end && s.raf) pauseFlow()
  } else {
    const last = s.spread ? (total - 1) - (total - 1) % 2 : total - 1
    progress = last ? (s.index + (s.half ? 0.5 : 0)) / last : 1
  }
  const first = s.index + 1
  const range = (s.spread || s.half) && first < total ? first + '–' + (first + 1) : first
  const count = range + ' / ' + total
  if ($('#folio').textContent !== count) $('#folio').textContent = count
  $('.stageProgress').style.transform = 'scaleX(' + progress + ')'
}
function showSpeed() {
  const seconds = state.stage.o.seconds
  const input = $('#flowSpeed')
  input.value = seconds
  input.setAttribute('aria-valuetext', '每屏 ' + seconds + ' 秒')
  $('#flowTime').textContent = seconds + ' 秒/屏'
}
function flowButton() {
  const s = state.stage
  $('#flowControls').hidden = s.o.mode !== 'flow'
  showSpeed()
  $('#running').innerHTML = B(
    'auto',
    s.raf ? 'pause' : 'play',
    s.raf ? '暂停滚动' : '开始滚动',
    'flowBtn',
  )
}
function pauseFlow() {
  if (!state.stage?.raf) return
  cancelAnimationFrame(state.stage.raf)
  state.stage.raf = 0
  flowButton()
}
function startFlow() {
  const s = state.stage,
    r = s.roll
  if (r.scrollHeight <= r.clientHeight + 1) {
    toast('全谱已在当前屏幕内')
    return
  }
  if (r.scrollTop >= r.scrollHeight - r.clientHeight - 1) r.scrollTop = 0
  let prev = performance.now(),
    pos = r.scrollTop
  function run(now) {
    if (state.stage !== s || !s.raf) return
    pos +=
      (Math.max(0, Math.min(now - prev, 100)) * r.clientHeight) /
      (s.o.seconds * 1000)
    prev = now
    r.scrollTop = pos
    if (pos >= r.scrollHeight - r.clientHeight - 1) {
      pauseFlow()
      return
    }
    s.raf = requestAnimationFrame(run)
  }
  s.raf = requestAnimationFrame(run)
  flowButton()
}
export {
  stageKey,
  stageGo,
  stageTurn,
  stageProgress,
  flowButton,
  showSpeed,
  pauseFlow,
  startFlow,
}
