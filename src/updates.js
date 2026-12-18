const VERSION = '2.5.0'
const sw = navigator.serviceWorker
let reg,
  installPrompt,
  ready = false,
  pending = false,
  broken = false,
  applying = false,
  checking = false
let label = '正在检查离线资料…',
  detail = '',
  next = '',
  notice,
  failed = false,
  latest = ''
const standalone = () =>
  matchMedia('(display-mode: standalone)').matches || navigator.standalone
const root = new URL('./', location.href)
function paint() {
  const panel = document.getElementById('updates')
  if (!panel) return
  panel.querySelector('b').textContent = 'Legato ' + VERSION
  panel.querySelector('output').textContent = label
  panel.querySelector('p').textContent = detail
  const button = panel.querySelector('.checkApp')
  button.textContent = applying
    ? '正在切换版本…'
    : pending
      ? '确认更新并重新打开'
      : checking
        ? '正在检查…'
        : broken
          ? '修复离线资料'
          : failed && !reg?.active
            ? '重新下载'
            : '检查更新'
  button.disabled = applying || checking || !sw || !isSecureContext
  panel.querySelector('.addApp').hidden = !!standalone()
}
function status(l, d = '') {
  label = l
  detail = d
  paint()
}
function banner(msg, hide = false) {
  if (!notice) {
    notice = document.createElement('div')
    notice.id = 'offlineNotice'
    notice.role = 'status'
    document.body.append(notice)
  }
  notice.textContent = msg
  notice.hidden = !msg
  clearTimeout(banner.timer)
  if (hide) banner.timer = setTimeout(() => (notice.hidden = true), 4800)
}
function info(worker) {
  return new Promise((ok, no) => {
    const channel = new MessageChannel()
    const timer = setTimeout(() => no(Error('timeout')), 6000)
    channel.port1.onmessage = (e) => {
      clearTimeout(timer)
      channel.port1.close()
      ok(e.data)
    }
    worker.postMessage({ type: 'STATUS' }, [channel.port2])
  })
}
async function verified(manual = false) {
  if (!reg?.active || reg.installing || pending) return
  try {
    const state = await info(reg.active)
    if (pending || reg.installing) return
    ready = state.ready
    broken = !ready
    if (ready)
      status(
        '离线可用',
        manual ? '已是最新版本。' : '应用和音色已保存在当前浏览器。',
      )
    else
      status(
        '离线资料不完整',
        '已保存 ' + state.count + ' / ' + state.total + ' 项。联网后可修复。',
      )
  } catch {
    status('无法确认离线状态', '请重新打开后再试。')
  }
}
async function offer(worker) {
  if (!worker || !reg?.active || applying) return
  checking = false
  try {
    const state = await info(worker)
    if (!state.ready) throw Error('incomplete')
    if (worker.state !== 'installed') return
    pending = true
    next = state.version
    latest = state.build
    status(
      '有新版本 ' + next,
      '更新已准备好（' +
        latest.slice(0, 7) +
        '）。重新打开会中断当前操作，已保存的谱架和设置会保留。',
    )
    banner('更新已准备好 · 在设置中确认更新', true)
  } catch {
    status('更新未完成', '请联网重试，原有谱库已保留。')
  }
}
function problem(reason) {
  checking = false
  failed = true
  status(
    ready ? '离线可用 · 更新失败' : '离线保存未完成',
    '请检查网络和存储空间，然后重试。' + (reason || ''),
  )
  banner(
    ready ? '更新未完成，继续使用原版' : '暂未保存完整离线资料，请在设置中重试',
    true,
  )
}
function watch(worker) {
  if (!worker || worker.seenByLegato) return
  worker.seenByLegato = true
  checking = true
  failed = false
  status(
    reg.active ? '正在准备更新…' : '正在保存离线资料…',
    '首次约 21 MB，请保持页面打开。',
  )
  worker.addEventListener('statechange', () => {
    if (worker.state === 'installed' && reg.active) offer(worker)
    if (worker.state === 'redundant' && checking) problem()
    if (worker.state === 'activated') {
      checking = false
      verified()
    }
  })
}
async function setup() {
  if (!sw || !isSecureContext || location.protocol === 'file:') {
    status('当前环境不支持离线安装', '请使用 HTTPS 网站或本机 localhost 打开。')
    return
  }
  try {
    reg = await sw.getRegistration(root.href)
    if (!reg || reg.scope !== root.href) {
      banner('首次保存离线资料，请保持页面打开…')
      reg = await sw.register(new URL('sw.js', root), {
        scope: root.href,
        updateViaCache: 'none',
      })
    }
    reg.onupdatefound = () => watch(reg.installing)
    if (reg.installing) watch(reg.installing)
    else if (reg.waiting) await offer(reg.waiting)
    else if (reg.active) await verified()
  } catch (e) {
    problem(e.message)
  }
}
async function check() {
  if (checking || applying) return
  if (pending) {
    if (!reg?.waiting) {
      location.reload()
      return
    }
    applying = true
    paint()
    reg.waiting.postMessage({ type: 'APPLY' })
    setTimeout(() => {
      if (applying) {
        applying = false
        status('请重新打开应用', '若有其他标签页正在使用，请先保存进度。')
      }
    }, 9000)
    return
  }
  if (!navigator.onLine) {
    status(ready ? '离线可用' : '当前无网络', '联网后才能检查更新。')
    return
  }
  if (!reg?.active) {
    await setup()
    return
  }
  if (broken) {
    checking = true
    status('正在修复离线资料…')
    reg.active.postMessage({ type: 'REPAIR' })
    return
  }
  checking = true
  status('正在检查更新…')
  try {
    await reg.update()
    if (reg.installing) watch(reg.installing)
    else if (reg.waiting) await offer(reg.waiting)
    else {
      checking = false
      await verified(true)
    }
  } catch (e) {
    problem(e.message)
  }
}
if (sw) {
  sw.addEventListener('controllerchange', () => {
    if (applying) {
      applying = false
      location.reload()
    } else if (pending) {
      pending = false
      status('更新已启用', '请保存进度并重新打开此页。')
    }
  })
  sw.addEventListener('message', (e) => {
    if (!e.source?.scriptURL?.startsWith(root.href + 'sw.js')) return
    const { type, completed, total } = e.data || {}
    if (type === 'PROGRESS') {
      const msg =
        (reg?.active ? '准备更新' : '保存离线资料') +
        ' · ' +
        completed +
        ' / ' +
        total
      status(msg, '请保持页面打开。')
      if (!reg?.active) banner(msg)
    }
    if (type === 'INSTALL_FAILED') problem(e.data.reason)
    if (type === 'ACTIVE') {
      checking = false
      verified()
      banner('离线可用 · 可从设置添加到主屏幕', true)
    }
  })
}
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  installPrompt = e
  paint()
})
window.addEventListener('appinstalled', () => {
  installPrompt = null
  paint()
  banner('已安装 Legato', true)
})
async function addApp() {
  if (installPrompt) {
    await installPrompt.prompt()
    await installPrompt.userChoice
    installPrompt = null
  } else {
    detail =
      'iPhone / iPad 请在 Safari 轻点分享 → 添加到主屏幕。电脑或安卓请在浏览器菜单选择安装应用或添加到主屏幕。安装后请联网打开一次，确认显示「离线可用」。'
    paint()
  }
}
export function mountUpdates(container) {
  const panel = document.createElement('section')
  panel.id = 'updates'
  panel.innerHTML =
    '<div class="row"><b></b><span class="grow"></span><output></output></div><p></p><div class="row"><button class="checkApp"></button><button class="addApp">添加到主屏幕</button></div>'
  container.prepend(panel)
  panel.querySelector('.checkApp').onclick = check
  panel.querySelector('.addApp').onclick = addApp
  paint()
}
setup()
