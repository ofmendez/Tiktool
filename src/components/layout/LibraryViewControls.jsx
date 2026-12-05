import { useEffect, useRef, useState } from 'react'
import {
  LIBRARY_SORT_DIRECTION_OPTIONS,
  LIBRARY_SORT_OPTIONS,
  LIBRARY_VIEW_OPTIONS,
} from '@/features/library/model/viewPreferences'

function RadioOption({ name, value, selectedValue, label, onChange }) {
  const isSelected = value === selectedValue

  return (
    <label
      className={`flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl px-3 text-sm transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-indigo-300 ${
        isSelected ? 'bg-indigo-400/10 text-white' : 'text-gray-300 hover:bg-white/5'
      }`}
    >
      <span>{label}</span>
      <input
        className="peer sr-only"
        type="radio"
        name={name}
        value={value}
        checked={isSelected}
        onChange={() => onChange(value)}
      />
      <span
        aria-hidden="true"
        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-indigo-300 ${
          isSelected ? 'border-indigo-300' : 'border-gray-500'
        }`}
      >
        {isSelected && <span className="h-2.5 w-2.5 rounded-full bg-indigo-300" />}
      </span>
    </label>
  )
}

function AdjustmentsIcon() {
  return (
    <svg aria-hidden="true" className="h-5 w-5" fill="none" viewBox="0 0 24 24">
      <path
        d="M4 7h9m4 0h3M4 17h3m4 0h9M13 4v6M7 14v6"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.8"
      />
      <circle cx="15" cy="7" r="2" fill="currentColor" />
      <circle cx="9" cy="17" r="2" fill="currentColor" />
    </svg>
  )
}

function SelectionDot({ selected }) {
  return (
    <span
      aria-hidden="true"
      className={`flex h-4 w-4 items-center justify-center rounded-full border ${
        selected ? 'border-indigo-300' : 'border-gray-500'
      }`}
    >
      {selected && <span className="h-2 w-2 rounded-full bg-indigo-300" />}
    </span>
  )
}

export function LibraryViewControls({
  viewMode,
  onViewModeChange,
  sortBy,
  onSortByChange,
  sortDirection,
  onSortDirectionChange,
}) {
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef(null)
  const triggerRef = useRef(null)
  const viewLabel =
    LIBRARY_VIEW_OPTIONS.find((option) => option.value === viewMode)?.label || 'Vista'
  const sortLabel =
    LIBRARY_SORT_OPTIONS.find((option) => option.value === sortBy)?.label || 'Nombre'

  useEffect(() => {
    if (!isOpen) return undefined

    function handlePointerDown(event) {
      if (!containerRef.current?.contains(event.target)) setIsOpen(false)
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setIsOpen(false)
        triggerRef.current?.focus()
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  return (
    <>
      {isOpen && (
        <button
          type="button"
          tabIndex={-1}
          aria-label="Cerrar opciones de vista y orden"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={() => setIsOpen(false)}
          className="fixed inset-0 z-30 cursor-default border-0 bg-black/65 p-0 backdrop-blur-[1px]"
        />
      )}

      <div className="sticky top-16 z-40 -mx-4 px-4 py-2 sm:top-20">
        <div className="flex justify-end">
          <div ref={containerRef} className="relative">
            <button
              ref={triggerRef}
              type="button"
              aria-expanded={isOpen}
              aria-controls="library-view-options"
              aria-haspopup="dialog"
              onClick={() => setIsOpen((open) => !open)}
              className="flex min-h-11 items-center gap-2 rounded-xl border border-white/10 bg-[#101018]/95 px-3 text-sm text-gray-100 shadow-sm transition hover:border-white/20 hover:bg-[#171722] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300"
            >
              <AdjustmentsIcon />
              <span>Vista</span>
              <span className="max-w-28 truncate text-xs text-gray-400">
                {viewMode === 'default' ? 'Predeterminada' : viewLabel} · {sortLabel}{' '}
                {sortDirection === 'asc' ? '↑' : '↓'}
              </span>
            </button>

            {isOpen && (
              <section
                id="library-view-options"
                role="dialog"
                aria-label="Opciones de vista y orden"
                className="absolute right-0 top-[calc(100%+0.25rem)] max-h-[70vh] w-[min(18rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded-2xl border border-white/10 bg-[#11111a] p-3 text-gray-100 shadow-xl shadow-black/40"
              >
                <fieldset>
                  <legend className="px-3 pb-1 pt-2 text-xs font-semibold uppercase tracking-[0.12em] text-gray-400">
                    Vista
                  </legend>
                  <div className="space-y-0.5">
                    {LIBRARY_VIEW_OPTIONS.map((option) => (
                      <RadioOption
                        key={option.value}
                        name="library-view-mode"
                        value={option.value}
                        selectedValue={viewMode}
                        label={option.label}
                        onChange={onViewModeChange}
                      />
                    ))}
                  </div>
                </fieldset>

                <fieldset className="mt-3 border-t border-white/10 pt-3">
                  <legend className="px-3 pb-1 text-xs font-semibold uppercase tracking-[0.12em] text-gray-400">
                    Ordenar por
                  </legend>
                  <div className="space-y-0.5">
                    {LIBRARY_SORT_OPTIONS.map((option) => (
                      <RadioOption
                        key={option.value}
                        name="library-sort-by"
                        value={option.value}
                        selectedValue={sortBy}
                        label={option.label}
                        onChange={onSortByChange}
                      />
                    ))}
                  </div>
                </fieldset>

                <fieldset className="mt-3 border-t border-white/10 pt-3">
                  <legend className="px-3 pb-2 text-xs font-semibold uppercase tracking-[0.12em] text-gray-400">
                    Dirección
                  </legend>
                  <div className="grid grid-cols-2 gap-2">
                    {LIBRARY_SORT_DIRECTION_OPTIONS.map((option) => {
                      const selected = sortDirection === option.value

                      return (
                        <label
                          key={option.value}
                          className={`flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 text-sm transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-indigo-300 ${
                            selected
                              ? 'border-indigo-300/40 bg-indigo-400/10 text-white'
                              : 'border-white/10 text-gray-300 hover:bg-white/5'
                          }`}
                        >
                          <span>{option.label}</span>
                          <input
                            className="peer sr-only"
                            type="radio"
                            name="library-sort-direction"
                            value={option.value}
                            checked={selected}
                            onChange={() => onSortDirectionChange(option.value)}
                          />
                          <SelectionDot selected={selected} />
                        </label>
                      )
                    })}
                  </div>
                </fieldset>
              </section>
            )}
          </div>
        </div>
      </div>
    </>
  )
}
