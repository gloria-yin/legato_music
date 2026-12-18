import { save } from './database.js'
import { stop, start } from './playback.js'
import { state } from './state.js'
import { modal, B, $ } from './ui.js'
function original() {
  if ($('#player')) {
    $('#player audio,#player video')?.pause()
    $('#player').remove()
    URL.revokeObjectURL(state.mediaURL)
    state.mediaURL = null
    return
  }
  stop()
  if (!state.current.media) {
    modal(
      '对照原曲',
      '<p>为本谱关联音频或视频后，即可在读谱时对照播放。</p>' +
        B('addOriginal', 'upload', '选择 MP3 / MP4', 'primary'),
    )
    return
  }
  let el = document.createElement('div')
  el.id = 'player'
  state.mediaURL = URL.createObjectURL(state.current.media)
  let tag = state.current.media.type.startsWith('video') ? 'video' : 'audio'
  el.innerHTML =
    '<' +
    tag +
    ' controls playsinline src="' +
    state.mediaURL +
    '"></' +
    tag +
    '>' +
    B('original', 'x', '', '', '关闭原曲')
  $('.reader').append(el)
  $(tag, el).onplay = () => {
    if (state.playing && !$(tag, el).paused) stop()
  }
  $(tag, el).playbackRate = state.rate
  $(tag, el)
    .play()
    .catch(() => {})
}
export { original }

function entrySeconds(value) {
  let match = /^(?:(\d+):([0-5]?\d(?:\.\d+)?)|(\d+(?:\.\d+)?))$/.exec(value.trim())
  if (!match) return NaN
  return match[3] ? Number(match[3]) : Number(match[1]) * 60 + Number(match[2])
}
function recording() {
  return state.current?.audioSource === 'recording' ? $('#alignedMedia') : null
}
function setupSource() {
  let select = $('#audioSource')
  if (!select) return
  if (state.current.media) {
    let media = $('#alignedMedia')
    state.alignedURL = URL.createObjectURL(state.current.media)
    media.src = state.alignedURL
    select.add(new Option('导入原曲', 'recording'))
  }
  select.value = state.current.audioSource || 'score'
  if (!select.value) select.value = 'score'
  function updateControls() {
    $('[data-a="mix"]').disabled = !!recording()
    $('[data-a="metro"]').disabled = !!recording()
    $('#dynamics').hidden = !!recording()
  }
  updateControls()
  select.onchange = () => {
    let playing = state.playing
    stop()
    $('#player audio,#player video')?.pause()
    state.current.audioSource = select.value
    updateControls()
    save([state.current])
    if (playing && state.bars.length) start()
  }
}
function releaseMedia() {
  for (let key of ['mediaURL', 'alignedURL']) {
    if (state[key]) URL.revokeObjectURL(state[key])
    state[key] = null
  }
}
export { entrySeconds, recording, setupSource, releaseMedia }
