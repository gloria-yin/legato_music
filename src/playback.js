import { state } from './state.js'
import { dynamicLabel } from './dynamics.js'
import { recording } from './media.js'
import { $, I, reader, toast } from './ui.js'
import { save } from './database.js'
import { render, sync, highlight } from './reader.js'
import { prepare, tone } from './audio.js'
function stop() {
  state.token++
  let media = $('#alignedMedia')
  if (media) {
    media.onended = media.onpause = media.onerror = null
    media.pause()
  }
  cancelAnimationFrame(state.frame)
  if (state.bus) {
    let g = state.bus
    g.gain.setTargetAtTime(0, state.ctx.currentTime, 0.012)
    setTimeout(() => g.disconnect(), 90)
    state.bus = null
  }
  state.lit.forEach((n) => n.classList.remove('sounding'))
  state.lit = []
  state.playing = false
  if ($('#dynamics')) $('#dynamics').textContent = ''
  if ($('footer [data-a=play]')) $('footer [data-a=play]').innerHTML = I('play')
  if (state.current && reader()) save([state.current])
}
function seek(t, run = state.playing) {
  stop()
  state.position = t
  state.active = Math.max(
    0,
    state.bars.findLastIndex((b) => b.time <= state.position + 0.001),
  )
  if (state.page !== state.bars[state.active].page) {
    state.page = state.bars[state.active].page || 1
    render()
  }
  sync()
  highlight()
  if (run) start()
}
async function start() {
  if (!state.bars.length) return
  $('#player audio,#player video')?.pause()
  let id = ++state.token
  state.playing = true
  $('footer [data-a=play]').innerHTML = I('pause')
  if (
    state.position >= state.duration - 0.01 ||
    (state.loop &&
      (state.position >= state.loop.end || state.position < state.loop.start))
  )
    state.position = state.loop?.start || 0
  let media = recording()
  let offset = Number(state.current.entryTime) || 0
  if (media) {
    let fail = () => {
      if (id !== state.token) return
      stop()
      toast('无法播放此位置，请检查原曲格式、时长和入场时间')
    }
    let target = offset + state.position
    if (target >= media.duration) return fail()
    media.onerror = fail
    media.onended = () => {
      if (id === state.token) seek(state.loop?.start || 0, !!state.loop)
    }
    media.onpause = () => {
      if (id === state.token && media.paused && !media.ended) stop()
    }
    try {
      media.volume = state.cfg.vol / 100
      media.playbackRate = state.rate
      media.currentTime = target
      await media.play()
      if (id !== state.token) return
      if (target >= media.duration) return fail()
    } catch {
      return fail()
    }
  } else {
    await prepare()
    if (id !== state.token) return
    scheduleNotes()
  }
  function scheduleNotes() {
    state.bus = state.ctx.createGain()
    state.bus.connect(state.ctx.destination)
    state.base = state.ctx.currentTime + 0.05 - state.position / state.rate
    state.next = 0
    if (state.metro) {
      let clicks = []
      for (let i = 0; i < state.bars.length; i++) {
        let b = state.bars[i],
          end = state.bars[i + 1]?.time ?? state.duration,
          n = Math.max(
            1,
            Math.round(
              (state.bars[i + 1]?.q ??
                state.score.header.secondsToTicks(end) / state.score.header.ppq) -
                b.q,
            ),
          )
        for (let j = 0; j < n; j++)
          clicks.push({
            time: b.time + (j * (end - b.time)) / n,
            beat: j ? 700 : 980,
          })
      }
      state.events.push(...clicks)
      state.events.sort((a, b) => a.time - b.time)
    }
    while (state.events[state.next]?.time < state.position - 0.018) state.next++
    state.dynamicIndex = state.next
    $('#dynamics').textContent = ''
  }
  function tick() {
    if (id !== state.token) return
    state.position = Math.max(
      0,
      media
        ? media.currentTime - offset
        : (state.ctx.currentTime - state.base) * state.rate,
    )
    if (state.position >= (state.loop?.end || state.duration)) {
      seek(state.loop?.start || 0, !!state.loop)
      return
    }
    while (
      !media && state.next < state.events.length &&
      state.events[state.next].time <
        Math.min(
          state.position + 0.24 * state.rate,
          state.loop?.end ?? Infinity,
        )
    ) {
      let { t, n, time, beat } = state.events[state.next++],
        w = Math.max(state.ctx.currentTime, state.base + time / state.rate)
      if (beat) {
        let o = state.ctx.createOscillator(),
          g = state.ctx.createGain()
        o.frequency.value = beat
        g.gain.setValueAtTime((0.065 * state.cfg.vol) / 100, w)
        g.gain.exponentialRampToValueAtTime(0.0001, w + 0.06)
        o.connect(g).connect(state.bus)
        o.start(w)
        o.stop(w + 0.07)
      } else tone(state.ctx, state.bus, t, n, w, n.duration / state.rate)
    }
    if (!media) {
      let peak = 0
      while (state.events[state.dynamicIndex]?.time <= state.position + 0.01) {
        let event = state.events[state.dynamicIndex++]
        if (event.n) peak = Math.max(peak, event.n.velocity)
      }
      if (peak) $('#dynamics').textContent = dynamicLabel(peak)
    }
    let j = Math.max(
      0,
      state.bars.findLastIndex((b) => b.time <= state.position + 0.012),
    )
    if (j !== state.active || state.position < 0.04) {
      state.active = j
      if (state.cfg.follow && state.page !== state.bars[j].page) {
        state.page = state.bars[j].page || 1
        render()
      }
      highlight()
      if (state.cfg.follow) {
        let m = $('.measure.active'),
          box = m?.getBoundingClientRect(),
          d = $('#desk')
        if (
          box &&
          (box.bottom > d.getBoundingClientRect().bottom - 35 ||
            box.top < d.getBoundingClientRect().top)
        )
          m.scrollIntoView({
            block: 'center',
            inline: 'nearest',
          })
      }
    }
    let stamp = state.playTimes.findLast(
      (t) => t.tstamp <= state.position * 1000,
    )
    if (stamp && state.lit[0]?.id !== stamp.on[0]) {
      state.lit.forEach((n) => n.classList.remove('sounding'))
      state.lit = stamp.on
        .map((id) => document.getElementById(id))
        .filter(Boolean)
      state.lit.forEach((n) => n.classList.add('sounding'))
    }
    sync()
    state.frame = requestAnimationFrame(tick)
  }
  tick()
}
export { stop, seek, start }
