export function getHoverPreviewSource(video) {
  return video?.directPlaybackUrl || video?.url || null
}

export function isHlsSource(source) {
  return /\.m3u8(?:$|[?#])/i.test(source || '')
}
