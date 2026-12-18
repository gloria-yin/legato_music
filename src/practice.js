import { save } from './database.js'
import { toast } from './ui.js'

function duration(ms) {
  const seconds = Math.floor(ms / 1000)
  const pad = (n) => String(n).padStart(2, '0')
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(pad).join(':')
}

export function practiceTimer(record, display) {
  let total = Number(record.practiceMs)
  if (!Number.isFinite(total) || total < 0) total = 0
  let since = null, timer, saved = total

  function update() {
    const now = performance.now()
    if (since !== null) {
      total += now - since
      since = now
    }
    record.practiceMs = Math.floor(total)
    display.textContent = duration(total)
    if (total - saved >= 60000) persist()
  }
  function persist() {
    if (saved === record.practiceMs) return
    const previous = saved
    saved = record.practiceMs
    save([record]).catch(() => {
      saved = previous
      toast('练习时长保存失败，请检查存储空间')
    })
  }
  function pause() {
    if (since === null) return
    update()
    since = null
    clearInterval(timer)
    persist()
  }
  function resume() {
    if (document.hidden || since !== null) return
    since = performance.now()
    timer = setInterval(update, 1000)
  }
  function visibility() {
    if (document.hidden) pause()
    else resume()
  }
  update()
  resume()
  document.addEventListener('visibilitychange', visibility)
  window.addEventListener('pagehide', pause)
  window.addEventListener('pageshow', resume)
  return () => {
    pause()
    document.removeEventListener('visibilitychange', visibility)
    window.removeEventListener('pagehide', pause)
    window.removeEventListener('pageshow', resume)
  }
}
