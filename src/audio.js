import { state } from './state.js'
function audio() {
  state.ctx ??= new AudioContext()
  if (state.ctx.state === 'suspended') state.ctx.resume()
  return state.ctx
}
const sample = (n) => Math.max(24, Math.min(102, Math.round(n / 6) * 6)),
  key = (t, n) => t.sound + '-' + sample(n.midi)
function playbackTracks() {
  return state.current?.audioSource === 'piano'
    ? state.tracks.map((track) => ({ ...track, sound: 0 }))
    : state.tracks
}
function warm() {
  if (!state.ctx) return
  let keys = new Set(playbackTracks().flatMap((t) => t.notes.map((n) => key(t, n))))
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
    velocity = Math.max(0, Math.min(1, n.velocity)),
    level = 0.27 * (t.vol / 100) * velocity ** 1.25 * (state.cfg.vol / 100)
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
  let percussive = [0, 46, 24].includes(t.sound)
  let attack = Math.min(len * 0.4, percussive ? 0.005 : 0.055 - velocity * 0.03)
  let release = percussive ? 0.32 + Math.min(0.32, len * 0.28) : 0.21
  g.gain.setValueAtTime(0, when)
  g.gain.linearRampToValueAtTime(level, when + attack)
  if (!percussive) g.gain.setTargetAtTime(level * 0.83, when + attack, 0.12)
  g.gain.setTargetAtTime(0, when + Math.max(0.024, len), release / 5)
  let filter = c.createBiquadFilter()
  filter.type = 'lowpass'
  filter.Q.value = -3
  filter.frequency.value = Math.min(
    c.sampleRate * 0.46,
    1800 + 10800 * velocity ** 1.7 + Math.max(0, n.midi - 60) * 65,
  )
  a.connect(filter).connect(g).connect(out)
  a.start(when)
  a.stop(when + len + release + 0.04)
}
async function prepare() {
  audio()
  await warm()
  for (let [k, v] of state.cache) state.samples[k] = await v
  state.events = playbackTracks()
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
