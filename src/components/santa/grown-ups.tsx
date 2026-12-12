'use client';

/** For parents: how it works, privacy, AI disclosure, and a gentle $1 ask. */
import { useState } from 'react';
import NextImage from 'next/image';
import { asset } from '@/lib/asset';

/** Set NEXT_PUBLIC_TIP_URL at build time (a payment link) to show the $1 button. */
const TIP_URL = process.env.NEXT_PUBLIC_TIP_URL || '';
const WALL = !!process.env.NEXT_PUBLIC_WALL_URL;

export function GrownUps() {
  const [shared, setShared] = useState('');
  const share = async () => {
    const url = window.location.href.split('?')[0];
    const data = { title: 'Sleigh Watch', text: "Track Santa's sleigh on Christmas Eve and write him a letter!", url };
    try {
      if (navigator.share) { await navigator.share(data); return; }
      await navigator.clipboard.writeText(url);
      setShared('Link copied. Paste it into a message!');
    } catch {
      // The parent closed the share sheet, or the clipboard is blocked: nothing to undo.
    }
  };

  return (
    <section id="grown-ups" aria-labelledby="grownups-title" className="scroll-mt-20 rounded-3xl border border-white/10 bg-card/90 p-5 sm:p-8">
      <h2 id="grownups-title" className="font-display text-3xl font-bold text-foreground">For grown-ups</h2>
      <p className="mt-1 text-muted-foreground">How it works, privacy, and how the pictures are made.</p>
      <div className="mt-5 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-2 self-start text-base leading-relaxed text-foreground/90">
          <details className="group rounded-2xl border border-white/10 bg-white/[0.03] open:bg-white/[0.05]">
            <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-3 px-4 font-display text-lg font-bold text-white [&::-webkit-details-marker]:hidden">
              How it works
              <span aria-hidden="true" className="text-xl text-white/60 transition-transform group-open:rotate-45">+</span>
            </summary>
            <p className="px-4 pb-4">The flight is a story told with real geography. Santa reaches
            each place close to its local midnight, so the sleigh rides the real night westward around the Earth. The globe uses NASA
            satellite imagery, and the night shadow is worked out for the current minute. The route visits
            {' '}1,386 real towns on every inhabited continent (town data from GeoNames).</p>
          </details>
          <details className="group rounded-2xl border border-white/10 bg-white/[0.03] open:bg-white/[0.05]">
            <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-3 px-4 font-display text-lg font-bold text-white [&::-webkit-details-marker]:hidden">
              Letters to Santa
              <span aria-hidden="true" className="text-xl text-white/60 transition-transform group-open:rotate-45">+</span>
            </summary>
            <p className="px-4 pb-4">Santa&apos;s reply is put together on this device from
            hundreds of lines our elves wrote. It answers what your child wrote about, and it never promises a present: what is under
            the tree is up to you. The letter is not sent anywhere. Only you see it.</p>
          </details>
          <details className="group rounded-2xl border border-white/10 bg-white/[0.03] open:bg-white/[0.05]">
            <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-3 px-4 font-display text-lg font-bold text-white [&::-webkit-details-marker]:hidden">
              Privacy
              <span aria-hidden="true" className="text-xl text-white/60 transition-transform group-open:rotate-45">+</span>
            </summary>
            <p className="px-4 pb-4">Your child&apos;s name, town and letter never leave this device.
            They are saved in this browser only{WALL ? ', unless you choose to pin a first name, town and one wish to the Letter Wall, where the elves check it before anyone sees it' : ''}. Certificates, replies and North Pole Cam pictures are made in the browser; a photo
            of a letter is never uploaded. &ldquo;Use my location&rdquo; is rounded to about 1&nbsp;km and stays here, and the town
            search looks through a list that came with the page. No ads, no accounts, no tracking. The globe&apos;s map pictures come
            from OpenFreeMap and NASA, which see your internet address like any website does, but nothing you type.</p>
          </details>
          <details className="group rounded-2xl border border-white/10 bg-white/[0.03] open:bg-white/[0.05]">
            <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-3 px-4 font-display text-lg font-bold text-white [&::-webkit-details-marker]:hidden">
              Made with AI
              <span aria-hidden="true" className="text-xl text-white/60 transition-transform group-open:rotate-45">+</span>
            </summary>
            <p className="px-4 pb-4">The artwork and the North Pole Cam rooms were painted with AI
            image tools; the people in them are not real. Your child&apos;s letter is placed into those pictures on this device, so it
            is their real letter, word for word. The reindeer messages and Santa&apos;s reply lines were drafted with AI, then checked
            line by line (also with AI) for facts, kindness and anything that could promise a present.</p>
          </details>
        </div>

        <div className="self-start rounded-2xl border border-amber-300/30 bg-gradient-to-b from-[#241a06]/60 to-[#081329] p-5">
          <div className="flex items-center gap-3">
            <NextImage src={asset('/img/icon-gift.webp')} alt="" width={56} height={56} className="h-14 w-14" />
            <p className="font-display text-2xl font-bold text-white">Keep the magic free</p>
          </div>
          {TIP_URL ? (
            <>
              <p className="mt-3 text-base text-slate-200">
                Sleigh Watch is free for every family. If it made your night, a $1 carrot for Rudolph keeps it running next year.
              </p>
              <a
                href={TIP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="press mt-4 flex min-h-[56px] items-center justify-center rounded-xl bg-amber-300 font-display text-xl font-bold text-[#1b1300] hover:bg-amber-200"
              >
                Give Rudolph a $1 carrot
              </a>
              <p className="mt-3 text-xs text-slate-400">Optional, and opens a secure checkout. Every part of Sleigh Watch works without it.</p>
            </>
          ) : (
            <p className="mt-3 text-base text-slate-200">Sleigh Watch is free for every family. The best gift is passing it on.</p>
          )}
          <button
            type="button"
            onClick={share}
            className="press mt-3 flex min-h-[52px] w-full items-center justify-center rounded-xl border border-amber-300/50 font-display text-lg font-bold text-amber-100 hover:bg-amber-300/10"
          >
            Share with another family
          </button>
          {shared && <p role="status" className="mt-2 text-sm text-amber-200">{shared}</p>}
        </div>
      </div>
    </section>
  );
}
