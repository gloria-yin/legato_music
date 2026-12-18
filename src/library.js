import { esc, main, gap, I, B, opts, sep, $ } from './ui.js'
import { state } from './state.js'
const coverColors = [
  '#fae7bd', '#792824', '#fff1c9', '#583412',
  '#183e44', '#f7d79e', '#432c51', '#fff0c5',
]
const coverCount = coverColors.length
function randomArt(previous) {
  if (previous == null) return Math.floor(Math.random() * coverCount)
  let offset = 1 + Math.floor(Math.random() * (coverCount - 1))
  return (previous + offset) % coverCount
}
function art(r) {
  if (r.cover)
    return (
      '<div class="cover"><img style="width:100%;height:100%;object-fit:cover" src="' +
      esc(r.cover) +
      '"></div>'
    )
  let k = Number.isInteger(r.art) && r.art >= 0 && r.art < coverCount ? r.art : 0,
    x = k % 2 ? '99.8%' : '0.2%',
    y = k % 4 < 2 ? '0.2%' : '99.8%',
    t = r.en || r.title
  return `<div class="cover" data-art="${k >> 2}" style="--pos:${x} ${y};--pos2:${x} ${k % 4 < 2 ? '.02%' : '52.92%'};--text:${coverColors[k]}"><div class="art top"></div><div class="art"></div><div class="letter"><small class="cut">${esc(r.author || 'Legato')}</small><b style="font-size:${t.length > 40 ? 5.5 : t.length > 24 ? 7 : t.length > 13 ? 8.5 : t.length > 10 ? 10.4 : 12.3}cqw">${esc(t)}</b></div></div>`
}
function home() {
  state.current = null
  let ins = ['全部乐器', ...new Set(state.data.flatMap((r) => r.names))]
  if (!ins.includes(state.filter)) state.filter = ins[0]
  main.innerHTML = `<header><div class="wrap"><div class="logo"><svg viewBox="0 0 38 40"><path d="M12 7 36 1l-5 26c-1 7-13 10-14 4-1-5 6-9 11-8l2.7-14L15 13l-4 20c-2 7-13 8-11 1 1-4 5-6 8-6Z"/></svg>Legato</div>${gap}<label class="search">${I('search')}<input id="q" type="search" value="${esc(state.query)}" placeholder="搜索曲名、作者、乐器"></label>${B('settings', 'settings', '', '', '设置与备份')}</div></header><div class="shell"><div class="row heading"><h1>我的谱架</h1><span class="count"></span>${gap}${B('import', 'plus', '导入乐谱', 'primary')}</div><nav>${['全部乐谱', '最近练习', '我的收藏'].map((n, i) => B('tab' + i, ['library', 'clock-3', 'heart'][i], n, 'tab ' + (state.tab === i ? 'sel' : ''))).join('')}${gap}<div class="row tools"><label class="pick" title="按乐器筛选">${I('list-filter')}<span>${esc(state.filter)}</span>${I('chevron-down')}<select id="ins" aria-label="乐器">${opts(ins, state.filter)}</select></label><label class="pick sort" title="排序">${I('arrow-down-wide-narrow')}<span>${state.tab === 1 ? '最近练习' : state.sort}</span><select id="sort" aria-label="排序">${opts(['最近添加', '最近练习', '曲名排序', '作者排序'], state.tab === 1 ? '最近练习' : state.sort)}</select></label>${sep}<div class="group">${B('grid', 'layout-grid', '', state.cfg.list ? '' : 'on', '封面视图') + B('list', 'list', '', state.cfg.list ? 'on' : '', '列表视图')}</div></div></nav><section id="grid"></section></div>`
  $('#q').oninput = (e) => {
    state.query = e.target.value
    cards()
  }
  $('#ins').onchange = (e) => {
    state.filter = e.target.value
    home()
  }
  $('#sort').onchange = (e) => {
    state.sort = e.target.value
    if (state.tab === 1) state.tab = 0
    home()
  }
  cards()
}
function cards() {
  let a = state.data.filter(
      (r) =>
        (!state.tab || (state.tab === 1 ? r.last : r.fav)) &&
        (state.filter === '全部乐器' || r.names.includes(state.filter)) &&
        [r.title, r.author, r.en, ...r.names]
          .join(' ')
          .toLowerCase()
          .includes(state.query.trim().toLowerCase()),
    ),
    s = state.tab === 1 ? '最近练习' : state.sort
  a.sort((a, b) =>
    s === '最近添加'
      ? b.added - a.added
      : s === '最近练习'
        ? (b.last || 0) - (a.last || 0)
        : s === '曲名排序'
          ? a.title.localeCompare(b.title, 'zh')
          : a.author.localeCompare(b.author, 'zh'),
  )
  $('.count').textContent = a.length + ' 本'
  $('#grid').className = state.cfg.list ? 'list' : ''
  $('#grid').innerHTML =
    a
      .map(
        (r) =>
          `<article tabindex="0" data-id="${esc(r.id)}" aria-label="打开 ${esc(r.title)}">${art(r)}<div class="meta"><h3>${esc(r.title)}</h3><div class="row"><p class="grow cut">${esc(r.author || '未知作者')}</p>${B('fav', 'heart', '', r.fav ? 'fav' : '', r.fav ? '取消收藏' : '收藏') + B('more', 'ellipsis', '', '', '更多操作')}</div><div class="badges">${r.names.map((n) => '<span class="badge">' + I(n.includes('钢琴') ? 'piano' : n.includes('吉他') ? 'guitar' : 'music-2') + '<span class="cut">' + esc(n) + '</span></span>').join('')}${r.kind === 'PDF' ? '<span class="badge">PDF</span>' : ''}${r.media ? '<span class="badge">' + I('headphones') + '原曲</span>' : ''}${state.tab === 1 ? '<span class="badge">' + (r.kind === 'PDF' ? '第 ' + (r.page || 1) + ' 页' : '第 ' + (r.bar || 1) + ' 小节') + '</span>' : ''}</div></div></article>`,
      )
      .join('') ||
    '<div class="empty">' +
      [
        state.data.length ? '没有匹配的乐谱' : '还没有乐谱，点击「导入乐谱」添加',
        '打开过的乐谱会显示在这里',
        '点击曲名旁的爱心，收藏喜欢的乐谱',
      ][state.tab] +
      '</div>'
}
function reset() {
  state.tab = 0
  state.query = ''
  state.filter = '全部乐器'
  state.sort = '最近添加'
  home()
}
export { art, coverCount, randomArt, home, cards, reset }
