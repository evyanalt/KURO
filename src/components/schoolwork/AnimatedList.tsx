import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import './AnimatedList.css'

export interface AnimatedListItem {
  id: string
  title: string
  description?: string
  meta?: string
  icon?: ReactNode
}

interface AnimatedListProps<T extends AnimatedListItem> {
  items: T[]
  renderItem?: (item: T, index: number, selected: boolean) => ReactNode
  onItemSelect?: (item: T, index: number) => void
  className?: string
  itemClassName?: string
  style?: CSSProperties
  ariaLabel?: string
  maxHeight?: number | string
  stagger?: number
}

export function AnimatedList<T extends AnimatedListItem>({
  items,
  renderItem,
  onItemSelect,
  className = '',
  itemClassName = '',
  style,
  ariaLabel,
  maxHeight = 440,
  stagger = 0.05,
}: AnimatedListProps<T>) {
  const rootRef = useRef<HTMLDivElement>(null)
  const listId = useId()
  const [visible, setVisible] = useState(false)
  const [selected, setSelected] = useState(-1)

  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true)
      return
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      setVisible(true)
      observer.disconnect()
    }, { rootMargin: '0px 0px -10% 0px' })
    observer.observe(root)
    return () => observer.disconnect()
  }, [])

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (!items.length) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      setSelected((current) => Math.min(items.length - 1, Math.max(0,
        current < 0 ? (event.key === 'ArrowDown' ? 0 : items.length - 1)
          : current + (event.key === 'ArrowDown' ? 1 : -1))))
    } else if (event.key === 'Home') {
      event.preventDefault()
      setSelected(0)
    } else if (event.key === 'End') {
      event.preventDefault()
      setSelected(items.length - 1)
    } else if (event.key === 'Enter' && selected >= 0) {
      event.preventDefault()
      onItemSelect?.(items[selected], selected)
    }
  }

  return (
    <div ref={rootRef} className={`animated-list${visible ? ' animated-list-visible' : ''} ${className}`.trim()} style={style}>
      <div
        className="animated-list__viewport"
        role="listbox"
        tabIndex={0}
        aria-label={ariaLabel}
        aria-activedescendant={selected >= 0 ? `${listId}-${items[selected]?.id}` : undefined}
        style={{ maxHeight }}
        onKeyDown={onKeyDown}
      >
        <div className="animated-list__track">
          {items.map((item, index) => {
            const isSelected = index === selected
            return (
              <div
                id={`${listId}-${item.id}`}
                className={`animated-list__item${isSelected ? ' animated-list__item-selected' : ''} ${itemClassName}`.trim()}
                key={item.id}
                role="option"
                aria-selected={isSelected}
                onPointerEnter={() => setSelected(index)}
                onClick={() => {
                  setSelected(index)
                  onItemSelect?.(item, index)
                }}
                style={{ '--al-stagger': `${Math.max(0, stagger) * index}s` } as CSSProperties}
              >
                {renderItem ? renderItem(item, index, isSelected) : (
                  <>
                    {item.icon && <span className="animated-list__lead">{item.icon}</span>}
                    <span className="animated-list__text">
                      <span className="animated-list__title">{item.title}</span>
                      {item.description && <span className="animated-list__description">{item.description}</span>}
                    </span>
                    {item.meta && <span className="animated-list__meta">{item.meta}</span>}
                  </>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
