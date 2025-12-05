import type { FrameDefinition } from '../types'

interface FrameOverlayProps {
  frame: FrameDefinition
}

export function FrameOverlay({ frame }: FrameOverlayProps) {
  return (
    <div className="pointer-events-none absolute inset-0 flex items-end">
      <div
        className="flex w-full items-center justify-between gap-3 rounded-t-[24px] px-4 py-3"
        style={{
          background:
            'linear-gradient(to top, rgba(15,23,42,0.96), rgba(15,23,42,0.88), transparent)',
        }}
      >
        <div className="flex min-w-0 flex-col">
          <span
            className="truncate text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-50 drop-shadow-sm"
            style={{ color: frame.bandColor }}
          >
            {frame.label}
          </span>
          <span className="mt-0.5 truncate text-[11px] text-slate-200">
            {frame.description}
          </span>
        </div>

        <div
          className="flex h-7 items-center rounded-full px-3 text-[11px] font-medium text-slate-950 shadow-sm"
          style={{
            background:
              frame.id === 'open-to-work-in-ai'
                ? 'linear-gradient(to right, #22c55e, #4ade80)'
                : 'linear-gradient(to right, #0ea5e9, #38bdf8)',
          }}
        >
          {frame.id === 'open-to-work-in-ai' ? 'Open to work in AI' : 'Exploring AI'}
        </div>
      </div>
    </div>
  )
}

export function drawFrameOverlay(
  ctx: CanvasRenderingContext2D,
  size: number,
  frame: FrameDefinition,
) {
  // Match the React overlay: a relatively thin band at the very bottom.
  const bandHeight = Math.round(size * 0.14)
  const bandTop = size - bandHeight

  const gradient = ctx.createLinearGradient(0, size, 0, bandTop)
  gradient.addColorStop(0, frame.bandColor)
  gradient.addColorStop(1, frame.accentColor)

  ctx.save()
  ctx.fillStyle = gradient
  ctx.fillRect(0, bandTop, size, bandHeight)
  ctx.restore()

  ctx.save()
  ctx.font = 'bold 40px system-ui, -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", sans-serif'
  ctx.fillStyle = '#0f172a'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'

  const paddingX = 64
  const labelY = bandTop + bandHeight * 0.55

  const maxWidth = size - paddingX * 2 - 260
  const label = frame.label.toUpperCase()
  let displayLabel = label

  while (displayLabel.length > 0 && ctx.measureText(displayLabel).width > maxWidth) {
    displayLabel = displayLabel.slice(0, -1)
  }

  ctx.fillText(displayLabel, paddingX, labelY, maxWidth)

  ctx.font = '500 26px system-ui, -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", sans-serif'
  ctx.fillStyle = 'rgba(15,23,42,0.92)'
  const sublabel =
    frame.id === 'open-to-work-in-ai'
      ? 'Actively seeking opportunities in AI/ML'
      : 'Learning, building, and collaborating in AI'

  const sublabelY = labelY + bandHeight * 0.35
  ctx.fillText(sublabel, paddingX, sublabelY, maxWidth)

  ctx.restore()
}

export default FrameOverlay
