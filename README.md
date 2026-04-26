# AdaptiStudy

> "Precision in every session"

AdaptiStudy is a full-stack mobile application built with React Native and TypeScript,
backed by Firebase, designed to replace static study planners with an intelligent,
performance-driven system that learns from the user over time.

Traditional study planners rely on static calendars and rigid task lists that ignore
cognitive fatigue, personal learning pace, and memory retention science. AdaptiStudy
bridges this gap by using a weighted average AI engine that actively learns your study
speed and optimizes your sessions in real time.

---

## Features

### AI Engine
A weighted average algorithm (70% historical data, 30% new session data) predicts
optimal study duration per topic based on personal performance history. The engine
updates after every session, becoming more accurate over time.

### Smart Timer
Bio-Sync breathing gateway before each session to lower cortisol, Zen Mode with
full UI fade-out for distraction-free focus, acoustic isolation engine with looping
background soundtracks (Rain, Brown Noise, Deep Space), and intelligent crash
recovery that restores sessions after unexpected app closures.

### Mission Control
Dynamic study missions with real-time topic manifest management. Topics can be
added, edited, or removed even after a mission has been launched, with full Firebase
cloud sync. The AI Syllabus Architect generates complete multi-day study plans via
the Anthropic Claude API.

### Knowledge Vault
Upload PDF lecture notes and receive AI-generated quizzes including Multiple Choice,
True/False, and Written or Coding challenges. Wrong answers are silently captured in
the Redemption Vault where users can review mistakes and request AI Tutor
explanations to understand why their answer was incorrect.

### Neural Calibration Hub
Four cognitive warm-up mini-games designed to prime the brain before study sessions:
Cognitive Override (Stroop color-word interference test), Radar Grid (peripheral
visual scanning with stopwatch), Data Triage (swipe-based true/false logic), and
Classic Sudoku with a dynamic backtracking board generator.

### Gamification Engine
XP-based ranking system with five tiers (Novice, Scholar, Commander, Master,
Grandmaster), daily study streaks, and an evolving AI companion orb called Adapti
that physically changes its visual appearance as the user levels up.

### Command Center
Neural Pathways constellation visualization mapping each studied subject as a glowing
node, 7-day activity bar chart, AI peak performance time analyzer, and a Standard vs
Zen Mode data toggle to filter analytics by session type.

### Firebase Backend
Real-time Firestore synchronization, Firebase Authentication with a two-step security
question recovery flow, session state persistence via AsyncStorage, and an 8-second
rollback protocol on account creation to prevent ghost accounts.

---

## Tech Stack

| Layer             | Technology                           |
|-------------------|--------------------------------------|
| Framework         | React Native (TypeScript)            |
| Database and Auth | Firebase Firestore, Firebase Auth    |
| AI Engine         | Custom Weighted Average Algorithm    |
| Quiz Generation   | Anthropic Claude API (claude-sonnet) |
| Notifications     | Notifee                              |
| Local Storage     | AsyncStorage                         |
| Audio Engine      | react-native-sound                   |
| State Management  | React Hooks (useState, useEffect)    |

---

## Project Structure
src/
├── screens/
│   ├── Welcome.tsx
│   ├── Login.tsx
│   ├── Signup.tsx
│   ├── ResetPassword.tsx
│   ├── Dashboard.tsx
│   ├── AddMission.tsx
│   ├── Timer.tsx
│   ├── Stats.tsx
│   ├── History.tsx
│   ├── Profile.tsx
│   ├── KnowledgeVault.tsx
│   ├── Settings.tsx
│   └── Manual.tsx
├── services/
│   └── AIEngine.ts
├── database/
│   └── firebaseManager.ts
└── components/
└── games/
├── CognitiveOverride.tsx
├── RadarGrid.tsx
├── DataTriage.tsx
└── Sudoku.tsx
---

## Getting Started

### Prerequisites

- Node.js 18 or above
- Android Studio with Android SDK
- Java Development Kit (JDK) 17
- React Native CLI

Refer to the official [React Native Environment Setup](https://reactnative.dev/docs/set-up-your-environment)
guide before proceeding.

### Installation

```bash
# Clone the repository
git clone https://github.com/yourusername/AdaptiStudy.git
cd AdaptiStudy

# Install dependencies
npm install
```

### Running in Development

```bash
# Start Metro bundler
npm start

# Run on Android (in a separate terminal)
npm run android
```

### Building a Release APK

```bash
# Create assets directory if it does not exist
mkdir -p android/app/src/main/assets

# Bundle JavaScript
npx react-native bundle --platform android --dev false \
  --entry-file index.js \
  --bundle-output android/app/src/main/assets/index.android.bundle \
  --assets-dest android/app/src/main/res

# Build debug APK
cd android
./gradlew assembleDebug
```

APK output path:
android/app/build/outputs/apk/debug/app-debug.apk
---

## Application Screens

Welcome - Login - Signup - Reset Password - Dashboard - Add Mission -
Timer - Stats - History - Profile - Knowledge Vault - Settings - Manual

---

## Developer

Patel Prushti Hirenkumar
