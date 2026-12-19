import { LogIn } from 'lucide-react'
import { PlaceholderPage } from '../../components/common/PlaceholderPage'

export function LoginPage() {
  return (
    <PlaceholderPage
      eyebrow="login.eyebrow"
      title="login.title"
      description="login.description"
      icon={LogIn}
    />
  )
}
