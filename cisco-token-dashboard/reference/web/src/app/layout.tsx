import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import './cisco.css'

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' })

export const metadata: Metadata = {
  title: 'AI token usage',
  description: 'Spend and token usage by team, model and day.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme={process.env.NEXT_PUBLIC_THEME} className={inter.variable}>
      <body>{children}</body>
    </html>
  )
}
