import icons from './icons.js'
import { state } from './state.js'
const $ = (s, r = document) => r.querySelector(s),
  all = (s, r = document) => [...r.querySelectorAll(s)],
  main = $('main'),
  dlg = $('dialog'),
  esc = (s) =>
    String(s ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;'),
  I = (n) =>
    n
      ? `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${icons[n] || icons.music}</svg>`
      : '',
  B = (a, i, t = '', c = '', hint = t) =>
    `<button type="button" data-a="${a}" title="${esc(hint)}" aria-label="${esc(hint)}" class="${c} ${t ? '' : 'icon'}">${I(i)}${t}</button>`,
  opts = (items, v) =>
    items
      .map((x) => `<option ${v == x ? 'selected' : ''}>${esc(x)}</option>`)
      .join(''),
  row = (s) => '<div class="row">' + s + '</div>',
  gap = '<div class="grow"></div>',
  sep = '<div class="sep"></div>',
  close = () => dlg.close()
function toast(s) {
  clearTimeout(state.toastId)
  $('aside').textContent = s
  state.toastId = setTimeout(() => ($('aside').textContent = ''), 3400)
}
function modal(title, content) {
  dlg.innerHTML =
    row(
      '<h2 class="grow cut">' +
        esc(title) +
        '</h2>' +
        B('close', 'x', '', '', '关闭'),
    ) +
    '<div class="stack">' +
    content +
    '</div>'
  if (!dlg.open) dlg.showModal()
  dlg.scrollTop = 0
}
function fail(e) {
  console.error(e)
  modal(
    '操作未完成',
    '<p>' + esc(e.message || e) + '</p>' + B('close', '', '知道了', 'primary'),
  )
}
function file(accept, multiple, fn) {
  let f = document.createElement('input')
  f.type = 'file'
  f.accept = accept
  f.multiple = multiple
  f.hidden = true
  document.body.append(f)
  f.oncancel = () => f.remove()
  f.onchange = () => {
    let files = [...f.files]
    f.remove()
    if (files.length) fn(files)
  }
  f.click()
}
function download(blob, name) {
  let a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name.replace(/[\\/:*?"<>|]/g, '_')
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 60000)
}
const parse = (x) => new DOMParser().parseFromString(x, 'application/xml'),
  txt = (d, s) => $(s, d)?.textContent.trim() || '',
  serial = (d) => new XMLSerializer().serializeToString(d)
const reader = () => !!$('#paper'),
  isPDF = () => state.current.kind === 'PDF',
  clock = (t) =>
    Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0')
export {
  $,
  all,
  main,
  dlg,
  esc,
  I,
  B,
  opts,
  row,
  gap,
  sep,
  close,
  toast,
  modal,
  fail,
  file,
  download,
  parse,
  txt,
  serial,
  reader,
  isPDF,
  clock,
}
