import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  clampSidebarWidth,
  COMMENT_SIDEBAR_CONFIG,
  NAVIGATION_SIDEBAR_CONFIG,
  NAVIGATION_WIDTH_STORAGE_KEY,
  SidebarResizeHandle,
  useSidebarWidth,
} from './sidebar-resize'

function TestHarness({ edge = 'right' }: { edge?: 'left' | 'right' }) {
  const config = edge === 'right' ? NAVIGATION_SIDEBAR_CONFIG : COMMENT_SIDEBAR_CONFIG
  const control = useSidebarWidth(config)
  return (
    <div>
      <output data-testid="width">{control.width}</output>
      <SidebarResizeHandle edge={edge} label="调整侧栏宽度" control={control} />
    </div>
  )
}

function pointer(target: Element, type: string, clientX: number, pointerId = 1) {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX, button: 0 })
  Object.defineProperties(event, { pointerId: { value: pointerId }, isPrimary: { value: true } })
  fireEvent(target, event)
}

describe('sidebar-resize', () => {
  beforeEach(() => {
    localStorage.clear()
    Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: 1440 })
  })

  it('clamps widths to configured bounds and preserves main content space', () => {
    expect(clampSidebarWidth(120, NAVIGATION_SIDEBAR_CONFIG, 1440)).toBe(180)
    expect(clampSidebarWidth(600, NAVIGATION_SIDEBAR_CONFIG, 1440)).toBe(420)
    expect(clampSidebarWidth(420, NAVIGATION_SIDEBAR_CONFIG, 760)).toBe(340)
    expect(clampSidebarWidth(Number.NaN, NAVIGATION_SIDEBAR_CONFIG, 1440)).toBe(220)
  })

  it('drags to resize, persists to localStorage, and resets on double click', () => {
    render(<TestHarness edge="right" />)
    const separator = screen.getByRole('separator', { name: '调整侧栏宽度' })
    expect(screen.getByTestId('width')).toHaveTextContent('220')

    pointer(separator, 'pointerdown', 220)
    expect(document.body).toHaveClass('is-resizing-sidebar')
    pointer(separator, 'pointermove', 300)
    expect(screen.getByTestId('width')).toHaveTextContent('300')
    expect(localStorage.getItem(NAVIGATION_WIDTH_STORAGE_KEY)).toBe('300')
    pointer(separator, 'pointerup', 300)
    expect(document.body).not.toHaveClass('is-resizing-sidebar')

    fireEvent.doubleClick(separator)
    expect(screen.getByTestId('width')).toHaveTextContent('220')
    expect(localStorage.getItem(NAVIGATION_WIDTH_STORAGE_KEY)).toBe('220')
  })

  it('restores initial width when canceled with Escape during drag', () => {
    render(<TestHarness edge="right" />)
    const separator = screen.getByRole('separator', { name: '调整侧栏宽度' })

    pointer(separator, 'pointerdown', 220)
    pointer(separator, 'pointermove', 340)
    expect(screen.getByTestId('width')).toHaveTextContent('340')

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.getByTestId('width')).toHaveTextContent('220')
    expect(document.body).not.toHaveClass('is-resizing-sidebar')
  })

  it('supports keyboard adjustment and inverted direction for right-hand sidebar', () => {
    render(<TestHarness edge="left" />)
    const separator = screen.getByRole('separator', { name: '调整侧栏宽度' })
    expect(screen.getByTestId('width')).toHaveTextContent('288')

    // Left edge grows when moving left
    pointer(separator, 'pointerdown', 1100)
    pointer(separator, 'pointermove', 1040)
    pointer(separator, 'pointerup', 1040)
    expect(screen.getByTestId('width')).toHaveTextContent('348')

    fireEvent.keyDown(separator, { key: 'ArrowRight' })
    expect(screen.getByTestId('width')).toHaveTextContent('332')
    fireEvent.keyDown(separator, { key: 'Home' })
    expect(screen.getByTestId('width')).toHaveTextContent('240')
    fireEvent.keyDown(separator, { key: 'End' })
    expect(screen.getByTestId('width')).toHaveTextContent('440')
    fireEvent.keyDown(separator, { key: 'Enter' })
    expect(screen.getByTestId('width')).toHaveTextContent('288')
  })
})
