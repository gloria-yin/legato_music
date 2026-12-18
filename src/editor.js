import { state } from './state.js'
import { modal, esc, B, $, row } from './ui.js'
import { art } from './library.js'
function edit() {
  state.draft = {
    ...state.current,
  }
  modal(
    '编辑乐谱',
    `<label>曲名<input id="title" value="${esc(state.current.title)}"></label><label>作者<input id="author" value="${esc(state.current.author)}"></label><label>乐器（按声部顺序，用顿号分隔）<input id="names" value="${esc(state.current.names.join('、'))}"></label><label>备注<textarea id="notes">${esc(state.current.notes)}</textarea></label><div class="row"><div id="thumb" style="width:65px">${art(state.draft)}</div>${B('cover', 'image', '更换封面') + B('noCover', 'rotate-ccw', '重置')}</div>${B('attach', 'headphones', '关联原曲 MP3 / MP4')}<div id="attached"></div><div id="tags"></div>${B('save', 'check', '保存修改', 'primary')}`,
  )
  attachment()
}
function attachment() {
  $('#attached').innerHTML = state.draft.media
    ? row(
        '<span class="cut grow">' +
          esc(state.draft.media.name) +
          '</span>' +
          B('detach', 'trash-2', '', '', '移除原曲'),
      )
    : ''
}
function urlData(f) {
  return new Promise((ok) => {
    let a = new FileReader()
    a.onload = () => ok(a.result)
    a.readAsDataURL(f)
  })
}
function attach([f]) {
  state.draft.media = f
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
            $('#thumb').innerHTML = art(state.draft)
          }
        }
        pop.close()
      }
    },
    onError: () => {},
  })
}
export { edit, attachment, urlData, attach }
