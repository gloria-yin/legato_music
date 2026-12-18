import { state } from './state.js'
import { toast } from './ui.js'

// Use the reader's full sheet for both halves, regardless of the viewport height.
export function scorePageSize() {
  return innerWidth < 600 ? [1150, 1850] : [2020, 2670]
}

function landscapeSpread() {
  return state.cfg.spread !== false && innerWidth >= 720 && innerWidth > innerHeight
}

// A pending request can finish after leaving the stage or hiding the tab.
function watchScreen() {
  let lock, pending = false, closed = false, warned = false
  function release() {
    const old = lock
    lock = null
    old?.release().catch(() => {})
  }
  async function refresh() {
    if (closed || document.hidden) return release()
    if (lock || pending) return
    pending = true
    try {
      const request = await navigator.wakeLock.request('screen')
      if (closed || document.hidden) {
        await request.release()
        return
      }
      lock = request
      request.addEventListener('release', () => {
        if (lock === request) lock = null
      }, { once: true })
    } catch {
      if (!closed && !document.hidden && !warned) {
        warned = true
        toast('当前设备未能保持屏幕常亮，可在系统设置中调整自动锁屏时间')
      }
    } finally {
      pending = false
    }
  }
  document.addEventListener('visibilitychange', refresh)
  window.addEventListener('pageshow', refresh)
  window.addEventListener('pagehide', release)
  refresh()
  return () => {
    closed = true
    document.removeEventListener('visibilitychange', refresh)
    window.removeEventListener('pageshow', refresh)
    window.removeEventListener('pagehide', release)
    release()
  }
}
export { landscapeSpread, watchScreen }
