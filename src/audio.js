import { state } from './state.js'
function audio() {
  state.ctx ??= new AudioContext()
  if (state.ctx.state === 'suspended') state.ctx.resume()
  return state.ctx
}
const sample = (n) => Math.max(24, Math.min(102, Math.round(n / 6) * 6)),
  key = (t, n) => t.sound + '-' + sample(n.midi)
function warm() {
  if (!state.ctx) return
  let keys = new Set(state.tracks.flatMap((t) => t.notes.map((n) => key(t, n))))
  return Promise.all(
    [...keys].map((k) => {
      if (!state.cache.has(k))
        state.cache.set(
          k,
          fetch('s/' + k + '.mp3')
            .then((r) => r.arrayBuffer())
            .then((b) => state.ctx.decodeAudioData(b))
            .catch(() => null),
        )
      return state.cache.get(k)
    }),
  )
}
function tone(c, out, t, n, when, len) {
  let g = c.createGain(),
    a,
    buf = state.samples[key(t, n)],
    level =
      (0.24 * (t.vol / 100) * Math.max(0.28, n.velocity) * state.cfg.vol) / 100
  if (buf) {
    a = c.createBufferSource()
    a.buffer = buf
    a.playbackRate.value = 2 ** ((n.midi - sample(n.midi)) / 12)
    if (len > 2.9 && [40, 42, 71, 73, 48].includes(t.sound)) {
      a.loop = true
      a.loopStart = 1
      a.loopEnd = 3
    }
  } else {
    a = c.createOscillator()
    a.frequency.value = 440 * 2 ** ((n.midi - 69) / 12)
    level *= 0.4
  }
  let release = [0, 46, 24].includes(t.sound) ? 0.34 : 0.13
  g.gain.setValueAtTime(0, when)
  g.gain.linearRampToValueAtTime(level, when + 0.012)
  g.gain.setTargetAtTime(0, when + Math.max(0.024, len), release / 4)
  a.connect(g).connect(out)
  a.start(when)
  a.stop(when + len + release + 0.04)
}
async function prepare() {
  audio()
  await warm()
  for (let [k, v] of state.cache) state.samples[k] = await v
  state.events = state.tracks
    .filter((t) => !t.mute && (!state.tracks.some((m) => m.solo) || t.solo))
    .flatMap((t) =>
      t.notes.map((n) => ({
        t,
        n,
        time: n.time,
      })),
    )
    .sort((a, b) => a.time - b.time)
}
export { audio, sample, key, warm, tone, prepare }
