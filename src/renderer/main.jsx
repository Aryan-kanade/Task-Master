import React from 'react'
import ReactDOM from 'react-dom/client'
import { Provider } from 'react-redux'
import { store } from './store'
import { App } from './components/App'
import { ErrorBoundary } from './components/ErrorBoundary'
import './styles/global.css'
import './styles/dashboard.css'
import './styles/modal.css'
import './styles/sidebar.css'
import './styles/ai.css'
import './styles/focus.css'

// Apply saved theme immediately before render (prevents flash)
let savedTheme = 'light'; try { savedTheme = localStorage.getItem('tm_theme') || 'light' } catch {}
document.documentElement.setAttribute('data-theme', savedTheme)

ReactDOM.createRoot(document.getElementById('root')).render(
  <Provider store={store}>
    <ErrorBoundary><App /></ErrorBoundary>
  </Provider>
)
