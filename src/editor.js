import { entrySeconds } from './media.js'
import { state } from './state.js'
import { modal, esc, B, I, $, all, row, file } from './ui.js'
import { art, coverCount, randomArt } from './library.js'
function edit() {
  state.draft = {
    ...state.current,
  }
  modal(
    '编辑乐谱',
    `<label>曲名<input id="title" value="${esc(state.current.title)}"></label><label>作者<input id="author" value="${esc(state.current.author)}"></label><label>乐器（按声部顺序，用顿号分隔）<input id="names" value="${esc(state.current.names.join('、'))}"></label><label>备注<textarea id="notes">${esc(state.current.notes)}</textarea></label>${coverPicker()}${B('attach', 'headphones', '关联原曲 MP3 / MP4')}<div id="attached"></div><div id="tags"></div>${B('save', 'check', '保存修改', 'primary')}`,
  )
  $('#title').oninput = $('#author').oninput = renderCover
  $('#uploadCover').onclick = () => {
    let draft = state.draft,
      thumb = $('#thumb')
    file('image/*', false, async ([f]) => {
      let cover = await urlData(f)
      if (state.draft !== draft || $('#thumb') !== thumb || !thumb.closest('dialog').open) return
      draft.cover = cover
      renderCover()
    })
  }
  $('#randomCover').onclick = () =>
    usePreset(randomArt(state.draft.cover ? undefined : state.draft.art))
  $('#coverPresets').onclick = (event) => {
    let preset = event.target.closest('button[data-cover]')
    if (preset) usePreset(Number(preset.dataset.cover))
  }
  renderCover()
  attachment()
}
function coverPicker() {
  let presets = Array.from({ length: coverCount }, (_, index) =>
    `<button type="button" data-cover="${index}" aria-label="默认封面 ${index + 1}" aria-pressed="false">${art({ art: index, title: '' })}</button>`,
  ).join('')
  return `<div class="row cover-tools">
    <div id="thumb"></div>
    <div class="row cover-buttons">
      <button type="button" id="uploadCover">${I('image')}上传封面</button>
      <button type="button" id="randomCover">${I('rotate-ccw')}随机封面</button>
    </div>
  </div>
  <details class="cover-picker">
    <summary>选择默认封面</summary>
    <div class="cover-presets" id="coverPresets">${presets}</div>
  </details>`
}
function renderCover() {
  let draft = state.draft,
    title = $('#title').value.trim()
  $('#thumb').innerHTML = art({
    ...draft,
    title,
    author: $('#author').value.trim(),
    en: title === draft.title ? draft.en : undefined,
  })
  for (let button of all('#coverPresets button'))
    button.setAttribute('aria-pressed', String(!draft.cover && draft.art === Number(button.dataset.cover)))
}
function usePreset(index) {
  delete state.draft.cover
  state.draft.art = index
  renderCover()
}
let previewURL
function clearPreview() {
  $('#entryPreview')?.pause()
  if (previewURL) URL.revokeObjectURL(previewURL)
  previewURL = null
}
function attachment() {
  clearPreview()
  $('#attached').innerHTML = state.draft.media
    ? row(
        '<span class="cut grow">' +
          esc(state.draft.media.name) +
          '</span>' +
          B('detach', 'trash-2', '', '', '移除原曲'),
      )
    : ''
  let draft = state.draft
  if (!draft.media || draft.kind === 'PDF') return
  $('#attached').insertAdjacentHTML('beforeend', `
    <audio id="entryPreview" controls preload="metadata"></audio>
    <label>第一小节入场时间
      <input id="entryTime" value="${esc(draft.entryTime ?? 0)}" placeholder="秒或分:秒，例如 12.5 或 1:03.5">
    </label>
    <button type="button" id="captureEntry">使用当前播放时间</button>
    <small class="muted">可输入秒数或分:秒。起点对齐后按谱面速度跟随。</small>`)
  let preview = $('#entryPreview')
  previewURL = URL.createObjectURL(draft.media)
  preview.src = previewURL
  preview.onloadedmetadata = () => {
    if (draft.entryTime > 0 && draft.entryTime < preview.duration)
      preview.currentTime = draft.entryTime
  }
  $('dialog').addEventListener('close', clearPreview, { once: true })
  $('#entryTime').oninput = (e) => e.target.setCustomValidity('')
  $('#captureEntry').onclick = () => {
    preview.pause()
    $('#entryTime').value = preview.currentTime.toFixed(3)
    $('#entryTime').setCustomValidity('')
  }
}
function saveEntry() {
  let input = $('#entryTime')
  if (!input) return true
  let seconds = entrySeconds(input.value)
  if (!Number.isFinite(seconds) || seconds >= $('#entryPreview').duration) {
    input.setCustomValidity('请输入原曲时长以内的时间，例如 12.5 或 1:03.5')
    input.reportValidity()
    return false
  }
  state.draft.entryTime = seconds
  return true
}
function urlData(f) {
  return new Promise((ok, no) => {
    let a = new FileReader()
    a.onload = () => ok(a.result)
    a.onerror = () => no(a.error)
    a.readAsDataURL(f)
  })
}
function attach([f]) {
  state.draft.media = f
  state.draft.entryTime = 0
  if (state.draft.kind !== 'PDF') state.draft.audioSource = 'recording'
  attachment()
  $('#tags').innerHTML = ''
  window.jsmediatags.read(f, {
    onSuccess: async ({ tags: t }) => {
      let cover =
        t.picture &&
        (await urlData(
          new Blob([new Uint8Array(t.picture.data)], {
            type: t.picture.format,
          }),
        ))
      if (
        state.draft.media !== f ||
        !$('#tags') ||
        !(t.title || t.artist || cover)
      )
        return
      let pop = document.createElement('dialog')
      document.body.append(pop)
      pop.innerHTML =
        '<h3>导入原曲信息？</h3><div class="stack">' +
        [
          ['title', t.title],
          ['author', t.artist],
          ['cover', cover],
        ]
          .filter((x) => x[1])
          .map(([k, v]) =>
            row(
              '<input type="checkbox" checked id="tag' +
                k +
                '">' +
                (k === 'cover'
                  ? '<img width="80" src="' + esc(v) + '"> 导入封面'
                  : esc(v)),
            ),
          )
          .join('') +
        '<button class="primary">导入所选信息</button><button>仅保留原曲</button></div>'
      pop.showModal()
      pop.onclose = () => pop.remove()
      pop.onclick = (e) => {
        if (!e.target.matches('button')) return
        if (e.target.classList.contains('primary')) {
          if ($('#tagtitle')?.checked) $('#title').value = t.title
          if ($('#tagauthor')?.checked) $('#author').value = t.artist
          if ($('#tagcover')?.checked) {
            state.draft.cover = cover
            renderCover()
          }
        }
        pop.close()
      }
    },
    onError: () => {},
  })
}
export { edit, attachment, attach, saveEntry }
