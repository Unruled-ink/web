import '@fontsource-variable/mona-sans';
import '@fontsource/faculty-glyphic';
import './globals.css';
import type { Metadata, Viewport } from 'next';

export const metadata: Metadata = {
  title: 'Unruled: an endless whiteboard that listens',
  description:
    'Sketch and talk on an endless whiteboard. Unruled stays silent until you ask, answers in ink on the board, and turns the session into a visual summary, a mind map or a document.',
};
export const viewport: Viewport = { themeColor: '#f1f2f3' };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
