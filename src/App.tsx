import { useEffect, useMemo, useRef, useState } from 'react'
import type {
  AcceptedMimeType,
  FrameDefinition,
  FrameId,
  FrameStyle,
  TransformState,
  UploadState,
} from './types'
import { ACCEPTED_TYPES } from './types'
import FrameOverlay, { drawFrameOverlay } from './components/FrameOverlay'

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024 // 5 MB

const FRAMES: FrameDefinition[] = [
  {
    id: 'open-to-work-in-ai',
    label: '#OPENTOWORKINAI',
    description: 'Actively seeking opportunities in AI/ML.',
    bandColor: '#22c55e',
    accentColor: '#16a34a',
    imageSrc: '/open-to-work-in-ai-frame.png',
  },
  {
    id: 'ai-explorer',
    label: '#AIEXPLORER',
    description: 'Exploring, learning, and building in AI.',
    bandColor: '#0ea5e9',
    accentColor: '#0369a1',
    imageSrc: '/ai-explorer-frame.png',
  },
]

const INITIAL_TRANSFORM: TransformState = {
  scale: .9,
  offsetX: 0,
  offsetY: 0,
}

function App() {
  const [upload, setUpload] = useState<UploadState>({
    file: null,
    objectUrl: null,
    mimeType: null,
    error: null,
  })
  const [frameId, setFrameId] = useState<FrameId>('open-to-work-in-ai')
  const [frameStyle, setFrameStyle] = useState<FrameStyle>('image')
  const [backgroundColor, setBackgroundColor] = useState<string>('#020617')
  const [transform, setTransform] = useState<TransformState>(INITIAL_TRANSFORM)
  const [isDragging, setIsDragging] = useState(false)
  const dragStartRef = useRef<{ x: number; y: number; originX: number; originY: number } | null>(
    null,
  )
  const imageRef = useRef<HTMLImageElement | null>(null)
  const previewRef = useRef<HTMLDivElement | null>(null)
  const [previewSize, setPreviewSize] = useState<number | null>(null)

  const currentFrame = useMemo(
    () => FRAMES.find((f) => f.id === frameId) ?? FRAMES[0],
    [frameId],
  )

  useEffect(() => {
    if (!previewRef.current) return

    const updateSize = () => {
      const rect = previewRef.current?.getBoundingClientRect()
      if (rect) {
        setPreviewSize(rect.width)
      }
    }

    updateSize()

    const observer = new ResizeObserver(updateSize)
    observer.observe(previewRef.current)

    return () => {
      observer.disconnect()
    }
  }, [])

  useEffect(() => {
    return () => {
      if (upload.objectUrl) {
        URL.revokeObjectURL(upload.objectUrl)
      }
    }
  }, [upload.objectUrl])

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]

    if (!file) {
      setUpload((prev) => ({ ...prev, file: null, objectUrl: null, mimeType: null, error: null }))
      return
    }

    if (!ACCEPTED_TYPES.includes(file.type as AcceptedMimeType)) {
      setUpload({
        file: null,
        objectUrl: null,
        mimeType: null,
        error: 'Only JPG and PNG images are allowed.',
      })
      return
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setUpload({
        file: null,
        objectUrl: null,
        mimeType: null,
        error: 'File is too large. Maximum size is 5 MB.',
      })
      return
    }

    const objectUrl = URL.createObjectURL(file)

    setUpload((prev) => {
      if (prev.objectUrl) {
        URL.revokeObjectURL(prev.objectUrl)
      }
      return {
        file,
        objectUrl,
        mimeType: file.type as AcceptedMimeType,
        error: null,
      }
    })

    setTransform(INITIAL_TRANSFORM)
  }

  const handleZoomChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const nextScale = Number(event.target.value)
    if (Number.isNaN(nextScale)) return
    setTransform((prev) => ({ ...prev, scale: nextScale }))
  }

  const handlePointerDown: React.PointerEventHandler<HTMLDivElement> = (event) => {
    if (!upload.objectUrl) return

    (event.target as HTMLElement).setPointerCapture(event.pointerId)
    setIsDragging(true)
    dragStartRef.current = {
      x: event.clientX,
      y: event.clientY,
      originX: transform.offsetX,
      originY: transform.offsetY,
    }
  }

  const handlePointerMove: React.PointerEventHandler<HTMLDivElement> = (event) => {
    if (!isDragging || !dragStartRef.current) return
    const { x, y, originX, originY } = dragStartRef.current
    const deltaX = event.clientX - x
    const deltaY = event.clientY - y
    setTransform((prev) => ({ ...prev, offsetX: originX + deltaX, offsetY: originY + deltaY }))
  }

  const handlePointerUp: React.PointerEventHandler<HTMLDivElement> = (event) => {
    if (!isDragging) return
    setIsDragging(false)
    dragStartRef.current = null
    try {
      ;(event.target as HTMLElement).releasePointerCapture(event.pointerId)
    } catch {
      // ignore if capture was not set
    }
  }

  const handleDownload = async () => {
    if (!upload.objectUrl || !upload.mimeType) return

    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.src = upload.objectUrl

    const overlayImage =
      frameStyle === 'image'
        ? (() => {
            const img = new Image()
            img.src = currentFrame.imageSrc
            return img
          })()
        : null

    await Promise.all([
      new Promise<void>((resolve, reject) => {
        image.onload = () => resolve()
        image.onerror = () => reject(new Error('Failed to load image for export'))
      }),
      overlayImage
        ? new Promise<void>((resolve) => {
            overlayImage.onload = () => resolve()
            overlayImage.onerror = () => resolve()
          })
        : Promise.resolve(),
    ])

    const canvas = document.createElement('canvas')
    const size = 1024
    canvas.width = size
    canvas.height = size

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.fillStyle = backgroundColor
    ctx.fillRect(0, 0, size, size)

    const centerX = size / 2
    const centerY = size / 2

    const baseScale = Math.min(size / image.width, size / image.height)
    const scale = baseScale * transform.scale

    const offsetScale = previewSize ? size / previewSize : 1
    const offsetX = transform.offsetX * offsetScale
    const offsetY = transform.offsetY * offsetScale

    ctx.save()
    ctx.translate(centerX + offsetX, centerY + offsetY)
    ctx.scale(scale, scale)
    ctx.drawImage(image, -image.width / 2, -image.height / 2)
    ctx.restore()

    if (frameStyle === 'image' && overlayImage) {
      ctx.save()
      ctx.drawImage(overlayImage, 0, 0, size, size)
      ctx.restore()
    } else {
      drawFrameOverlay(ctx, size, currentFrame)
    }

    canvas.toBlob(
      (blob) => {
        if (!blob) return
        const downloadUrl = URL.createObjectURL(blob)
        const link = document.createElement('a')
        link.href = downloadUrl
        link.download = `${currentFrame.label.replace(/#/g, '')}-profile.jpg`
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
        URL.revokeObjectURL(downloadUrl)
      },
      'image/jpeg',
      0.92,
    )
  }

  const canExport = Boolean(upload.objectUrl && !upload.error)

  return (
    <div className="min-h-screen bg-slate-950 text-slate-50">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-8 md:flex-row md:py-12">
        <header className="md:w-1/3">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-50 md:text-3xl">
            Profile Frame Generator
          </h1>
          <p className="mt-2 text-sm text-slate-300 md:text-base">
            Upload a square-ish profile photo, choose a professional AI-themed frame, adjust the
            zoom and position, and download a polished image ready for LinkedIn or other platforms.
          </p>

          <section className="mt-6 space-y-4">
            <div>
              <label className="text-xs font-medium uppercase tracking-wide text-slate-400">
                1. Upload profile photo
              </label>
              <div className="mt-2 rounded-lg border border-dashed border-slate-700 bg-slate-900/60 p-4">
                <input
                  type="file"
                  accept="image/jpeg,image/png"
                  onChange={handleFileChange}
                  className="block w-full text-sm text-slate-200 file:mr-4 file:rounded-md file:border-0 file:bg-emerald-500 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-slate-950 hover:file:bg-emerald-400"
                />
                <p className="mt-2 text-xs text-slate-400">
                  JPG or PNG only, up to 5 MB. Your image is processed locally in your browser.
                </p>
                {upload.error && (
                  <p className="mt-2 text-xs font-medium text-red-400" role="alert">
                    {upload.error}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label className="text-xs font-medium uppercase tracking-wide text-slate-400">
                2. Choose frame
              </label>
              <div className="mt-2 grid gap-3 md:grid-cols-2">
                {FRAMES.map((frame) => (
                  <button
                    key={frame.id}
                    type="button"
                    onClick={() => setFrameId(frame.id)}
                    className={`flex flex-col items-start rounded-lg border px-3 py-2 text-left text-sm transition hover:border-slate-500 hover:bg-slate-900/70 ${frame.id === frameId ? 'border-emerald-400 bg-slate-900/80 shadow-[0_0_0_1px_rgba(52,211,153,0.6)]' : 'border-slate-700 bg-slate-900/40'}`}
                    aria-pressed={frame.id === frameId}
                  >
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-300">
                      {frame.label}
                    </span>
                    <span className="mt-1 text-xs text-slate-400">{frame.description}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-medium uppercase tracking-wide text-slate-400">
                3. Frame style
              </label>
              <div className="mt-2 inline-flex rounded-full bg-slate-900/80 p-1 text-xs text-slate-200 ring-1 ring-slate-700">
                <button
                  type="button"
                  onClick={() => setFrameStyle('image')}
                  className={`rounded-full px-3 py-1 transition ${frameStyle === 'image' ? 'bg-slate-100 text-slate-900' : 'text-slate-300 hover:text-white'}`}
                >
                  Image frame
                </button>
                <button
                  type="button"
                  onClick={() => setFrameStyle('text')}
                  className={`rounded-full px-3 py-1 transition ${frameStyle === 'text' ? 'bg-slate-100 text-slate-900' : 'text-slate-300 hover:text-white'}`}
                >
                  Text frame
                </button>
              </div>
            </div>

            <div>
              <label className="text-xs font-medium uppercase tracking-wide text-slate-400">
                4. Background color
              </label>
              <div className="mt-2 flex items-center gap-3">
                <input
                  type="color"
                  value={backgroundColor}
                  onChange={(event) => setBackgroundColor(event.target.value)}
                  className="h-8 w-12 cursor-pointer rounded border border-slate-600 bg-transparent"
                />
                <span className="text-xs text-slate-300">Canvas background</span>
              </div>
            </div>

            <div>
              <label className="text-xs font-medium uppercase tracking-wide text-slate-400">
                5. Zoom
              </label>
              <div className="mt-2 flex items-center gap-3">
                <input
                  type="range"
                  min={0.8}
                  max={3}
                  step={0.05}
                  value={transform.scale}
                  onChange={handleZoomChange}
                  className="flex-1 accent-emerald-400"
                />
                <span className="w-12 text-right text-xs text-slate-300">
                  {transform.scale.toFixed(2)}x
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleDownload}
              disabled={!canExport}
              className="mt-4 inline-flex items-center justify-center rounded-md bg-emerald-500 px-4 py-2 text-sm font-medium text-slate-950 shadow-sm transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-300"
            >
              Download framed image
            </button>
            {!canExport && (
              <p className="text-xs text-slate-500">Upload an image first to enable download.</p>
            )}
          </section>
        </header>

        <main className="md:w-2/3">
          <div className="flex h-full flex-col rounded-xl bg-slate-900/60 p-4 shadow-lg">
            <h2 className="text-sm font-medium uppercase tracking-wide text-slate-400">
              Live preview
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Drag to reposition your photo inside the frame. Use the zoom slider to fine-tune the
              crop.
            </p>

            <div className="mt-4 flex flex-1 items-center justify-center">
              <div
                ref={previewRef}
                className="relative aspect-square w-full max-w-md overflow-hidden rounded-2xl"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerLeave={handlePointerUp}
              >
                <div
                  className="absolute inset-0"
                  style={{ backgroundColor }}
                />

                {upload.objectUrl ? (
                  <img
                    ref={imageRef}
                    src={upload.objectUrl}
                    alt="Profile preview"
                    className="pointer-events-none absolute left-1/2 top-1/2 max-h-full max-w-full select-none object-contain"
                    style={{
                      transform: `translate(-50%, -50%) translate(${transform.offsetX}px, ${transform.offsetY}px) scale(${transform.scale})`,
                    }}
                    draggable={false}
                  />
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center px-8 text-center text-xs text-slate-500">
                    Upload a profile photo to start. For best results, use a square image with your
                    face centered.
                  </div>
                )}

                {frameStyle === 'image' ? (
                  <img
                    src={currentFrame.imageSrc}
                    alt={`${currentFrame.label} frame overlay`}
                    className="pointer-events-none absolute inset-0 h-full w-full select-none"
                    draggable={false}
                  />
                ) : (
                  <FrameOverlay frame={currentFrame} />
                )}
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}

// Frame overlay UI and canvas drawing helpers
// Located in src/components/FrameOverlay.tsx

export default App
