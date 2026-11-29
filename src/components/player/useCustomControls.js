export function useCustomControls() {
  return import.meta.env.VITE_USE_CUSTOM_CONTROLS === 'true'
}
