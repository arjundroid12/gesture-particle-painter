'use client'

import { useRef, useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Button } from '@/components/ui/button'
import { Camera, MousePointer, X, RefreshCw, AlertCircle } from 'lucide-react'

// Helper
function hexToRgb(hex: string): string {
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  return `${r}, ${g}, ${b}`
}

const COLORS = [
  ['#ffffff', '#f8fafc', '#e2e8f0'], // White
  ['#facc15', '#eab308', '#fde047'], // Gold
  ['#e2e8f0', '#cbd5e1', '#f8fafc'], // Platinum
  ['#94a3b8', '#64748b', '#cbd5e1'], // Slate
  ['#f1f5f9', '#e2e8f0', '#ffffff'], // Snow
]
const colorNames = ['White', 'Gold', 'Platinum', 'Slate', 'Snow']

export default function Home() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [mode, setMode] = useState<'landing' | 'camera' | 'mouse' | 'error'>('landing')
  const [handDetected, setHandDetected] = useState(false)
  const [currentGesture, setCurrentGesture] = useState('none')
  const [colorIndex, setColorIndex] = useState(0)
  const [particleCount, setParticleCount] = useState(0)
  const [errorMsg, setErrorMsg] = useState('')
  const handRef = useRef<any>(null)
  const particlesRef = useRef<any[]>([])
  const animFrameRef = useRef<number>(0)
  const landmarksRef = useRef<any[]>([])
  const mousePosRef = useRef({ x: 0, y: 0, active: false, isPinching: false })
  const fistTriggeredRef = useRef(false)
  const currentGestureRef = useRef('none')

  useEffect(() => {
    currentGestureRef.current = currentGesture
  }, [currentGesture])

  // Try to start camera mode
  const startCameraMode = async () => {
    setMode('camera')
    setErrorMsg('')

    try {
      // Load MediaPipe scripts
      const loadScript = (src: string) => new Promise<void>((resolve, reject) => {
        if (document.querySelector(`script[src="${src}"]`)) { resolve(); return }
        const script = document.createElement('script')
        script.src = src
        script.crossOrigin = 'anonymous'
        script.onload = () => resolve()
        script.onerror = () => reject(new Error(`Failed to load ${src}`))
        document.head.appendChild(script)
      })

      await loadScript('https://cdn.jsdelivr.net/npm/@mediapipe/camera_utils/camera_utils.js')
      await loadScript('https://cdn.jsdelivr.net/npm/@mediapipe/hands/hands.js')

      const Hands = (window as any).Hands
      const Camera = (window as any).Camera

      const hands = new Hands({
        locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
      })

      hands.setOptions({
        maxNumHands: 1,
        modelComplexity: 1,
        minDetectionConfidence: 0.7,
        minTrackingConfidence: 0.5,
      })

      hands.onResults((results: any) => {
        if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
          const lms = results.multiHandLandmarks[0]
          landmarksRef.current = lms
          setHandDetected(true)

          // Inline gesture detection
          const thumbTip = lms[4], indexTip = lms[8], middleTip = lms[12], ringTip = lms[16], pinkyTip = lms[20]
          const indexMcp = lms[5], middleMcp = lms[9], ringMcp = lms[13], pinkyMcp = lms[17]
          const d = (a: any, b: any) => Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2)
          const iE = indexTip.y < indexMcp.y - 0.02, mE = middleTip.y < middleMcp.y - 0.02
          const rE = ringTip.y < ringMcp.y - 0.02, pE = pinkyTip.y < pinkyMcp.y - 0.02
          const pinch = d(thumbTip, indexTip) < 0.05
          const ext = [iE, mE, rE, pE].filter(Boolean).length

          if (pinch) setCurrentGesture('pinch')
          else if (ext >= 4) { setCurrentGesture('open'); particlesRef.current = []; setParticleCount(0) }
          else if (ext === 0) { setCurrentGesture('fist'); if (!fistTriggeredRef.current) { fistTriggeredRef.current = true; setColorIndex((p) => (p + 1) % 5) } }
          else if (iE && !mE && !rE && !pE) setCurrentGesture('point')
          else setCurrentGesture('idle')
          if (ext > 0) fistTriggeredRef.current = false
        } else {
          landmarksRef.current = []
          setHandDetected(false)
          setCurrentGesture('none')
        }
      })

      handRef.current = hands

      // Try to start camera — this may fail in sandboxed environments
      if (videoRef.current) {
        const camera = new Camera(videoRef.current, {
          onFrame: async () => {
            if (handRef.current) {
              await handRef.current.send({ image: videoRef.current })
            }
          },
          width: 640,
          height: 480,
        })
        await camera.start()
      }

      startAnimation(true) // true = camera mode
    } catch (err: any) {
      console.error('Camera init error:', err)
      setErrorMsg(err.message || 'Could not access camera. Try Mouse Mode instead.')
      setMode('error')
    }
  }

  // Mouse mode (fallback when camera unavailable)
  const startMouseMode = () => {
    setMode('mouse')
    setErrorMsg('')
    startAnimation(false) // false = mouse mode
  }

  // Animation loop (works for both camera and mouse mode)
  // eslint-disable-next-line react-hooks/preserve-manual-memoization
  const startAnimation = useCallback((isCameraMode: boolean) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')!

    const animate = () => {
      const { width, height } = canvas
      const colors = COLORS[colorIndex]

      // Fade trail
      ctx.fillStyle = 'rgba(26, 22, 18, 0.06)'
      ctx.fillRect(0, 0, width, height)

      // Draw webcam feed (faint) in camera mode
      if (isCameraMode && videoRef.current && videoRef.current.readyState >= 2) {
        ctx.save()
        ctx.globalAlpha = 0.15
        ctx.translate(width, 0)
        ctx.scale(-1, 1)
        ctx.drawImage(videoRef.current, 0, 0, width, height)
        ctx.restore()
      }

      let drawX = -1, drawY = -1, spawnCount = 0

      if (isCameraMode) {
        // Camera mode — use hand landmarks
        const landmarks = landmarksRef.current
        if (landmarks.length >= 21) {
          const indexTip = landmarks[8]
          drawX = (1 - indexTip.x) * width
          drawY = indexTip.y * height

          // Draw hand skeleton
          const rgb = hexToRgb(colors[0])
          ctx.strokeStyle = `rgba(${rgb}, 0.3)`
          ctx.lineWidth = 2
          const connections = [
            [0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],
            [5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],
            [13,17],[17,18],[18,19],[19,20],[0,17],
          ]
          for (const [a, b] of connections) {
            ctx.beginPath()
            ctx.moveTo((1 - landmarks[a].x) * width, landmarks[a].y * height)
            ctx.lineTo((1 - landmarks[b].x) * width, landmarks[b].y * height)
            ctx.stroke()
          }

          // Draw landmarks
          for (const lm of landmarks) {
            ctx.fillStyle = `rgba(${hexToRgb(colors[1])}, 0.6)`
            ctx.beginPath()
            ctx.arc((1 - lm.x) * width, lm.y * height, 3, 0, Math.PI * 2)
            ctx.fill()
          }

          const gesture = currentGestureRef.current
          if (gesture === 'pinch') spawnCount = 8
          else if (gesture === 'point') spawnCount = 4
          else if (gesture === 'idle') spawnCount = 2
        }
      } else {
        // Mouse mode — use mouse position
        const mouse = mousePosRef.current
        if (mouse.active) {
          drawX = mouse.x * width
          drawY = mouse.y * height

          // Draw cursor glow
          const gradient = ctx.createRadialGradient(drawX, drawY, 0, drawX, drawY, 50)
          gradient.addColorStop(0, `rgba(${hexToRgb(colors[0])}, 0.6)`)
          gradient.addColorStop(1, `rgba(${hexToRgb(colors[0])}, 0)`)
          ctx.fillStyle = gradient
          ctx.beginPath()
          ctx.arc(drawX, drawY, 50, 0, Math.PI * 2)
          ctx.fill()

          // Draw cursor ring
          ctx.strokeStyle = colors[0]
          ctx.lineWidth = 2
          ctx.beginPath()
          ctx.arc(drawX, drawY, mouse.isPinching ? 15 : 25, 0, Math.PI * 2)
          ctx.stroke()

          spawnCount = mouse.isPinching ? 8 : 3
        }
      }

      // Index finger / cursor glow
      if (drawX >= 0 && isCameraMode) {
        const gradient = ctx.createRadialGradient(drawX, drawY, 0, drawX, drawY, 40)
        gradient.addColorStop(0, `rgba(${hexToRgb(colors[0])}, 0.8)`)
        gradient.addColorStop(1, `rgba(${hexToRgb(colors[0])}, 0)`)
        ctx.fillStyle = gradient
        ctx.beginPath()
        ctx.arc(drawX, drawY, 40, 0, Math.PI * 2)
        ctx.fill()
      }

      // Spawn particles
      if (drawX >= 0 && spawnCount > 0) {
        for (let i = 0; i < spawnCount; i++) {
          const angle = Math.random() * Math.PI * 2
          const speed = 0.5 + Math.random() * 2
          particlesRef.current.push({
            x: drawX + (Math.random() - 0.5) * 10,
            y: drawY + (Math.random() - 0.5) * 10,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 0.5,
            life: 1,
            size: 2 + Math.random() * 4,
            color: colors[Math.floor(Math.random() * colors.length)],
          })
        }
        if (particlesRef.current.length > 800) {
          particlesRef.current = particlesRef.current.slice(-800)
        }
      }

      // Update and draw particles
      const alive: any[] = []
      for (const p of particlesRef.current) {
        p.x += p.vx
        p.y += p.vy
        p.vy += 0.02
        p.vx *= 0.99
        p.life -= 0.008

        if (p.life > 0) {
          ctx.globalAlpha = p.life
          ctx.fillStyle = p.color
          ctx.shadowBlur = 10
          ctx.shadowColor = p.color
          ctx.beginPath()
          ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2)
          ctx.fill()
          alive.push(p)
        }
      }
      particlesRef.current = alive
      ctx.globalAlpha = 1
      ctx.shadowBlur = 0
      setParticleCount(alive.length)
      animFrameRef.current = requestAnimationFrame(animate)
    }

    animate()
  }, [colorIndex])

  // Mouse handlers for mouse mode
  useEffect(() => {
    if (mode !== 'mouse') return

    const handleMouseMove = (e: MouseEvent) => {
      const rect = canvasRef.current?.getBoundingClientRect()
      if (!rect) return
      mousePosRef.current = {
        x: (e.clientX - rect.left) / rect.width,
        y: (e.clientY - rect.top) / rect.height,
        active: true,
        isPinching: mousePosRef.current.isPinching,
      }
      setCurrentGesture(mousePosRef.current.isPinching ? 'pinch (click)' : 'move')
    }

    const handleMouseDown = (e: MouseEvent) => {
      if (e.button === 0) {
        mousePosRef.current.isPinching = true
        setCurrentGesture('pinch (click)')
      } else if (e.button === 2) {
        // Right click = change color
        e.preventDefault()
        setColorIndex((p) => (p + 1) % 5)
      }
    }

    const handleMouseUp = () => {
      mousePosRef.current.isPinching = false
      setCurrentGesture('move')
    }

    const handleMouseLeave = () => {
      mousePosRef.current.active = false
      setCurrentGesture('none')
    }

    const handleContextMenu = (e: Event) => e.preventDefault()

    const canvas = canvasRef.current
    if (canvas) {
      canvas.addEventListener('mousemove', handleMouseMove)
      canvas.addEventListener('mousedown', handleMouseDown)
      canvas.addEventListener('mouseup', handleMouseUp)
      canvas.addEventListener('mouseleave', handleMouseLeave)
      canvas.addEventListener('contextmenu', handleContextMenu)
    }

    // Keyboard shortcuts for mouse mode
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'c' || e.key === 'C') {
        particlesRef.current = []
        setParticleCount(0)
      } else if (e.key === ' ') {
        e.preventDefault()
        setColorIndex((p) => (p + 1) % 5)
      }
    }
    window.addEventListener('keydown', handleKey)

    return () => {
      if (canvas) {
        canvas.removeEventListener('mousemove', handleMouseMove)
        canvas.removeEventListener('mousedown', handleMouseDown)
        canvas.removeEventListener('mouseup', handleMouseUp)
        canvas.removeEventListener('mouseleave', handleMouseLeave)
        canvas.removeEventListener('contextmenu', handleContextMenu)
      }
      window.removeEventListener('keydown', handleKey)
      cancelAnimationFrame(animFrameRef.current)
    }
  }, [mode])

  // Cleanup camera mode
  useEffect(() => {
    if (mode !== 'camera') return
    return () => {
      cancelAnimationFrame(animFrameRef.current)
      if (handRef.current) {
        try { handRef.current.close() } catch {}
      }
    }
  }, [mode])

  const handleClear = () => {
    particlesRef.current = []
    setParticleCount(0)
  }

  // ============ LANDING SCREEN ============
  if (mode === 'landing') {
    return (
      <div className="fixed inset-0 bg-[#1a1612] text-white flex items-center justify-center p-6">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center max-w-md"
        >
          <motion.div
            animate={{ rotate: [0, 10, -10, 0], scale: [1, 1.1, 1] }}
            transition={{ duration: 3, repeat: Infinity }}
            className="text-6xl mb-6"
          >
            ✋
          </motion.div>
          <h1 className="text-3xl md:text-4xl font-bold mb-4">
            <span style={{ background: 'linear-gradient(90deg, #ffffff, #facc15)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
              Gesture Particle Painter
            </span>
          </h1>
          <p className="text-gray-400 mb-8 leading-relaxed">
            Control particles with your hand (camera) or mouse. Draw glowing particle art in real-time.
          </p>

          {/* Mode selection */}
          <div className="space-y-3 mb-6">
            <Button
              size="lg"
              className="w-full bg-gradient-to-r from-yellow-400 to-yellow-500 hover:from-yellow-500 hover:to-yellow-600 border-0 text-white"
              onClick={startCameraMode}
            >
              <Camera className="w-5 h-5 mr-2" /> Camera Mode (Hand Tracking)
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="w-full border-white/20 bg-white/5 text-white hover:bg-white/10"
              onClick={startMouseMode}
            >
              <MousePointer className="w-5 h-5 mr-2" /> Mouse Mode (No Camera)
            </Button>
          </div>

          {/* Gesture/mouse guide */}
          <div className="grid grid-cols-2 gap-3 text-left mb-4">
            <div className="p-3 rounded-xl bg-white/5 border border-white/10">
              <div className="text-lg mb-1">🖱️ Move</div>
              <p className="text-xs text-gray-400">Draw particles</p>
            </div>
            <div className="p-3 rounded-xl bg-white/5 border border-white/10">
              <div className="text-lg mb-1">👆 Click</div>
              <p className="text-xs text-gray-400">Dense burst</p>
            </div>
            <div className="p-3 rounded-xl bg-white/5 border border-white/10">
              <div className="text-lg mb-1">Space / Right-click</div>
              <p className="text-xs text-gray-400">Change color</p>
            </div>
            <div className="p-3 rounded-xl bg-white/5 border border-white/10">
              <div className="text-lg mb-1">C key</div>
              <p className="text-xs text-gray-400">Clear all</p>
            </div>
          </div>

          <p className="text-gray-600 text-xs">Camera mode requires webcam access. Mouse mode works everywhere.</p>
        </motion.div>
      </div>
    )
  }

  // ============ ERROR SCREEN ============
  if (mode === 'error') {
    return (
      <div className="fixed inset-0 bg-[#1a1612] text-white flex items-center justify-center p-6">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center max-w-md"
        >
          <AlertCircle className="w-12 h-12 text-slate-400 mx-auto mb-4" />
          <h2 className="text-xl font-bold mb-2">Camera Not Available</h2>
          <p className="text-gray-400 mb-6 text-sm">{errorMsg || 'Could not access your camera. This is common in preview/sandbox environments.'}</p>
          <div className="space-y-3">
            <Button
              size="lg"
              className="w-full bg-gradient-to-r from-yellow-400 to-yellow-500 border-0 text-white"
              onClick={startMouseMode}
            >
              <MousePointer className="w-5 h-5 mr-2" /> Use Mouse Mode Instead
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="w-full border-white/20 bg-white/5 text-white hover:bg-white/10"
              onClick={() => setMode('landing')}
            >
              Back to Menu
            </Button>
          </div>
        </motion.div>
      </div>
    )
  }

  // ============ MAIN APP (camera or mouse mode) ============
  const isCamera = mode === 'camera'

  return (
    <div className="fixed inset-0 bg-[#1a1612] text-white overflow-hidden">
      {/* Hidden video for camera mode */}
      {isCamera && <video ref={videoRef} className="hidden" autoPlay playsInline muted />}

      {/* Canvas */}
      <canvas
        ref={canvasRef}
        width={1280}
        height={720}
        className="absolute inset-0 w-full h-full object-cover"
        style={{ cursor: isCamera ? 'default' : 'crosshair' }}
      />

      {/* UI Overlay */}
      <div className="absolute top-0 left-0 right-0 z-20 pointer-events-none p-6">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-xl font-bold">
              <span style={{ background: 'linear-gradient(90deg, #ffffff, #facc15)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                Particle Painter
              </span>
              <span className="text-xs text-gray-500 ml-2 font-normal">{isCamera ? '📷 Camera' : '🖱️ Mouse'}</span>
            </h1>
            <div className="flex items-center gap-3 mt-2">
              {isCamera && (
                <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-mono ${handDetected ? 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/20' : 'bg-red-500/20 text-red-400 border border-red-500/30'}`}>
                  <span className={`w-2 h-2 rounded-full ${handDetected ? 'bg-yellow-400 animate-pulse' : 'bg-red-400'}`} />
                  {handDetected ? 'Hand detected' : 'Show your hand'}
                </div>
              )}
              <div className="px-3 py-1.5 rounded-full text-xs font-mono bg-white/5 border border-white/10 text-gray-400">
                {isCamera ? 'Gesture' : 'Mode'}: <span className="text-white capitalize">{currentGesture}</span>
              </div>
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-mono bg-white/5 border border-white/10">
                <div className="w-3 h-3 rounded-full" style={{ background: COLORS[colorIndex][0] }} />
                <span className="text-gray-400">{colorNames[colorIndex]}</span>
              </div>
              <div className="px-3 py-1.5 rounded-full text-xs font-mono bg-white/5 border border-white/10 text-gray-400">
                {particleCount} particles
              </div>
            </div>
          </div>

          <div className="flex gap-2 pointer-events-auto">
            <Button size="sm" variant="outline" className="border-white/20 bg-white/5 text-white hover:bg-white/10" onClick={handleClear}>
              <RefreshCw className="w-4 h-4 mr-1" /> Clear
            </Button>
            <Button size="sm" variant="outline" className="border-white/20 bg-white/5 text-white hover:bg-white/10" onClick={() => { cancelAnimationFrame(animFrameRef.current); setMode('landing') }}>
              <X className="w-4 h-4 mr-1" /> Exit
            </Button>
          </div>
        </div>
      </div>

      {/* Bottom guide */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
        <div className="flex gap-4 px-6 py-3 rounded-2xl bg-black/40 backdrop-blur-xl border border-white/10">
          {isCamera ? (
            [
              { icon: '☝️', label: 'Point', desc: 'Draw' },
              { icon: '🤏', label: 'Pinch', desc: 'Burst' },
              { icon: '✊', label: 'Fist', desc: 'Color' },
              { icon: '🖐️', label: 'Open', desc: 'Clear' },
            ].map((g) => (
              <div key={g.label} className="flex flex-col items-center opacity-60">
                <span className="text-2xl">{g.icon}</span>
                <span className="text-[10px] text-gray-400 mt-1">{g.label}</span>
                <span className="text-[9px] text-gray-600">{g.desc}</span>
              </div>
            ))
          ) : (
            [
              { icon: '🖱️', label: 'Move', desc: 'Draw' },
              { icon: '👆', label: 'Click', desc: 'Burst' },
              { icon: '⌨️', label: 'Space', desc: 'Color' },
              { icon: '⌨️', label: 'C', desc: 'Clear' },
            ].map((g) => (
              <div key={g.label} className="flex flex-col items-center opacity-60">
                <span className="text-2xl">{g.icon}</span>
                <span className="text-[10px] text-gray-400 mt-1">{g.label}</span>
                <span className="text-[9px] text-gray-600">{g.desc}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
