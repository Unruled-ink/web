import '@fontsource-variable/mona-sans';
import '@fontsource/faculty-glyphic';
import './globals.css';
import type { Metadata, Viewport } from 'next';
import { SITE } from '@/lib/site';

const title = 'Unruled: an endless whiteboard that listens';
const description =
  'Sketch and talk on an endless whiteboard. Unruled stays silent until you ask, answers in ink on the board, and turns the session into a visual summary, a mind map or a document.';

// 分享图是同目录的 opengraph-image.png，Next 会自动接上
export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title,
  description,
  applicationName: 'Unruled',
  openGraph: { type: 'website', siteName: 'Unruled', locale: 'en_US', url: '/', title, description },
  twitter: { card: 'summary_large_image', title, description },
};
export const viewport: Viewport = { themeColor: '#f1f2f3' };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
