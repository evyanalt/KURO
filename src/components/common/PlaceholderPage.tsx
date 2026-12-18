import type { LucideIcon } from 'lucide-react'

interface PlaceholderPageProps {
  eyebrow: string
  title: string
  description: string
  icon: LucideIcon
}

export function PlaceholderPage({
  eyebrow,
  title,
  description,
  icon: Icon,
}: PlaceholderPageProps) {
  return (
    <section className="placeholder-page">
      <div className="page-eyebrow">{eyebrow}</div>
      <h1>{title}</h1>
      <div className="placeholder-card">
        <div className="placeholder-icon"><Icon size={24} strokeWidth={1.7} /></div>
        <h2>Coming into focus</h2>
        <p>{description}</p>
        <span className="preview-chip">A little more time</span>
      </div>
    </section>
  )
}
