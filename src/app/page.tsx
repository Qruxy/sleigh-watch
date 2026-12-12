import { SantaPage } from '@/components/santa/santa-page';
import { SiteHeader, SiteFooter } from '@/components/site-chrome';
import { GrownUpGate } from '@/components/grown-up-gate';

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main>
        <SantaPage />
      </main>
      <SiteFooter />
      <GrownUpGate />
    </>
  );
}
