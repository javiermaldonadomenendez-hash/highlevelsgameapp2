import type { Metadata, Viewport } from 'next'

export const metadata: Metadata = {
  title: 'Highlevels',
  description: 'Life & Sales Tracker für Team Highlevel',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Highlevels',
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="de">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=DM+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  )
}
