import { SantaPage } from '@/components/santa/santa-page';
import { SiteHeader, SiteFooter } from '@/components/site-chrome';

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main>
        <SantaPage />
      </main>
      <SiteFooter />
    </>
  );
}
