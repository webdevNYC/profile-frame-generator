export const ACCEPTED_TYPES = ['image/jpeg', 'image/png'] as const

export type AcceptedMimeType = (typeof ACCEPTED_TYPES)[number]

export type FrameId = 'open-to-work-in-ai' | 'ai-explorer'

export type FrameStyle = 'text' | 'image'

export interface FrameDefinition {
  id: FrameId
  label: string
  description: string
  bandColor: string
  accentColor: string
  imageSrc: string
}

export interface UploadState {
  file: File | null
  objectUrl: string | null
  mimeType: AcceptedMimeType | null
  error: string | null
}

export interface TransformState {
  scale: number
  offsetX: number
  offsetY: number
}
