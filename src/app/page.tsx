import { SantaSkyWatch } from '@/components/santa/santa-sky-watch';
import { SiteHeader, SiteFooter } from '@/components/site-chrome';

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main>
        <SantaSkyWatch />
      </main>
      <SiteFooter />
    </>
  );
}
