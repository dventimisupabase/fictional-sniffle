import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'AI token usage',
  description: 'Spend and token usage by team, model and day.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
