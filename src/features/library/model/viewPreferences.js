export const LIBRARY_VIEW_OPTIONS = [
  { value: 'large', label: 'Cuadrícula grande' },
  { value: 'default', label: 'Cuadrícula predeterminada' },
  { value: 'comfortable', label: 'Cuadrícula cómoda' },
  { value: 'compact', label: 'Cuadrícula compacta' },
  { value: 'list', label: 'Lista' },
]

export const LIBRARY_SORT_OPTIONS = [
  { value: 'type', label: 'Tipo' },
  { value: 'name', label: 'Nombre' },
  { value: 'newest', label: 'Más reciente' },
  { value: 'size', label: 'Tamaño' },
]

export const LIBRARY_SORT_DIRECTION_OPTIONS = [
  { value: 'asc', label: 'Ascendente' },
  { value: 'desc', label: 'Descendente' },
]

export const LIBRARY_PREFERENCE_KEYS = {
  viewMode: 'tiktool-library-view',
  sortBy: 'tiktool-library-sort',
  sortDirection: 'tiktool-library-direction',
}

export const LIBRARY_PREFERENCE_DEFAULTS = {
  viewMode: 'default',
  sortBy: 'name',
  sortDirection: 'asc',
}

export const LIBRARY_VIEW_MODES = LIBRARY_VIEW_OPTIONS.map((option) => option.value)
export const LIBRARY_SORT_CRITERIA = LIBRARY_SORT_OPTIONS.map((option) => option.value)
export const LIBRARY_SORT_DIRECTIONS = LIBRARY_SORT_DIRECTION_OPTIONS.map((option) => option.value)
