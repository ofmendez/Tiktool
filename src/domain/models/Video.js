/**
 * Video Domain Model
 *
 * Factory para garantizar la integridad y normalización de los datos del video.
 * Independientemente de si viene de red o local, el dominio solo conoce este formato.
 */
export function createVideo({
  id,
  name,
  url,
  directPlaybackUrl = null,
  thumbnailUrl,
  thumbnailFallbackUrl,
  sourceType,
  relativePath = null,
  metadata = {},
}) {
  if (!id || !name || !url) {
    throw new Error('Video inválido: Faltan campos obligatorios (id, name, url)')
  }

  return {
    id,
    name,
    url,
    directPlaybackUrl,
    thumbnailUrl,
    thumbnailFallbackUrl,
    sourceType, // 'local' | 'network'
    relativePath,
    metadata: {
      duration: metadata.duration || 0,
      size: metadata.size || 0,
      format: metadata.format || 'unknown',
      ...metadata,
    },
  }
}
