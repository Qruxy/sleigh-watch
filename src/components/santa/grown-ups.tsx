'use client';

/** For parents: how it works, privacy, AI disclosure, and a gentle $1 ask. */
import { useState } from 'react';
import NextImage from 'next/image';
import { asset } from '@/lib/asset';

/** Set NEXT_PUBLIC_TIP_URL at build time (a payment link) to show the $1 button. */
const TIP_URL = process.env.NEXT_PUBLIC_TIP_URL || '';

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
      <div className="mt-5 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-4 text-base leading-relaxed text-foreground/90">
          <p>
            <strong className="text-foreground">How it works.</strong> The flight is a story told with real geography. Santa reaches
            each place close to its local midnight, so the sleigh rides the real night westward around the Earth. The globe uses NASA
            satellite imagery, and the night shadow is worked out for the current minute. The Moon, planets and sunset in
            &ldquo;Look up&rdquo; are real, for your location.
          </p>
          <p>
            <strong className="text-foreground">Letters to Santa.</strong> Santa&apos;s reply is put together on this device from
            hundreds of lines our elves wrote. It answers what your child wrote about, and it never promises a present: what is under
            the tree is up to you. The letter is not sent anywhere. Only you see it.
          </p>
          <p>
            <strong className="text-foreground">Privacy.</strong> Your child&apos;s name, town and letter never leave this device.
            They are saved in this browser only. Certificates and replies are drawn in the browser, and &ldquo;Use my location&rdquo;
            is rounded to about 10&nbsp;km and never sent anywhere. No ads, no accounts, no tracking. The globe&apos;s map pictures
            come from OpenFreeMap and NASA, which see your internet address like any website does, but nothing you type.
          </p>
          <p>
            <strong className="text-foreground">Made with AI.</strong> The artwork was painted with AI image tools. The reindeer
            messages and Santa&apos;s reply lines were drafted with AI, then checked line by line (also with AI) for facts, kindness and
            anything that could promise a present.
          </p>
        </div>

        <div className="rounded-2xl border border-amber-300/30 bg-gradient-to-b from-[#241a06]/60 to-[#081329] p-5">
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
