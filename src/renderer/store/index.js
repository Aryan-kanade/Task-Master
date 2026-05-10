import { configureStore } from '@reduxjs/toolkit'
import tasksReducer from './tasksSlice'
import analyticsReducer from './analyticsSlice'
import themeReducer from './themeSlice'

export const store = configureStore({
  reducer: {
    tasks: tasksReducer,
    analytics: analyticsReducer,
    theme: themeReducer,
  },
})
