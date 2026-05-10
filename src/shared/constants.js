// IPC Channels
export const IPC = {
  // DB ops
  TASKS_GET_ALL: 'tasks:get-all',
  TASKS_CREATE: 'tasks:create',
  TASKS_UPDATE: 'tasks:update',
  TASKS_DELETE: 'tasks:delete',
  TASKS_MARK_NOTIFIED: 'tasks:mark-notified',

  // Analytics
  ANALYTICS_GET: 'analytics:get',
  ANALYTICS_LOG: 'analytics:log',

  // AI
  AI_SCHEDULE: 'ai:schedule',
  AI_ANALYZE: 'ai:analyze',
  AI_RESCHEDULE: 'ai:reschedule',

  // Sync (main → renderer)
  TASKS_UPDATED: 'sync:tasks-updated',
  CURRENT_TASK: 'sync:current-task',
  NEXT_TASK: 'sync:next-task',

  // Window
  OPEN_DASHBOARD: 'window:open-dashboard',
  TOGGLE_WIDGET: 'window:toggle-widget',
  FOCUS_MODE_START: 'focus:start',
  FOCUS_MODE_STOP: 'focus:stop',
}

export const PRIORITY = {
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high',
  CRITICAL: 'critical',
}

export const PRIORITY_COLOR = {
  low: '#4ade80',
  medium: '#facc15',
  high: '#f97316',
  critical: '#ef4444',
}
