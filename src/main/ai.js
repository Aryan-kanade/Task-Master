const https = require('https')
const fs    = require('fs')
const path  = require('path')

// ── Provider definitions ──────────────────────────────────────────────────
const PROVIDERS = {
  anthropic: {
    name:    'Anthropic',
    hostname:'api.anthropic.com',
    path:    '/v1/messages',
    model:   'claude-haiku-4-5-20251001',   // cheapest/fastest for task app
    keyHint: 'sk-ant-...',
    steps: [
      'Go to console.anthropic.com',
      'Sign up or log in',
      'Click "API Keys" in the left sidebar',
      'Click "Create Key" and copy it',
    ],
    buildBody: (system, user, model) => JSON.stringify({
      model:      model,
      max_tokens: 1024,
      system:     system,
      messages:   [{ role:'user', content: user }],
    }),
    buildHeaders: (key, body) => ({
      'Content-Type':      'application/json',
      'x-api-key':         key,
      'anthropic-version': '2023-06-01',
      'Content-Length':    Buffer.byteLength(body),
    }),
    extractText:  (p) => p.content?.[0]?.text,
    extractError: (p) => p.error?.message,
    testBody: (model) => JSON.stringify({
      model:      model,
      max_tokens: 5,
      system:     'You are a helpful assistant.',
      messages:   [{ role:'user', content:'hi' }],
    }),
  },

  openai: {
    name:    'OpenAI',
    hostname:'api.openai.com',
    path:    '/v1/chat/completions',
    model:   'gpt-4o-mini',
    keyHint: 'sk-...',
    steps: [
      'Go to platform.openai.com',
      'Sign up or log in',
      'Click your profile → "API Keys"',
      'Click "Create new secret key" and copy it',
    ],
    buildBody: (system, user, model) => JSON.stringify({
      model:      model,
      max_tokens: 1024,
      messages:   [
        { role:'system', content: system },
        { role:'user',   content: user   },
      ],
    }),
    buildHeaders: (key, body) => ({
      'Content-Type':   'application/json',
      'Authorization':  `Bearer ${key}`,
      'Content-Length': Buffer.byteLength(body),
    }),
    extractText:  (p) => p.choices?.[0]?.message?.content,
    extractError: (p) => p.error?.message,
    testBody: (model) => JSON.stringify({
      model:      model,
      max_tokens: 5,
      messages:   [{ role:'user', content:'hi' }],
    }),
  },

  gemini: {
    name:    'Google Gemini',
    hostname:'generativelanguage.googleapis.com',
    path:    '/v1beta/models/{model}:generateContent',
    model:   'gemini-1.5-flash',
    keyHint: 'AIza...',
    steps: [
      'Go to aistudio.google.com',
      'Sign in with your Google account',
      'Click "Get API Key" → "Create API key"',
      'Copy the key starting with AIza',
    ],
    buildBody: (system, user) => JSON.stringify({
      contents: [{ parts:[{ text: system + '\n\n' + user }] }],
    }),
    buildHeaders: (_key, body) => ({
      'Content-Type':   'application/json',
      'Content-Length': Buffer.byteLength(body),
    }),
    buildPath: (basePath, model, key) =>
      basePath.replace('{model}', model) + '?key=' + key,
    extractText:  (p) => p.candidates?.[0]?.content?.parts?.[0]?.text,
    extractError: (p) => p.error?.message,
    testBody: (_model) => JSON.stringify({
      contents: [{ parts:[{ text:'hi' }] }],
    }),
  },

  groq: {
    name:    'Groq',
    hostname:'api.groq.com',
    path:    '/openai/v1/chat/completions',
    model:   'llama-3.1-8b-instant',
    keyHint: 'gsk_...',
    steps: [
      'Go to console.groq.com',
      'Sign up or log in (free)',
      'Click "API Keys" in the sidebar',
      'Click "Create API Key" and copy it',
    ],
    buildBody: (system, user, model) => JSON.stringify({
      model:      model,
      max_tokens: 1024,
      messages:   [
        { role:'system', content: system },
        { role:'user',   content: user   },
      ],
    }),
    buildHeaders: (key, body) => ({
      'Content-Type':   'application/json',
      'Authorization':  `Bearer ${key}`,
      'Content-Length': Buffer.byteLength(body),
    }),
    extractText:  (p) => p.choices?.[0]?.message?.content,
    extractError: (p) => p.error?.message,
    testBody: (model) => JSON.stringify({
      model:      model,
      max_tokens: 5,
      messages:   [{ role:'user', content:'hi' }],
    }),
  },
}

// ── Config storage ────────────────────────────────────────────────────────
let _configPath = null
function configPath() {
  if (!_configPath) {
    const { app } = require('electron')
    _configPath = path.join(app.getPath('userData'), 'ai_config.json')
  }
  return _configPath
}

function loadConfig() {
  try { return JSON.parse(fs.readFileSync(configPath(), 'utf8')) } catch { return {} }
}
function saveConfig(cfg) {
  try { fs.writeFileSync(configPath(), JSON.stringify(cfg, null, 2), 'utf8') }
  catch (e) { console.error('[AI] saveConfig error:', e.message) }
}

function getConfig() {
  const cfg      = loadConfig()
  const provider = cfg.provider || 'anthropic'
  const def      = PROVIDERS[provider] || PROVIDERS.anthropic
  return { provider, key: cfg.key || '', model: cfg.model || def.model }
}

function saveProvider(provider, key, model) {
  const k   = (key || '').replace(/\s/g, '')   // strip ALL whitespace
  const def = PROVIDERS[provider] || PROVIDERS.anthropic
  saveConfig({ provider, key: k, model: model || def.model })
}

function deleteProvider() { try { fs.unlinkSync(configPath()) } catch (_) {} }

function getKey() {
  const cfg = getConfig()
  return (cfg.key && cfg.key.length > 8) ? cfg.key : null
}
function getKeyMasked() {
  const k = getKey()
  if (!k) return ''
  if (k.length <= 12) return '***'
  return k.slice(0, 8) + '…' + k.slice(-4)
}
function getProviderList() {
  return Object.entries(PROVIDERS).map(([id, p]) => ({
    id, name: p.name, keyHint: p.keyHint, steps: p.steps,
    defaultModel: p.model,
  }))
}
function getCurrentProvider() {
  const cfg = getConfig()
  return {
    provider:     cfg.provider,
    model:        cfg.model,
    masked:       getKeyMasked(),
    hasKey:       !!getKey(),
    providerName: PROVIDERS[cfg.provider]?.name || cfg.provider,
  }
}

// ── HTTP call ─────────────────────────────────────────────────────────────
function doRequest(hostname, reqPath, headers, body) {
  return new Promise((resolve, reject) => {
    const req = https.request(
      { hostname, path: reqPath, method:'POST', headers },
      (res) => {
        let data = ''
        res.on('data', c => data += c)
        res.on('end', () => {
          try { resolve(JSON.parse(data)) }
          catch { reject(new Error('Could not parse API response')) }
        })
      }
    )
    req.on('error', reject)
    req.write(body)
    req.end()
  })
}

function callProvider(system, userMsg) {
  const cfg = getConfig()
  const key = getKey()
  if (!key) throw new Error('No API key set. Open AI panel → Connect a provider.')

  const p       = PROVIDERS[cfg.provider] || PROVIDERS.anthropic
  const body    = p.buildBody(system, userMsg, cfg.model)
  const headers = p.buildHeaders(key, body)
  const reqPath = p.buildPath ? p.buildPath(p.path, cfg.model, key) : p.path

  return doRequest(p.hostname, reqPath, headers, body).then(parsed => {
    const err  = p.extractError(parsed)
    if (err) throw new Error(err)
    const text = p.extractText(parsed)
    if (!text) throw new Error('Empty response from AI provider')
    return text
  })
}

// ── Test key ──────────────────────────────────────────────────────────────
async function testKey(provider, key, model) {
  try {
    const p       = PROVIDERS[provider] || PROVIDERS.anthropic
    const m       = model || p.model
    const k       = (key || '').replace(/\s/g, '')
    const body    = p.testBody(m)
    const headers = p.buildHeaders(k, body)
    const reqPath = p.buildPath ? p.buildPath(p.path, m, k) : p.path

    const parsed  = await doRequest(p.hostname, reqPath, headers, body)
    const err     = p.extractError(parsed)
    if (err) return { ok: false, msg: err }
    return { ok: true }
  } catch (e) {
    return { ok: false, msg: e.message }
  }
}

// ── AI functions ──────────────────────────────────────────────────────────
function safeParseJSON(text, type) {
  const cleaned = (text || '').replace(/```json|```/g, '').trim()
  const opener  = type === 'array' ? '[' : '{'
  const closer  = type === 'array' ? ']' : '}'
  const start   = cleaned.indexOf(opener)
  const end     = cleaned.lastIndexOf(closer)
  if (start === -1 || end === -1 || end <= start)
    throw new Error(`AI returned invalid ${type}: ` + cleaned.slice(0, 120))
  return JSON.parse(cleaned.slice(start, end + 1))
}

function lightTask(t) {
  return {
    title:     t.title,
    time:      t.time,
    completed: t.completed === true || t.completed === 1,
    priority:  t.priority,
    duration:  t.duration  || 30,
    timeSpent: t.timeSpent || 0,
  }
}

async function autoSchedule(text) {
  const now     = new Date()
  const today   = now.toISOString().split('T')[0]
  const weekday = now.toLocaleDateString('en-US', { weekday:'long' })

  const sys = `You are a task scheduling assistant. Your job is to extract EVERY task mentioned by the user and return them all as a JSON array.

RULES:
- Extract ALL tasks mentioned, even if there are 5 or 10 tasks
- Each task MUST be a separate object in the array
- If a comma or "and" separates activities, those are separate tasks
- "gym, meeting, study" = 3 tasks
- Return ONLY the JSON array, no explanation, no markdown fences

Each task object:
{
  "title": "short task name",
  "time": "YYYY-MM-DDTHH:MM:00",
  "priority": "low" | "medium" | "high" | "critical",
  "duration": <minutes as integer, default 30>
}

Time rules:
- Today is ${today} (${weekday})
- "tomorrow" = ${new Date(now.getTime()+86400000).toISOString().split('T')[0]}
- "morning" = 09:00, "afternoon" = 14:00, "evening" = 18:00, "night" = 21:00
- If no time given, space tasks 1 hour apart starting from next hour
- Always use 24-hour format in the ISO string`

  const userMsg = `Current time: ${now.toISOString()}

User input: ${text}

Remember: extract EVERY task as a separate array element.`

  const raw = await callProvider(sys, userMsg)
  const arr = safeParseJSON(raw, 'array')
  if (!Array.isArray(arr)) throw new Error('Expected JSON array from AI')
  if (arr.length === 0) throw new Error('AI found no tasks in your text. Try being more specific, e.g. "meeting tomorrow at 2pm, gym at 6pm"')
  return arr.map(t => ({
    title:    String(t.title    || 'Task').trim(),
    time:     t.time || now.toISOString(),
    priority: ['low','medium','high','critical'].includes(t.priority) ? t.priority : 'medium',
    duration: parseInt(t.duration) || 30,
  }))
}

async function analyzeDay(tasks, analytics) {
  const sys = `You are a productivity coach.
Analyze the user's task data and return ONLY a valid JSON object with EXACTLY these keys:
{
  "score": <integer 0-100>,
  "insights": [<3-4 short strings>],
  "improvements": [<3-4 short strings>],
  "focusHours": [<2-3 short strings about best focus times>]
}
Return ONLY the JSON object, nothing else.`

  const payload = {
    tasks:     (tasks || []).map(lightTask),
    analytics: (analytics || []).slice(0, 7),
    now:       new Date().toISOString(),
  }

  const raw    = await callProvider(sys, JSON.stringify(payload))
  const parsed = safeParseJSON(raw, 'object')
  return {
    score:        typeof parsed.score === 'number' ? Math.round(parsed.score) : parseInt(parsed.score) || 50,
    insights:     Array.isArray(parsed.insights)     ? parsed.insights     : [],
    improvements: Array.isArray(parsed.improvements) ? parsed.improvements : [],
    focusHours:   Array.isArray(parsed.focusHours)   ? parsed.focusHours   :
                  Array.isArray(parsed.focus_hours)  ? parsed.focus_hours  : [],
  }
}

async function rescheduleTask(task) {
  const sys = `You are a smart scheduler.
Given a missed task, suggest a new time.
Return ONLY a valid JSON object: { "newTime": "<ISO8601>", "reasoning": "<one sentence>" }
Nothing else.`

  const raw    = await callProvider(sys, `Now: ${new Date().toISOString()}\nTask: ${JSON.stringify(lightTask(task))}`)
  const parsed = safeParseJSON(raw, 'object')
  if (!parsed.newTime) throw new Error('AI did not return a newTime')
  return { newTime: parsed.newTime, reasoning: parsed.reasoning || '' }
}

module.exports = {
  autoSchedule, analyzeDay, rescheduleTask,
  getKey, getKeyMasked, saveProvider, deleteProvider,
  testKey, getProviderList, getCurrentProvider, getConfig,
}
