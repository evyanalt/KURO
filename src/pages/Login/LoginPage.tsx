import { LogIn } from 'lucide-react'
import { PlaceholderPage } from '../../components/common/PlaceholderPage'

export function LoginPage() {
  return (
    <PlaceholderPage
      eyebrow="WELCOME TO KURO"
      title="Log in"
      description="Connect your school account to bring your real timetable into KURO."
      icon={LogIn}
    />
  )
}
