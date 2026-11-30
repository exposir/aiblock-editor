import { useCallback, useEffect, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react'

export interface SidebarResizeConfig {
  readonly storageKey: string
  readonly defaultWidth: number
  readonly minWidth: number
  readonly maxWidth: number
  readonly minMainWidth: number
}

export interface SidebarResizeControl {
  readonly width: number
  readonly minWidth: number
  readonly maxWidth: number
  readonly onResize: (width: number) => void
  readonly onReset: () => void
}

export const NAVIGATION_WIDTH_STORAGE_KEY = 'aiblock-editor.navigation-width.v1'
export const COMMENT_WIDTH_STORAGE_KEY = 'aiblock-editor.comment-width.v1'

export const NAVIGATION_SIDEBAR_CONFIG: SidebarResizeConfig = {
  storageKey: NAVIGATION_WIDTH_STORAGE_KEY,
  defaultWidth: 220,
  minWidth: 180,
  maxWidth: 420,
  minMainWidth: 420,
}

export const COMMENT_SIDEBAR_CONFIG: SidebarResizeConfig = {
  storageKey: COMMENT_WIDTH_STORAGE_KEY,
  defaultWidth: 288,
  minWidth: 240,
  maxWidth: 440,
  minMainWidth: 420,
}

export function sidebarMaxWidth(
  config: SidebarResizeConfig,
  viewportWidth?: number,
  otherSidebarWidth = 0,
): number {
  if (!viewportWidth || !Number.isFinite(viewportWidth) || viewportWidth <= 0) return config.maxWidth
  const available = Math.floor(viewportWidth - otherSidebarWidth - config.minMainWidth)
  return Math.max(config.minWidth, Math.min(config.maxWidth, available))
}

export function clampSidebarWidth(
  value: number,
  config: SidebarResizeConfig,
  viewportWidth?: number,
  otherSidebarWidth = 0,
): number {
  const max = sidebarMaxWidth(config, viewportWidth, otherSidebarWidth)
  const numeric = Number.isFinite(value) ? Math.round(value) : config.defaultWidth
  return Math.min(max, Math.max(config.minWidth, numeric))
}

function readStoredWidth(config: SidebarResizeConfig): number {
  try {
    const raw = localStorage.getItem(config.storageKey)
    if (!raw) return config.defaultWidth
    const parsed = Number(raw)
    if (!Number.isFinite(parsed)) return config.defaultWidth
    return clampSidebarWidth(parsed, config)
  } catch {
    return config.defaultWidth
  }
}

const listeners = new Map<string, Set<(value: number) => void>>()

function notifyWidth(key: string, value: number) {
  for (const listener of listeners.get(key) ?? []) listener(value)
}

function subscribeWidth(key: string, listener: (value: number) => void): () => void {
  let group = listeners.get(key)
  if (!group) listeners.set(key, group = new Set())
  group.add(listener)
  return () => {
    group.delete(listener)
    if (!group.size) listeners.delete(key)
  }
}

function writeStoredWidth(key: string, value: number) {
  const rounded = Math.round(value)
  try {
    localStorage.setItem(key, String(rounded))
  } catch {
    // Resizing still applies for the mounted session.
  }
  notifyWidth(key, rounded)
}

export function useSidebarWidth(config: SidebarResizeConfig, otherSidebarWidth = 0): SidebarResizeControl {
  const [stored, setStored] = useState(() => readStoredWidth(config))
  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window === 'undefined' ? 0 : window.innerWidth)

  useEffect(() => subscribeWidth(config.storageKey, value => setStored(value)), [config.storageKey])

  useEffect(() => {
    const onWindowResize = () => setViewportWidth(window.innerWidth)
    window.addEventListener('resize', onWindowResize, { passive: true })
    return () => window.removeEventListener('resize', onWindowResize)
  }, [])

  const maxWidth = sidebarMaxWidth(config, viewportWidth, otherSidebarWidth)
  const width = clampSidebarWidth(stored, config, viewportWidth, otherSidebarWidth)

  const onResize = useCallback((next: number) => {
    const clamped = clampSidebarWidth(next, config, window.innerWidth, otherSidebarWidth)
    setStored(clamped)
    writeStoredWidth(config.storageKey, clamped)
  }, [config, otherSidebarWidth])

  const onReset = useCallback(() => {
    const next = clampSidebarWidth(config.defaultWidth, config, window.innerWidth, otherSidebarWidth)
    setStored(next)
    writeStoredWidth(config.storageKey, next)
  }, [config, otherSidebarWidth])

  return { width, minWidth: config.minWidth, maxWidth, onResize, onReset }
}

interface SidebarResizeHandleProps {
  readonly edge: 'left' | 'right'
  readonly label: string
  readonly control: SidebarResizeControl
}

export function SidebarResizeHandle({ edge, label, control }: SidebarResizeHandleProps) {
  const { width, minWidth, maxWidth, onResize, onReset } = control
  const [resizing, setResizing] = useState(false)
  const latest = useRef({ edge, onResize })
  latest.current = { edge, onResize }
  const drag = useRef<{
    readonly pointerId: number
    readonly startX: number
    readonly startWidth: number
    readonly capture: HTMLElement
    readonly cleanup: () => void
  } | null>(null)

  const finish = useCallback((restore: boolean) => {
    const active = drag.current
    if (!active) return
    drag.current = null
    active.cleanup()
    try {
      if (active.capture.hasPointerCapture?.(active.pointerId)) {
        active.capture.releasePointerCapture(active.pointerId)
      }
    } catch {
      // Ignore synthetic pointer release errors.
    }
    document.body.classList.remove('is-resizing-sidebar')
    setResizing(false)
    if (restore) latest.current.onResize(active.startWidth)
  }, [])

  useEffect(() => () => {
    const active = drag.current
    if (!active) return
    drag.current = null
    active.cleanup()
    document.body.classList.remove('is-resizing-sidebar')
  }, [])

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || !event.isPrimary) return
    event.preventDefault()
    event.stopPropagation()
    finish(false)

    const target = event.currentTarget
    const pointerId = event.pointerId
    const startX = event.clientX
    const startWidth = width

    const onMove = (moveEvent: PointerEvent) => {
      const active = drag.current
      if (!active || moveEvent.pointerId !== active.pointerId) return
      const delta = latest.current.edge === 'right'
        ? moveEvent.clientX - active.startX
        : active.startX - moveEvent.clientX
      latest.current.onResize(active.startWidth + delta)
    }
    const onEnd = (endEvent: PointerEvent) => {
      const active = drag.current
      if (!active || endEvent.pointerId !== active.pointerId) return
      finish(endEvent.type === 'pointercancel')
    }
    const onKey = (keyEvent: KeyboardEvent) => {
      if (keyEvent.key !== 'Escape') return
      keyEvent.preventDefault()
      keyEvent.stopPropagation()
      finish(true)
    }
    const onBlur = () => finish(false)

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onEnd)
    window.addEventListener('pointercancel', onEnd)
    document.addEventListener('keydown', onKey, true)
    window.addEventListener('blur', onBlur)

    const cleanup = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onEnd)
      window.removeEventListener('pointercancel', onEnd)
      document.removeEventListener('keydown', onKey, true)
      window.removeEventListener('blur', onBlur)
    }

    drag.current = { pointerId, startX, startWidth, capture: target, cleanup }
    try {
      target.setPointerCapture?.(pointerId)
    } catch {
      // Window-level listeners still track the drag reliably.
    }
    document.body.classList.add('is-resizing-sidebar')
    setResizing(true)
  }

  function onKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    const step = event.shiftKey ? 32 : 16
    const grow = edge === 'right' ? 'ArrowRight' : 'ArrowLeft'
    const shrink = edge === 'right' ? 'ArrowLeft' : 'ArrowRight'
    if (event.key === grow) {
      event.preventDefault()
      onResize(width + step)
    } else if (event.key === shrink) {
      event.preventDefault()
      onResize(width - step)
    } else if (event.key === 'Home') {
      event.preventDefault()
      onResize(minWidth)
    } else if (event.key === 'End') {
      event.preventDefault()
      onResize(maxWidth)
    } else if (event.key === 'Enter' || event.key === '0') {
      event.preventDefault()
      onReset()
    }
  }

  return (
    <div
      className={`sidebar-resize-handle sidebar-resize-handle-${edge}`}
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuenow={width}
      aria-valuemin={minWidth}
      aria-valuemax={maxWidth}
      tabIndex={0}
      title="拖动调整宽度，双击恢复默认"
      data-resizing={resizing ? 'true' : undefined}
      onPointerDown={onPointerDown}
      onDoubleClick={event => {
        event.preventDefault()
        onReset()
      }}
      onKeyDown={onKeyDown}
    />
  )
}
