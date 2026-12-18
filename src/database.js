import { state } from './state.js'
import { prefs } from './settings.js'
import { books, example } from './demo.js'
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
    state.data = await new Promise((ok, no) => {
      let q = state.db.transaction('scores').objectStore('scores').getAll()
      q.onsuccess = () => ok(q.result)
      q.onerror = () => no(q.error)
    })
    if (!localStorage.seeded && !state.data.length) {
      state.data = books.map(([title, author, en, instr], i) => ({
        id: 'demo' + i,
        title,
        author,
        en,
        art: i,
        names: instr.split(' '),
        kind: 'MusicXML',
        xml: example(i),
        added: 8 - i,
        fav: i === 0 || i === 2,
        notes: '主题改编 · 简化练习片段，非完整原谱',
      }))
      await save(state.data)
      localStorage.seeded = 1
    }
    home()
  } catch (e) {
    fail(e)
  }
}
export { save, startup }
