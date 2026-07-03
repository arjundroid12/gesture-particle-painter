# ✋ Gesture Particle Painter

> Control glowing particles with your hand (camera) or mouse. Draw particle art in real-time using Google MediaPipe hand tracking.

![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)
![Next.js](https://img.shields.io/badge/Next.js-16-black)

## ✨ Features

- **Camera Mode** — Real-time hand tracking via MediaPipe Hands (21 landmarks)
- **Mouse Mode** — Fallback when camera unavailable (works everywhere)
- **5 Particle Palettes** — White, Gold, Platinum, Slate, Snow
- **Physics** — Gravity, air resistance, life decay on every particle
- **Glow Effects** — Shadow blur on particles + radial gradient on fingertip/cursor
- **Premium Serif UI** — Playfair Display font, dark warm background, gold accents

## 🎮 Controls

### Camera Mode (Hand Tracking)
| Gesture | Action |
|---------|--------|
| ☝️ Point | Draw particles from fingertip |
| 🤏 Pinch | Dense particle burst |
| ✊ Fist | Change color palette |
| 🖐️ Open palm | Clear all particles |

### Mouse Mode (No Camera)
| Action | Effect |
|--------|--------|
| 🖱️ Move | Draw particles from cursor |
| 👆 Left click | Dense particle burst |
| Space / Right-click | Change color |
| C key | Clear all |

## 🚀 Run Locally

```bash
git clone https://github.com/arjundroid12/gesture-particle-painter.git
cd gesture-particle-painter
npm install
npm run dev
# Visit http://localhost:3000
```

## 🛠️ Tech Stack

- Next.js 16 + TypeScript
- MediaPipe Hands (Google ML hand tracking)
- Canvas 2D API for particle rendering
- Framer Motion for UI animations
- Tailwind CSS + shadcn/ui
- Playfair Display (premium serif font)

## 🔒 Privacy

Camera feed stays **100% in your browser** — nothing is uploaded.

## 📄 License

MIT © Arjun Vashishtha
