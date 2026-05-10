<div align="center">
  <img src="public/icon.png" width="100" height="100" alt="TaskMaster Logo"/>
  <h1>TaskMaster</h1>
  <p><strong>AI-powered 3D Task Manager built with Electron + React</strong></p>

  ![Electron](https://img.shields.io/badge/Electron-31-47848F?logo=electron&logoColor=white)
  ![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
  ![Three.js](https://img.shields.io/badge/Three.js-0.165-black?logo=three.js)
  ![License](https://img.shields.io/badge/License-MIT-green)
</div>

---

## ✨ Features

| Feature | Description |
|---|---|
| 🎮 **3D Task Board** | Floating task cards in an interactive 3D scene |
| 🤖 **Multi-provider AI** | Schedule tasks via Anthropic, OpenAI, Gemini or Groq |
| 📅 **Calendar View** | Full month calendar with inline task titles & day notes |
| 🔁 **Recurring Tasks** | Daily/weekly repeat with auto-spawn |
| 🔗 **Dependencies** | Block tasks until prerequisites are done |
| 🔔 **Reminders** | Custom pre-task notifications (5m, 15m, 30m…) |
| ⏱ **Time Tracking** | Auto-log actual focus time vs planned duration |
| 🎯 **Focus Mode** | Distraction-free timer with progress ring |
| 🚫 **Site Blocker** | Block distracting sites during focus sessions |
| ⌨️ **Command Palette** | Ctrl+K to search and do anything |
| 🌙 **Dark / Light** | Theme toggle |
| 🖼 **Task Images** | Add cover images to tasks |

---

## 🚀 Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) v18 or higher
- npm v9 or higher

### Run in Development

```bash
git clone https://github.com/YOUR_USERNAME/taskmaster.git
cd taskmaster
npm install
npm start
```

### Build Windows Installer

```bash
npm run build
```

The `.exe` installer will be in the `release/` folder.

### Build for macOS

```bash
npm run build:mac
```

---

## 🤖 AI Setup (Optional)

The app works fully offline without any AI key. AI features are opt-in.

Open the app → click **🤖 AI** in the nav → select your provider → paste your API key → click **Connect**.

| Provider | Key format | Get it at |
|---|---|---|
| Anthropic | `sk-ant-…` | [console.anthropic.com](https://console.anthropic.com) |
| OpenAI | `sk-…` | [platform.openai.com](https://platform.openai.com) |
| Google Gemini | `AIza…` | [aistudio.google.com](https://aistudio.google.com) |
| Groq (free) | `gsk_…` | [console.groq.com](https://console.groq.com) |

> Keys are stored **locally on your machine** and never sent anywhere except the chosen AI provider's API.

---

## ⌨️ Keyboard Shortcuts

| Key | Action |
|---|---|
| `Ctrl+K` | Command palette |
| `Ctrl+N` | New task |
| `Ctrl+A` | AI panel |
| `Ctrl+B` | Block sites |
| `Ctrl+L` | Analytics |
| `Ctrl+Shift+Space` | Quick capture (global hotkey) |
| `E` | Edit selected task |
| `Space` | Complete selected task |
| `Del` | Delete selected task |
| `F` | Focus mode |
| `1` / `2` / `3` / `4` | Switch tabs (Today / Active / All / Done) |
| `Esc` | Close panel |

---

## 🏗 Tech Stack

- **Electron** 31 — desktop shell
- **React** 18 + **Redux Toolkit** — UI & state
- **Three.js** + **@react-three/fiber** — 3D scene
- **Framer Motion** — animations
- **sql.js** — local SQLite database (no server needed)
- **Vite** — bundler

---

## 📁 Project Structure

```
taskmaster/
├── src/
│   ├── main/               # Electron main process
│   │   ├── main.js         # App entry, window management
│   │   ├── db.js           # SQLite database
│   │   ├── scheduler.js    # Notifications, reminders, recurring
│   │   ├── ai.js           # Multi-provider AI integration
│   │   └── preload.js      # IPC bridge
│   └── renderer/           # React frontend
│       ├── components/     # UI components
│       │   ├── 3d/         # Three.js scene & task cards
│       │   ├── App.jsx     # Root component
│       │   ├── Calendar.jsx
│       │   ├── TaskModal.jsx
│       │   ├── AIPanel.jsx
│       │   └── ...
│       ├── store/          # Redux slices
│       └── styles/         # CSS files
├── public/                 # Icons & static assets
├── package.json
└── vite.config.js
```

---

## 🛠 Development Notes

- All user data (tasks, notes, analytics) stored in SQLite via `sql.js`
  - Windows: `%APPDATA%/taskmaster/`
  - macOS: `~/Library/Application Support/taskmaster/`
- AI config (provider + key) stored in the same folder as `ai_config.json`
- No account or internet required — AI features are entirely optional

---

## 📄 License

MIT © Aryan Kanade
