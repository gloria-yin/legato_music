import { modal, download, close } from './ui.js'
import { state } from './state.js'
import { strToU8, zipSync, unzipSync, strFromU8 } from '../lib/vendor.js'
import { review } from './importer.js'
import { coverCount } from './library.js'
async function backup() {
  modal('正在打包', '正在整理乐谱与音视频…')
  let z = {},
    items = []
  for (let r of state.data) {
    let o = {
      ...r,
    }
    for (let k of ['source', 'media'])
      if (r[k]) {
        let path = items.length + '/' + k
        z[path] = new Uint8Array(await r[k].arrayBuffer())
        o[k] = {
          path,
          type: r[k].type,
          name: r[k].name,
        }
      }
    items.push(o)
  }
  z['legato.json'] = strToU8(
    JSON.stringify({
      items,
      cfg: state.cfg,
      version: 1,
    }),
  )
  download(
    new Blob(
      [
        zipSync(z, {
          level: 1,
        }),
      ],
      {
        type: 'application/zip',
      },
    ),
    'Legato-' + new Date().toISOString().slice(0, 10) + '.zip',
  )
  close()
}
async function restore([f]) {
  let z = unzipSync(new Uint8Array(await f.arrayBuffer())),
    v = JSON.parse(strFromU8(z['legato.json']))
  for (let r of v.items) {
    if (
      !Array.isArray(r.names) ||
      !r.names.every((n) => typeof n === 'string') ||
      typeof r.author !== 'string' ||
      typeof r.title !== 'string' ||
      !/^[\w-]+$/.test(r.id) ||
      !Number.isInteger(r.art) ||
      r.art < 0 ||
      r.art >= coverCount
    )
      throw Error('备份信息无效')
    for (let k of ['source', 'media'])
      if (r[k]) {
        let { name, path, type } = r[k]
        if (!z[path]) throw Error('备份缺少附件')
        r[k] = new File([z[path]], name, {
          type,
        })
      }
  }
  if (
    !/^#[0-9a-f]{6}$/i.test(v.cfg?.color) ||
    !(Number(v.cfg.vol) >= 0 && Number(v.cfg.vol) <= 100)
  )
    throw Error('阅读设置无效')
  v.cfg.vol = Number(v.cfg.vol)
  review(v.items, [], v.cfg)
}
export { backup, restore }
