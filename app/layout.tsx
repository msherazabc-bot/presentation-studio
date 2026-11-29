import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'Presentation Studio', description: 'Create, refine, and keep beautiful web presentations.' };
export default function RootLayout({children}:Readonly<{children:React.ReactNode}>) { return <html lang="en"><body>{children}</body></html>; }
