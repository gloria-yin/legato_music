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
function stageGo(i, fraction = 0) {
  const s = state.stage,
    f = s.frames[i]
  if (!f) return
  s.roll.scrollTop =
    f.offsetTop + (s.o.mode === 'flow' ? f.offsetHeight * fraction : 0)
  stageProgress()
}
function stageTurn(direction) {
  pauseFlow()
  const s = state.stage,
    r = s.roll
  if (s.o.mode === 'sheet') stageGo(s.index + direction)
  else {
    r.scrollTop += direction * r.clientHeight * 0.83
    stageProgress()
  }
}
function stageProgress() {
  const s = state.stage,
    r = s.roll,
    max = r.scrollHeight - r.clientHeight
  if (!s.frames.length) return
  const end = r.scrollTop >= max - 1
  let i =
    end && max > 1
      ? s.frames.length - 1
      : Math.max(
          0,
          s.frames.findLastIndex(
            (f) => f.offsetTop <= r.scrollTop + r.clientHeight * 0.23,
          ),
        )
  s.index = i
  const count = i + 1 + ' / ' + s.frames.length
  if ($('#folio').textContent !== count) $('#folio').textContent = count
  $('.stageProgress').style.transform =
    'scaleX(' + (max > 1 ? r.scrollTop / max : 1) + ')'
  if (end && s.raf) pauseFlow()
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
  $('#flowControls').hidden = s.o.mode === 'sheet'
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
