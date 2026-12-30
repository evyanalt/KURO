/*
 * Adapted from React Bits: https://reactbits.dev/r/OptionWheel-JS-CSS.json
 * Copyright (c) 2026 David Haz. See docs/licenses/REACT_BITS_COMPONENTS.md.
 */
import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent, type KeyboardEvent } from 'react'
import './OptionWheel.css'

interface OptionWheelProps {
  items: string[]
  defaultSelected?: number
  onChange?: (index: number, item: string) => void
  textColor?: string
  activeColor?: string
  side?: 'left' | 'right'
  fontSize?: number
  spacing?: number
  curve?: number
  tilt?: number
  blur?: number
  fade?: number
  minOpacity?: number
  smoothing?: number
  inset?: number
  loop?: boolean
  draggable?: boolean
  className?: string
  ariaLabel: string
}

interface WheelConfig {
  count: number
  items: string[]
  rowH: number
  curve: number
  tilt: number
  blur: number
  fade: number
  minOpacity: number
  side: 'left' | 'right'
  loop: boolean
  smoothing: number
  draggable: boolean
}

export function OptionWheel({
  items,
  defaultSelected = 0,
  onChange,
  textColor = '#a6a6a6',
  activeColor = '#ffffff',
  side = 'left',
  fontSize = 3,
  spacing = 1.4,
  curve = 1,
  tilt = 6,
  blur = 2,
  fade = 0.25,
  minOpacity = 0.05,
  smoothing = 200,
  inset = 80,
  loop = false,
  draggable = true,
  className = '',
  ariaLabel,
}: OptionWheelProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const itemRefs = useRef<(HTMLDivElement | null)[]>([])
  const posRef = useRef(defaultSelected)
  const targetRef = useRef(defaultSelected)
  const rafRef = useRef<number | null>(null)
  const lastRef = useRef(0)
  const configRef = useRef<WheelConfig>({
    count: items.length,
    items,
    rowH: 1,
    curve,
    tilt,
    blur,
    fade,
    minOpacity,
    side,
    loop,
    smoothing,
    draggable,
  })
  const onChangeRef = useRef(onChange)
  const selectedRef = useRef(defaultSelected)
  const wheelTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const dragRef = useRef<{ y: number; start: number; id: number } | null>(null)
  const dragMovedRef = useRef(false)
  const [selectedIndex, setSelectedIndex] = useState(defaultSelected)
  const [isDragging, setIsDragging] = useState(false)

  const remPx = typeof window === 'undefined'
    ? 16
    : Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16

  onChangeRef.current = onChange
  configRef.current = {
    count: items.length,
    items,
    rowH: Math.max(fontSize * spacing * remPx, 1),
    curve,
    tilt,
    blur,
    fade,
    minOpacity,
    side,
    loop,
    smoothing,
    draggable,
  }

  const runFrame = useCallback((now: number) => {
    const dt = Math.min((now - lastRef.current) / 1000, 0.05)
    lastRef.current = now
    const config = configRef.current
    const tau = Math.max(config.smoothing, 1) / 1000
    const k = 1 - Math.exp(-dt / tau)
    const target = targetRef.current
    let next = posRef.current + (target - posRef.current) * k
    const settled = Math.abs(target - next) < 0.001
    if (settled) next = target
    posRef.current = next

    const mirror = config.side === 'right' ? -1 : 1
    const tiltRad = (config.tilt * Math.PI) / 180
    const radius = tiltRad > 0.0005 ? config.rowH / tiltRad : 0
    for (let index = 0; index < config.count; index += 1) {
      const element = itemRefs.current[index]
      if (!element) continue
      let distance = index - next
      if (config.loop && config.count > 1) {
        distance = ((distance % config.count) + config.count) % config.count
        if (distance > config.count / 2) distance -= config.count
      }
      const absDistance = Math.abs(distance)
      let x = 0
      let y = distance * config.rowH
      let rotation = 0
      if (radius > 0) {
        const angle = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, distance * tiltRad))
        y = radius * Math.sin(angle)
        x = -mirror * radius * (1 - Math.cos(angle)) * config.curve
        rotation = (mirror * angle * 180) / Math.PI
      }
      element.style.transform = `translate(${x.toFixed(2)}px, calc(${y.toFixed(2)}px - 50%)) rotate(${rotation.toFixed(3)}deg)`
      element.style.opacity = String(Math.max(config.minOpacity, 1 - absDistance * config.fade))
      element.style.filter = config.blur > 0 ? `blur(${(absDistance * config.blur).toFixed(2)}px)` : 'none'
      element.style.setProperty('--ow-p', Math.max(0, 1 - Math.min(absDistance, 1)).toFixed(4))
    }

    rafRef.current = settled ? null : requestAnimationFrame(runFrame)
  }, [])

  const startLoop = useCallback(() => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
    lastRef.current = performance.now()
    rafRef.current = requestAnimationFrame(runFrame)
  }, [runFrame])

  const applyTarget = useCallback((value: number, snap: boolean) => {
    const config = configRef.current
    let next = value
    if (!config.loop) next = Math.min(Math.max(next, 0), Math.max(config.count - 1, 0))
    if (snap) next = Math.round(next)
    targetRef.current = next
    const index = ((Math.round(next) % config.count) + config.count) % config.count
    if (index !== selectedRef.current) {
      selectedRef.current = index
      setSelectedIndex(index)
      onChangeRef.current?.(index, config.items[index])
    }
    startLoop()
  }, [startLoop])

  useEffect(() => {
    const element = rootRef.current
    if (!element) return
    const handleWheel = (event: WheelEvent) => {
      event.preventDefault()
      const config = configRef.current
      const delta = event.deltaMode === 1 ? event.deltaY * 24 : event.deltaY
      const step = Math.max(-1, Math.min(1, delta / config.rowH))
      applyTarget(targetRef.current + step, false)
      if (wheelTimerRef.current) clearTimeout(wheelTimerRef.current)
      wheelTimerRef.current = setTimeout(() => applyTarget(targetRef.current, true), 140)
    }
    element.addEventListener('wheel', handleWheel, { passive: false })
    return () => {
      element.removeEventListener('wheel', handleWheel)
      if (wheelTimerRef.current) clearTimeout(wheelTimerRef.current)
    }
  }, [applyTarget])

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!configRef.current.draggable) return
    dragRef.current = { y: event.clientY, start: targetRef.current, id: event.pointerId }
    dragMovedRef.current = false
    setIsDragging(true)
  }

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (!drag) return
    const delta = event.clientY - drag.y
    if (!dragMovedRef.current && Math.abs(delta) > 4) {
      dragMovedRef.current = true
      rootRef.current?.setPointerCapture(drag.id)
    }
    if (dragMovedRef.current) applyTarget(drag.start - delta / configRef.current.rowH, false)
  }

  const handlePointerEnd = () => {
    if (!dragRef.current) return
    dragRef.current = null
    setIsDragging(false)
    if (dragMovedRef.current) applyTarget(targetRef.current, true)
  }

  const handleItemClick = (index: number) => {
    if (dragMovedRef.current) return
    const config = configRef.current
    const current = targetRef.current
    let distance = index - (((current % config.count) + config.count) % config.count)
    if (config.loop && config.count > 1) {
      if (distance > config.count / 2) distance -= config.count
      else if (distance < -config.count / 2) distance += config.count
    }
    applyTarget(current + distance, true)
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    let delta: number | null = null
    if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') delta = -1
    else if (event.key === 'ArrowDown' || event.key === 'ArrowRight') delta = 1
    if (delta === null) return
    event.preventDefault()
    applyTarget(Math.round(targetRef.current) + delta, true)
  }

  useEffect(() => {
    applyTarget(targetRef.current, false)
  }, [items, fontSize, spacing, curve, tilt, blur, fade, minOpacity, side, loop, smoothing, applyTarget])

  useEffect(() => () => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
    rafRef.current = null
  }, [])

  return (
    <div
      ref={rootRef}
      role="listbox"
      tabIndex={0}
      aria-label={ariaLabel}
      className={`option-wheel${side === 'right' ? ' option-wheel--right' : ''}${isDragging ? ' option-wheel--dragging' : ''}${className ? ` ${className}` : ''}`}
      style={{
        '--ow-text-color': textColor,
        '--ow-active-color': activeColor,
        '--ow-font-size': `${fontSize}rem`,
        '--ow-inset': `${inset}px`,
      } as CSSProperties}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onKeyDown={handleKeyDown}
    >
      {items.map((label, index) => (
        <div
          key={`${label}-${index}`}
          ref={(element) => { itemRefs.current[index] = element }}
          role="option"
          aria-selected={selectedIndex === index}
          className={`option-wheel__item${selectedIndex === index ? ' option-wheel__item--selected' : ''}`}
          onClick={() => handleItemClick(index)}
        >
          {label}
        </div>
      ))}
    </div>
  )
}
