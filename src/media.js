import { stop } from './playback.js'
import { state } from './state.js'
import { modal, B, $ } from './ui.js'
function original() {
  stop()
  if (!state.current.media) {
    modal(
      '对照原曲',
      '<p>为本谱关联音频或视频后，即可在读谱时对照播放。</p>' +
        B('addOriginal', 'upload', '选择 MP3 / MP4', 'primary'),
    )
    return
  }
  if ($('#player')) {
    $('#player').remove()
    URL.revokeObjectURL(state.mediaURL)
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
  $(tag, el).playbackRate = state.rate
  $(tag, el)
    .play()
    .catch(() => {})
}
export { original }
