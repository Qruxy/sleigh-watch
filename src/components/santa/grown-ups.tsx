'use client';

/** For parents: how it works, privacy, how the camera pictures are made, and a gentle $1 ask. */
import { useState } from 'react';
import NextImage from 'next/image';
import { asset } from '@/lib/asset';
import './lodge.css';

/** Set NEXT_PUBLIC_TIP_URL at build time (a payment link) to show the $1 button. */
const TIP_URL = process.env.NEXT_PUBLIC_TIP_URL || '';
const WALL = !!process.env.NEXT_PUBLIC_WALL_URL;

function revealShareResult(el: HTMLElement | null) {
  if (el && !el.closest('[aria-hidden="true"]')) el.scrollIntoView({ block: 'nearest' });
}

export function GrownUps() {
  const [shared, setShared] = useState('');
  const [fallbackUrl, setFallbackUrl] = useState('');
  const share = async () => {
    setShared('');
    setFallbackUrl('');
    // Other families should open the village even when sharing from inside the Lodge.
    const url = window.location.origin + window.location.pathname;
    const data = { title: 'Sleigh Watch', text: "Track Santa's sleigh on Christmas Eve and write him a letter!", url };
    const nativeShare = typeof navigator.share === 'function';
    try {
      if (nativeShare) { await navigator.share(data); return; }
      if (!navigator.clipboard) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(url);
      setShared('Link copied. Paste it into a message!');
    } catch (err) {
      if (nativeShare && err instanceof Error && err.name === 'AbortError') return;
      setFallbackUrl(url);
    }
  };

  return (
    <section id="grown-ups" aria-labelledby="grownups-title" className="scroll-mt-20">
      <div className="flex items-center gap-4">
        <img src={asset('/img/v7/enamel-book.webp')} alt="" width={172} height={200} className="h-14 w-auto shrink-0" />
        <div>
          <h2 id="grownups-title" className="lodge-h">For grown-ups</h2>
          <p className="lodge-sub !mt-1">How it works, privacy, and how the pictures are made.</p>
        </div>
      </div>
      <div className="mt-6 grid gap-8 lg:grid-cols-[1.4fr_1fr]">
        {/* The lodge bookshelf: each book opens to a page. */}
        <div className="space-y-3 self-start">
          <details className="lodge-book" style={{ ['--bk' as string]: '#1d3f78' }}>
            <summary>
              <img src={asset('/img/v7/enamel-globe.webp')} alt="" width={200} height={200} />
              <span>How it works</span>
              <span className="plus" aria-hidden="true">+</span>
            </summary>
            <p className="page">The flight is a story told with real geography. Santa reaches
            each place close to its local midnight, so the sleigh rides the real night westward around the Earth. The globe uses NASA
            satellite imagery, and the night shadow is worked out for the current minute. The route visits
            {' '}1,386 real towns on every inhabited continent (town data from GeoNames).</p>
          </details>
          <details className="lodge-book" style={{ ['--bk' as string]: '#8c1428' }}>
            <summary>
              <img src={asset('/img/v7/enamel-letter.webp')} alt="" width={200} height={151} />
              <span>Letters to Santa</span>
              <span className="plus" aria-hidden="true">+</span>
            </summary>
            <p className="page">Santa&apos;s reply is put together on this device from
            hundreds of lines our elves wrote. It answers what your child wrote about, and it never promises a present: what is under
            the tree is up to you. The letter is not sent anywhere. Only you see it.</p>
          </details>
          <details className="lodge-book" style={{ ['--bk' as string]: '#1f5a35' }}>
            <summary>
              <img src={asset('/img/icon-home-128.webp')} alt="" width={64} height={64} />
              <span>Privacy</span>
              <span className="plus" aria-hidden="true">+</span>
            </summary>
            <p className="page">Your child&apos;s name, town and letter never leave this device.
            They are saved in this browser only{WALL ? ', unless you choose to pin a first name, town and one wish to the Letter Wall, where the elves check it before anyone sees it' : ''}. Certificates, replies and North Pole Cam pictures are made in the browser; a photo
            of a letter is never uploaded. &ldquo;Use my location&rdquo; rounds your coordinates to a tenth of a degree on this device. The town
            search downloads the same list for every family and checks it here. No ads, no accounts, no tracking. The globe&apos;s map pictures come
            from OpenFreeMap and NASA, which see your internet address like any website does, but nothing you type.</p>
          </details>
          <details className="lodge-book" style={{ ['--bk' as string]: '#5a3a8a' }}>
            <summary>
              <img src={asset('/img/v7/enamel-camera.webp')} alt="" width={200} height={200} />
              <span>About the North Pole Cam</span>
              <span className="plus" aria-hidden="true">+</span>
            </summary>
            <p className="page">The workshop rooms are staged pictures made for Sleigh Watch, not real camera footage.
            Your child&apos;s letter is placed into them on this device, so it is their real letter, word for word. Every reply
            line and reindeer message was checked line by line for kindness, and none of them promises a present.</p>
          </details>
        </div>

        {/* A gift tag hung on the wall. */}
        <div className="lodge-paper self-start px-6 pb-6 pt-9">
          <span className="lodge-pinhead" aria-hidden="true" />
          <div className="flex items-center gap-3">
            <NextImage src={asset('/img/icon-gift.webp')} alt="" width={56} height={56} className="h-14 w-14" />
            <p className="font-display text-2xl font-bold">Keep the magic free</p>
          </div>
          {TIP_URL ? (
            <>
              <p className="mt-3 text-base">
                Sleigh Watch is free for every family. If it made your night, a $1 carrot for Rudolph keeps it running next year.
              </p>
              <a href={TIP_URL} target="_blank" rel="noopener noreferrer" className="lodge-btn mt-4 w-full">
                <img src={asset('/img/snack-rudolph.webp')} alt="" width={64} height={64} />
                Give Rudolph a $1 carrot
              </a>
              <p className="soft mt-3 text-sm">Optional, and opens a secure checkout. Every part of Sleigh Watch works without it.</p>
            </>
          ) : (
            <p className="mt-3 text-base">Sleigh Watch is free for every family. The best gift is passing it on.</p>
          )}
          <button type="button" onClick={share} className="lodge-btn wood mt-4 w-full">
            <img src={asset('/img/v7/enamel-letter.webp')} alt="" width={200} height={151} />
            Share with another family
          </button>
          {shared && <p ref={revealShareResult} role="status" className="mt-3 scroll-mb-4 text-base font-semibold text-[#1f6b3a]">{shared}</p>}
          {fallbackUrl && (
            <label ref={revealShareResult} className="mt-3 block scroll-mb-4 text-left">
              <span role="status" className="text-base font-semibold text-[#3b2313]">Copy the village link</span>
              <input
                readOnly
                value={fallbackUrl}
                onFocus={(e) => e.currentTarget.select()}
                className="mt-1 min-h-[44px] w-full rounded border border-[#3b2313]/30 bg-white px-3 text-base text-[#3b2313]"
              />
            </label>
          )}
        </div>
      </div>
    </section>
  );
}
