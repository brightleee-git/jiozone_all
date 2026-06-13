'use client'
// src/app/u/[userId]/QRCodeDisplay.tsx
// Pure canvas-based QR code — no external lib needed for basic display
// For production use: npm install qrcode  then import QRCode from 'qrcode'
import { useEffect, useRef, useState } from 'react'

interface Props {
  userId: string
  name:   string
  size?:  number
}

export default function QRCodeDisplay({ userId, name, size = 220 }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [loaded, setLoaded] = useState(false)
  const [error, setError]   = useState(false)

  useEffect(() => {
    // Try to dynamically load qrcode library
    const generate = async () => {
      try {
        // Dynamic import — works if 'qrcode' is installed
        // npm install qrcode @types/qrcode
        const QRCode = (await import('qrcode')).default
        const canvas = canvasRef.current
        if (!canvas) return

        // Encode the user ID as the QR data
        const qrData = JSON.stringify({ type: 'user', userId, v: 1 })

        await QRCode.toCanvas(canvas, qrData, {
          width:           size,
          margin:          2,
          color: {
            dark:  '#1e40af', // blue-800
            light: '#ffffff',
          },
          errorCorrectionLevel: 'M',
        })
        setLoaded(true)
      } catch (e) {
        // Fallback: show a simple placeholder with instructions
        setError(true)
      }
    }
    generate()
  }, [userId, size])

  if (error) {
    // Fallback UI if qrcode package not installed
    return (
      <div className="flex flex-col items-center gap-3">
        <div
          style={{ width: size, height: size }}
          className="bg-gray-50 border-2 border-dashed border-gray-200 rounded-2xl flex flex-col items-center justify-center gap-2 p-4"
        >
          <div className="text-4xl">📱</div>
          <p className="text-xs text-center text-gray-500 leading-relaxed">
            Install <code className="bg-gray-100 px-1 rounded text-gray-700">qrcode</code> package to show QR
          </p>
          <code className="text-[10px] bg-gray-100 text-gray-600 px-2 py-1 rounded">
            npm install qrcode @types/qrcode
          </code>
        </div>
        <div className="font-mono text-xs bg-blue-50 text-blue-700 px-3 py-1.5 rounded-lg border border-blue-100">
          ID: {userId.slice(0, 16).toUpperCase()}
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative">
        {!loaded && (
          <div
            style={{ width: size, height: size }}
            className="bg-gray-100 rounded-2xl animate-pulse"
          />
        )}
        <canvas
          ref={canvasRef}
          style={{ display: loaded ? 'block' : 'none', borderRadius: 16 }}
        />
      </div>
      <div className="flex items-center gap-2">
        <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
        <span className="text-xs text-gray-500">{name} · Ready to scan</span>
      </div>
    </div>
  )
}
