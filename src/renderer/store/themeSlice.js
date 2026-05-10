import { createSlice } from '@reduxjs/toolkit'

function getSavedTheme() {
  try { return localStorage.getItem('tm_theme') || 'light' } catch { return 'light' }
}

const saved = getSavedTheme()
try { document.documentElement.setAttribute('data-theme', saved) } catch {}

const themeSlice = createSlice({
  name: 'theme',
  initialState: { mode: saved },
  reducers: {
    toggleTheme(state) {
      state.mode = state.mode === 'light' ? 'dark' : 'light'
      try {
        localStorage.setItem('tm_theme', state.mode)
        document.documentElement.setAttribute('data-theme', state.mode)
      } catch {}
    },
    setTheme(state, action) {
      state.mode = action.payload
      try {
        localStorage.setItem('tm_theme', state.mode)
        document.documentElement.setAttribute('data-theme', state.mode)
      } catch {}
    },
  },
})

export const { toggleTheme, setTheme } = themeSlice.actions
export default themeSlice.reducer
