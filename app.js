import { fail } from './src/ui.js'
import { startup } from './src/database.js'
import './src/actions.js'
import { loadEngine } from './src/reader.js'
import { state } from './src/state.js'
window.addEventListener('unhandledrejection', (e) => fail(e.reason))
startup().then(() => {
  if (!state.data.some((record) => record.kind !== 'PDF')) return
  const preload = () => loadEngine().catch(() => {})
  if (window.requestIdleCallback) window.requestIdleCallback(preload)
  else setTimeout(preload, 500)
})
