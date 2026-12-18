import { state } from './state.js'
import { prefs } from './settings.js'
import { example } from './demo.js'
import { home } from './library.js'
import { fail } from './ui.js'
function save(records, del = false) {
  return new Promise((ok, no) => {
    let tx = state.db.transaction('scores', 'readwrite'),
      store = tx.objectStore('scores')
    for (let r of records) del ? store.delete(r.id) : store.put(r)
    tx.oncomplete = () => ok()
    tx.onabort = () => no(tx.error)
  })
}
function loadScores(removeExamples) {
  return new Promise((ok, no) => {
    let tx = state.db.transaction('scores', removeExamples ? 'readwrite' : 'readonly'),
      store = tx.objectStore('scores'),
      request = store.getAll(),
      scores
    request.onsuccess = () => {
      scores = request.result
      if (removeExamples)
        scores = scores.filter((r) => {
          // The original seed used reserved IDs, small addition values and no source file.
          let match = /^demo([0-7])$/.exec(r.id)
          if (!match || r.source) return true
          let i = Number(match[1])
          if (r.added !== 8 - i || r.xml !== example(i)) return true
          store.delete(r.id)
          return false
        })
    }
    tx.oncomplete = () => ok(scores)
    tx.onabort = () => no(tx.error)
  })
}
async function startup() {
  prefs()
  try {
    state.db = await new Promise((ok, no) => {
      let q = indexedDB.open('legato', 1)
      q.onupgradeneeded = () =>
        q.result.createObjectStore('scores', {
          keyPath: 'id',
        })
      q.onsuccess = () => ok(q.result)
      q.onerror = () => no(q.error)
    })
    let removeExamples = !localStorage.legatoExamplesRemoved
    state.data = await loadScores(removeExamples)
    if (removeExamples) localStorage.legatoExamplesRemoved = '1'
    home()
  } catch (e) {
    fail(e)
  }
}
export { save, startup }
