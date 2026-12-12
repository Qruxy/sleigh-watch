import { asset } from '@/lib/asset';

/**
 * What the globe box shows while the real globe warms up (its code, then its Earth pictures): a picture of this
 * same globe, at the size and place the real one will have, so the child sees the map at once and never a
 * black disc, a loader or a loading word. In a flight the sleigh already flies at the centre, where the real
 * one will be, with its dotted path behind it. The real globe fades in over it once its pictures have landed.
 * The pictures are renders of the real globe (NASA Blue Marble, credited on the map). Words: screen readers only.
 */
/** A plain night Earth (deep blues, a faint lit centre, no land): drawn inline, so it shows on the very first frame. */
const NIGHT_EARTH = 'data:image/svg+xml,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="780" height="780" viewBox="0 0 100 100">'
  + '<defs><radialGradient id="n" cx="50" cy="50" r="50" gradientUnits="userSpaceOnUse">'
  + '<stop offset="0" stop-color="#21427a"/><stop offset="0.55" stop-color="#11295a"/>'
  + '<stop offset="0.85" stop-color="#0b1d44"/><stop offset="1" stop-color="#12346e"/></radialGradient></defs>'
  + '<rect width="100" height="100" fill="url(#n)"/></svg>',
);

export function GlobeVeil({ flying, neutral = false }: { flying: boolean; neutral?: boolean }) {
  // The flight picture shows the first hour of the night (the Pacific, New Zealand). Anywhere later in the night it
  // would contradict the live chip ("Santa is over Iran"), so the veil is then a plain night Earth with no country.
  if (flying && neutral) {
    return (
      <div className="globe-veil" data-flying="1" data-neutral="1" role="status">
        <span className="globe-veil-earth" aria-hidden="true">
          <img className="globe-veil-night" src={NIGHT_EARTH} alt="" width={780} height={780} decoding="async" />
        </span>
        <span className="globe-veil-sleigh" aria-hidden="true" />
        <span className="sr-only">Warming up the globe</span>
      </div>
    );
  }
  return (
    <div className="globe-veil" data-flying={flying ? '1' : '0'} role="status">
      <span className="globe-veil-earth" aria-hidden="true">
        <img src={asset(flying ? '/img/v7/sky-veil-flight.webp' : '/img/v7/sky-veil-pole.webp')} alt="" width={780} height={flying ? 808 : 776} decoding="async" />
      </span>
      {flying && <span className="globe-veil-sleigh" aria-hidden="true" />}
      <span className="sr-only">Warming up the globe</span>
    </div>
  );
}
