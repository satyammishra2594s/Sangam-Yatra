import '@fontsource-variable/dm-sans'
import '@fontsource-variable/playfair-display'
import '@fontsource-variable/noto-sans-devanagari'
import './style.css'
import type { Metadata, Viewport } from 'next'
export const metadata: Metadata = {
  title: 'Sangam Yatra | Gaya Ji & Bodh Gaya',
  description:
    'Plan a pilgrimage to Gaya Ji or Bodh Gaya. Compare stays, rides, meals, local guides and Pind Daan arrangements in one place.',
}
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#081931',
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
