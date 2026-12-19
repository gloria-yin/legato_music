import {
  reader,
  dlg,
  close,
  isPDF,
  modal,
  B,
  esc,
  file,
  $,
  all,
  download,
} from './ui.js'
import { restore, backup } from './backup.js'
import { batch, commit, askImport } from './importer.js'
import { state } from './state.js'
import { openScore, turn, flip, back, render, loadScore } from './reader.js'
import { enterStage, stageAction } from './performance.js'
import { home, cards } from './library.js'
import { seek, stop, start } from './playback.js'
import { mixer } from './mixer.js'
import { prefs, settings } from './settings.js'
import { pitchShift } from './notation.js'
import { save } from './database.js'
import { info, mark } from './annotations.js'
import { edit, attachment, attach, saveEntry } from './editor.js'
import { original, releaseMedia } from './media.js'
import { annotatedPages, exportPDF } from './pdf.js'
import { exportMenu } from './exports.js'
import { mp3 } from './mp3.js'
import { stageKey } from './pagination.js'
document.ondragover = (e) => e.preventDefault()
document.ondrop = (e) => {
  e.preventDefault()
  if (reader()) return
  let f = [...e.dataTransfer.files]
  if (f.length === 1 && /\.zip$/i.test(f[0].name)) restore(f)
  else if (f.length) batch(f)
}
document.onclick = async (e) => {
  let a = e.target.closest('[data-a]')?.dataset.a,
    card = e.target.closest('article')
  if (card) {
    state.current = state.data.find((r) => r.id === card.dataset.id)
    if (!a) return openScore(state.current)
  }
  if (!a) return
  if (a === 'perform') {
    if (state.pages) enterStage()
    return
  }
  if (state.stage && a !== 'close') {
    stageAction(a)
    return
  }
  if (
    reader() &&
    !isPDF() &&
    !state.bars.length &&
    !['back', 'close'].includes(a)
  )
    return
  if (a.startsWith('tab')) {
    state.tab = +a.slice(3)
    return home()
  }
  if (a.startsWith('goto')) {
    close()
    let n = +a.slice(4)
    return isPDF() ? turn(n - state.page) : seek(state.bars[n - 1].time, false)
  }
  if (/^solo|^mute/.test(a)) {
    let k = a.slice(0, 4),
      t = state.tracks[+a.slice(4)]
    t[k] = !t[k]
    if (t[k]) t[k === 'solo' ? 'mute' : 'solo'] = false
    if (state.playing) {
      stop()
      start()
    }
    return mixer()
  }
  switch (a) {
    case 'grid':
    case 'list':
      state.cfg.list = a === 'list'
      prefs()
      home()
      break
    case 'fav':
      state.current.fav = !state.current.fav
      await save([state.current])
      if (reader()) info()
      else {
        close()
        cards()
      }
      break
    case 'more':
      modal(
        state.current.title,
        B('open', 'book-open', '打开乐谱') +
          B('edit', 'square-pen', '编辑乐谱') +
          B('fav', 'heart', state.current.fav ? '取消收藏' : '加入收藏') +
          B('source', 'download', '下载原始文件') +
          B('delete', 'trash-2', '删除乐谱', 'danger'),
      )
      break
    case 'open':
      openScore(state.current)
      break
    case 'delete':
      modal(
        '删除乐谱？',
        '<p>将删除《' +
          esc(state.current.title) +
          '》及其原曲和全部标注，此操作无法撤销。</p>' +
          B('remove', 'trash-2', '确认删除', 'primary') +
          B('close', '', '取消'),
      )
      break
    case 'remove':
      await save([state.current], true)
      state.data = state.data.filter((r) => r !== state.current)
      close()
      home()
      break
    case 'edit':
      if (reader()) {
        stop()
        $('#player audio,#player video')?.pause()
      }
      edit()
      break
    case 'detach':
      delete state.draft.media
      delete state.draft.entryTime
      if (state.draft.audioSource === 'recording') delete state.draft.audioSource
      attachment()
      break
    case 'attach':
      file('audio/*,video/mp4', false, attach)
      break
    case 'save': {
      let names = $('#names')
        .value.split(/[、,，]/)
        .map((n) => n.trim())
        .filter(Boolean)
      if (!isPDF() && names.length !== state.draft.names.length) {
        $('#names').setCustomValidity(
          '请保留 ' + state.draft.names.length + ' 个声部',
        )
        $('#names').reportValidity()
        $('#names').oninput = (e) => e.target.setCustomValidity('')
        return
      }
      let title = $('#title').value.trim()
      if (!title) {
        $('#title').required = true
        $('#title').value = ''
        $('#title').reportValidity()
        return
      }
      if (!saveEntry()) return
      if (title !== state.draft.title) delete state.draft.en
      Object.assign(state.draft, {
        title,
        names,
        author: $('#author').value.trim(),
        notes: $('#notes').value,
      })
      await save([state.draft])
      state.data[state.data.indexOf(state.current)] = state.draft
      close()
      if (reader()) {
        releaseMedia()
        openScore(state.draft)
      } else home()
      break
    }
    case 'readsettings':
      settings(() => render(true))
      all('button[data-a=backup],button[data-a=restore]', dlg).forEach((n) =>
        n.remove(),
      )
      break
    case 'settings':
      settings()
      break
    case 'backup':
      modal(
        '导出全部资料？',
        '<p>包含 ' +
          state.data.length +
          ' 本乐谱，以及收藏、原曲、标注与阅读设置。</p>' +
          B('pack', 'download', '确认导出', 'primary'),
      )
      break
    case 'pack':
      backup()
      break
    case 'restore':
      file('.zip', false, restore)
      break
    case 'commit':
      commit()
      break
    case 'import':
      askImport()
      break
    case 'files':
      file('.xml,.musicxml,.mxl,.mid,.midi,.pdf', true, batch)
      break
    case 'close':
      close()
      break
    case 'back':
      back()
      break
    case 'play':
      if (state.playing) stop()
      else start()
      if (dlg.open) mixer()
      break
    case 'rewind':
      seek(state.loop?.start || 0, false)
      break
    case 'mix':
      mixer()
      break
    case 'metro':
      state.metro = !state.metro
      e.target.closest('button').classList.toggle('on', state.metro)
      if (state.playing) {
        stop()
        start()
      }
      break
    case 'loop':
      modal(
        '循环练习',
        '<label>起始小节<input id="from" type="number" min="1" max="' +
          state.bars.length +
          '" value="' +
          (state.loop?.a || state.active + 1) +
          '"></label><label>结束小节（含）<input id="to" type="number" min="1" max="' +
          state.bars.length +
          '" value="' +
          (state.loop?.b || Math.min(state.active + 4, state.bars.length)) +
          '"></label>' +
          B('repeat', 'repeat-2', '开始循环', 'primary') +
          B('unloop', '', '关闭循环'),
      )
      break
    case 'repeat': {
      let a = +$('#from').value,
        b = +$('#to').value
      if (!(
        Number.isInteger(a) &&
        Number.isInteger(b) &&
        a >= 1 &&
        a <= b &&
        b <= state.bars.length
      )) {
        $('#to').value = Math.min(state.bars.length, Math.max(a, b))
        return
      }
      state.loop = {
        a,
        b,
        start: state.bars[a - 1].time,
        end: state.bars[b]?.time ?? state.duration,
      }
      close()
      $('[data-a="loop"]').classList.add('on')
      seek(state.loop.start, true)
      break
    }
    case 'unloop':
      state.loop = null
      close()
      $('[data-a="loop"]').classList.remove('on')
      break
    case 'next':
      flip(1)
      break
    case 'prev':
      flip(-1)
      break
    case 'jump':
    case 'go':
      modal(
        a === 'jump' ? '跳转页码' : '跳转小节',
        '<input type="number" min="1" max="' +
          (a === 'jump' ? state.pages : state.bars.length) +
          '" id="dest" value="' +
          (a === 'jump' ? state.page : state.active + 1) +
          '">' +
          B(a === 'jump' ? 'jumpPage' : 'jumpBar', 'check', '跳转', 'primary'),
      )
      break
    case 'jumpPage':
    case 'jumpBar': {
      let d = +$('#dest').value
      if (!$('#dest').checkValidity() || !d) return $('#dest').reportValidity()
      close()
      if (a === 'jumpPage') turn(d - state.page)
      else seek(state.bars[d - 1].time)
      break
    }
    case 'minus':
    case 'plus':
    case 'fit':
      state.zoom =
        a === 'fit'
          ? 1
          : Math.max(0.6, Math.min(3, state.zoom + (a === 'plus' ? 0.2 : -0.2)))
      render()
      break
    case 'mark':
      mark()
      break
    case 'marked': {
      const previous = pitchShift()
      const next = isPDF() ? previous : Number($('#transpose').value)
      const changed = previous !== next
      if (changed) {
        const active = state.active
        state.current.semitones = next
        try {
          loadScore(active)
        } catch (error) {
          state.current.semitones = previous
          loadScore(active)
          throw error
        }
      }
      state.current.marks ??= {}
      state.current.marks[isPDF() ? state.page : state.active + 1] =
        $('#comment').value.trim()
      if (!isPDF()) {
        state.cfg.color = $('#color').value
        state.cfg.nums = $('#nums').checked
        state.cfg.acc = $('#acc').checked
        prefs()
      }
      await save([state.current])
      close()
      render(true)
      break
    }
    case 'info':
      info()
      break
    case 'original':
      original()
      break
    case 'addOriginal':
      edit()
      file('audio/*,video/mp4', false, attach)
      break
    case 'pagePDF':
      annotatedPages()
      break
    case 'export':
      exportMenu()
      break
    case 'pdf':
    case 'parts':
      state.withText = $('#withText').checked
      state.withColor = $('#withColor').checked
      state.printColor = $('#pdfColor').value
      exportPDF(a === 'parts')
      break
    case 'mp3':
      mp3()
      break
    case 'source':
      download(
        state.current.source || new Blob([state.current.xml]),
        state.current.filename || state.current.title + '.musicxml',
      )
      break
    case 'media':
      download(state.current.media, state.current.media.name)
      break
    case 'xml':
      download(new Blob([state.xml]), state.current.title + '.musicxml')
      break
    case 'mid': {
      let data = state.midiBytes
      if (state.midiTempoChanged) {
        const { Midi } = await import('../lib/vendor.js')
        const midi = new Midi(data)
        midi.header.tempos = state.score.header.tempos.map(t => ({ ...t }))
        midi.header.update()
        data = midi.toArray()
      }
      download(
        new Blob([data]),
        state.current.title + '.mid',
      )
      break
    }
  }
}
document.onkeydown = (e) => {
  if (dlg.open || e.target.matches('input,textarea,select,audio,video')) return
  if (state.stage) {
    stageKey(e)
    return
  }
  if (e.target.matches('article') && e.key === 'Enter') e.target.click()
  if (!reader()) return
  if (e.code === 'Space' && !isPDF()) {
    e.preventDefault()
    state.playing ? stop() : start()
  }
  if (['ArrowRight', 'PageDown'].includes(e.key)) {
    e.preventDefault()
    flip(1)
  }
  if (['ArrowLeft', 'PageUp'].includes(e.key)) {
    e.preventDefault()
    flip(-1)
  }
}
