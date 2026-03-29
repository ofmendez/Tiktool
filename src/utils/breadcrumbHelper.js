export const MAX_LABEL_LENGTH = 20
export const MAX_VISIBLE_CRUMBS = 3

export function truncate(name) {
  return name.length > MAX_LABEL_LENGTH ? `${name.slice(0, MAX_LABEL_LENGTH)}…` : name
}

export function buildCrumbs(currentPath) {
  if (!currentPath) return []
  const segments = currentPath.split('/')
  return segments.map((segment, i) => ({
    label: segment,
    path: segments.slice(0, i + 1).join('/'),
  }))
}
