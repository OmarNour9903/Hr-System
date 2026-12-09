// Location helpers: distance to sites and parsing a pasted Google Maps link or coordinates.

const EARTH_RADIUS_M = 6371000;
const toRad = (deg) => (deg * Math.PI) / 180;

/** Great-circle distance in metres. */
export function distanceMeters(a, b) {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2
    + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

/**
 * Find the nearest active site and whether the point is inside its radius.
 * @returns {{site: object|null, distance: number|null, inside: boolean}}
 */
export function nearestSite(point, sites) {
  let best = { site: null, distance: null, inside: false };
  for (const site of sites) {
    if (site.status && site.status !== 'active') continue;
    const d = distanceMeters(point, { lat: site.lat, lng: site.lng });
    if (best.distance === null || d < best.distance) {
      best = { site, distance: Math.round(d), inside: d <= site.radiusM };
    }
  }
  // Prefer any site we are inside of, even if another centre is nearer.
  const inside = sites.find((s) => (!s.status || s.status === 'active')
    && distanceMeters(point, { lat: s.lat, lng: s.lng }) <= s.radiusM);
  if (inside && !best.inside) {
    best = { site: inside, distance: Math.round(distanceMeters(point, inside)), inside: true };
  }
  return best;
}

/** Max GPS accuracy (metres) we accept for an office check-in. */
export const MAX_ACCURACY_M = 100;

/**
 * Evaluate a check-in position against the employee's allowed sites.
 * @returns {{ok: boolean, reason: null|'accuracy'|'outside'|'no_sites', siteId: string|null, distance: number|null}}
 */
export function checkPosition({ lat, lng, accuracy }, sites, maxAccuracy = MAX_ACCURACY_M) {
  if (!sites || sites.length === 0) return { ok: false, reason: 'no_sites', siteId: null, distance: null };
  const near = nearestSite({ lat, lng }, sites);
  if (accuracy != null && accuracy > maxAccuracy) {
    return { ok: false, reason: 'accuracy', siteId: near.site?.id ?? null, distance: near.distance };
  }
  if (!near.inside) return { ok: false, reason: 'outside', siteId: near.site?.id ?? null, distance: near.distance };
  return { ok: true, reason: null, siteId: near.site.id ?? null, distance: near.distance };
}

const validLat = (n) => Number.isFinite(n) && n >= -90 && n <= 90;
const validLng = (n) => Number.isFinite(n) && n >= -180 && n <= 180;

/**
 * Parse what an owner pastes: "30.0444, 31.2357", or a full Google Maps URL.
 * @returns {{lat:number,lng:number}|{error:'short_link'|'unrecognized'}}
 */
export function parseLocationInput(input) {
  const text = String(input || '').trim();
  if (!text) return { error: 'unrecognized' };
  if (/(maps\.app\.goo\.gl|goo\.gl\/maps)/i.test(text)) return { error: 'short_link' };

  const num = '(-?\\d{1,3}(?:\\.\\d+)?)';
  const patterns = [
    new RegExp(`!3d${num}!4d${num}`), // exact place pin inside data= segment
    new RegExp(`@${num},${num}`), // map centre
    new RegExp(`[?&](?:q|ll|query|destination)=${num}(?:,|%2C)\\s*${num}`, 'i'),
    new RegExp(`^${num}\\s*[,،\\s]\\s*${num}$`), // plain "lat, lng"
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m) {
      const lat = Number(m[1]);
      const lng = Number(m[2]);
      if (validLat(lat) && validLng(lng)) return { lat, lng };
    }
  }
  return { error: 'unrecognized' };
}

/** Free Google Maps embed URL for previewing a point (no API key). */
export function mapsEmbedUrl({ lat, lng }, zoom = 17) {
  return `https://maps.google.com/maps?q=${lat},${lng}&z=${zoom}&output=embed`;
}
