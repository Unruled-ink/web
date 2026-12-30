import type { Metadata } from 'next';
import { Asks } from '@/components/Asks';
import { Details } from '@/components/Details';
import { Faq } from '@/components/Faq';
import { Join } from '@/components/Join';
import { Nav } from '@/components/Nav';
import { Quiet } from '@/components/Quiet';
import { Recaps } from '@/components/Recaps';
import { Rewind } from '@/components/Rewind';
import { Story } from '@/components/Story';

export const metadata: Metadata = { alternates: { canonical: '/' } };

export default function Page() {
  return (
    <main id="top">
      <Nav />
      <Story />
      <Recaps />
      <Asks />
      <Quiet />
      <Rewind />
      <Details />
      <Faq />
      <Join />
    </main>
  );
}
