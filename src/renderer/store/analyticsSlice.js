import { createSlice, createAsyncThunk } from '@reduxjs/toolkit'

export const fetchAnalytics = createAsyncThunk('analytics/fetch', async (days = 7) => {
  return await window.api.getAnalytics(days)
})

export const runAISchedule = createAsyncThunk('ai/schedule', async (text, { rejectWithValue }) => {
  try {
    const result = await window.api.aiSchedule(text)
    if (result?.error) return rejectWithValue(result.error)
    if (!Array.isArray(result)) return rejectWithValue('No tasks found in response')
    return result
  } catch (e) {
    return rejectWithValue(e.message || 'AI schedule failed')
  }
})

export const runAIAnalysis = createAsyncThunk('ai/analyze', async (_, { rejectWithValue }) => {
  try {
    const result = await window.api.aiAnalyze()
    if (!result)          return rejectWithValue('No response from AI')
    if (result?.error)    return rejectWithValue(result.error)
    // Validate shape
    if (typeof result.score === 'undefined') return rejectWithValue('AI returned unexpected format')
    return result
  } catch (e) {
    return rejectWithValue(e.message || 'AI analysis failed')
  }
})

export const runAIReschedule = createAsyncThunk('ai/reschedule', async (task, { rejectWithValue }) => {
  try {
    const result = await window.api.aiReschedule(task)
    if (result?.error) return rejectWithValue(result.error)
    return result
  } catch (e) {
    return rejectWithValue(e.message || 'AI reschedule failed')
  }
})

const analyticsSlice = createSlice({
  name: 'analytics',
  initialState: {
    data: [],
    loading: false,
    aiInsights: null,
    aiLoading: false,
    aiError: null,
    aiScheduledTasks: [],
  },
  reducers: {
    clearAIScheduled: (state) => { state.aiScheduledTasks = []; state.aiError = null },
    clearAIError:     (state) => { state.aiError = null },
    removeScheduledTask: (state, action) => {
      state.aiScheduledTasks = state.aiScheduledTasks.filter((_, i) => i !== action.payload)
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchAnalytics.fulfilled, (state, action) => {
        state.data = action.payload || []
      })
      // Schedule
      .addCase(runAISchedule.pending, (state) => { state.aiLoading = true; state.aiError = null })
      .addCase(runAISchedule.fulfilled, (state, action) => {
        state.aiLoading = false
        state.aiScheduledTasks = action.payload || []
      })
      .addCase(runAISchedule.rejected, (state, action) => {
        state.aiLoading = false
        state.aiError = action.payload || 'AI schedule failed'
      })
      // Analyze
      .addCase(runAIAnalysis.pending, (state) => { state.aiLoading = true; state.aiError = null; state.aiInsights = null })
      .addCase(runAIAnalysis.fulfilled, (state, action) => {
        state.aiLoading = false
        state.aiInsights = action.payload
      })
      .addCase(runAIAnalysis.rejected, (state, action) => {
        state.aiLoading = false
        state.aiError = action.payload || 'AI analysis failed'
      })
      // Reschedule
      .addCase(runAIReschedule.pending, (state) => { state.aiLoading = true; state.aiError = null })
      .addCase(runAIReschedule.fulfilled, (state) => { state.aiLoading = false })
      .addCase(runAIReschedule.rejected, (state, action) => {
        state.aiLoading = false
        state.aiError = action.payload || 'AI reschedule failed'
      })
  },
})

export const { clearAIScheduled, clearAIError, removeScheduledTask } = analyticsSlice.actions
export default analyticsSlice.reducer
