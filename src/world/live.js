// What Jaipur is like right now: clock, sun and moon from astronomy, weather from Open-Meteo.
export const LAT = 26.8625, LON = 75.814;
const R = Math.PI / 180, wrap = (d) => ((d % 360) + 360) % 360;

// Low-precision solar position (Astronomical Almanac form, good to roughly 0.01 degree) and a short lunar series (roughly 0.3 degree).
const days = (ms) => ms / 86400000 + 2440587.5 - 2451545;
function toHorizon(ra, dec, d) { // ra and dec in radians -> altitude, azimuth clockwise from north, in degrees
  const gmst = wrap(280.46061837 + 360.98564736629 * d), H = (gmst + LON) * R - ra, la = LAT * R;
  const alt = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(H)), az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(la) - Math.sin(la) * Math.cos(H));
  return { alt: alt / R, az: wrap(az / R) };
}
export function sunAt(ms) {
  const d = days(ms), g = wrap(357.529 + 0.98560028 * d) * R, q = 280.459 + 0.98564736 * d, L = wrap(q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * R, e = (23.439 - 0.00000036 * d) * R;
  const o = toHorizon(Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), Math.asin(Math.sin(e) * Math.sin(L)), d); o.lon = L / R;
  o.alt += o.alt > -1 ? 1.02 / Math.tan((o.alt + 10.3 / (o.alt + 5.11)) * R) / 60 : 0; return o; // refraction near the horizon
}
export function moonAt(ms) {
  const d = days(ms), s = (x) => Math.sin(x * R), Lp = 218.316 + 13.176396 * d, M = 134.963 + 13.064993 * d, F = 93.272 + 13.22935 * d, D = 297.85 + 12.190749 * d, Ms = 357.529 + 0.98560028 * d;
  const lon = Lp + 6.289 * s(M) + 1.274 * s(2 * D - M) + 0.658 * s(2 * D) + 0.214 * s(2 * M) - 0.186 * s(Ms) - 0.114 * s(2 * F), lat = 5.128 * s(F) + 0.281 * s(M + F) + 0.278 * s(M - F), e = 23.439 * R, l = lon * R, b = lat * R;
  const o = toHorizon(Math.atan2(Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e), Math.cos(l)), Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l)), d);
  o.elong = wrap(lon - sunAt(ms).lon); o.lit = (1 - Math.cos(o.elong * R)) / 2; return o; // elong 0 new, 90 first quarter, 180 full
}
export const IST = 19800000;
export const istParts = (ms) => { const t = new Date(ms + IST); return { y: t.getUTCFullYear(), mo: t.getUTCMonth(), d: t.getUTCDate(), h: t.getUTCHours(), m: t.getUTCMinutes(), wd: t.getUTCDay(), hr: t.getUTCHours() + t.getUTCMinutes() / 60 }; };
export const clock = (ms) => { const p = istParts(ms), h = p.h % 12 || 12; return `${h}:${String(p.m).padStart(2, '0')} ${p.h < 12 ? 'am' : 'pm'}`; };
export function sunTimes(ms) { // today's sunrise and sunset, by bisection on the altitude of the upper limb
  const day0 = Math.floor((ms + IST) / 86400000) * 86400000 - IST, f = (t) => sunAt(t).alt + 0.27, find = (a, b) => { for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if ((f(m) > 0) === (f(b) > 0)) b = m; else a = m; } return (a + b) / 2; };
  return { rise: find(day0, day0 + 43200000), set: find(day0 + 43200000, day0 + 86400000), day0 };
}

// Typical Jaipur months, used only when the live service cannot be reached. Rounded climate averages: mean minimum, mean maximum, cloud %, visibility km.
const MONTH = [[8, 23, 18, 3.5], [11, 26, 15, 5], [16, 32, 14, 7], [22, 38, 12, 8], [26, 41, 14, 7], [27, 40, 34, 7], [26, 35, 66, 8], [25, 33, 68, 8], [23, 34, 38, 8], [19, 34, 10, 6], [14, 29, 10, 4.5], [9, 25, 15, 3.5]];
export function typical(ms) { const p = istParts(ms), [a, b, c, v] = MONTH[p.mo], t = a + (b - a) * (0.5 + 0.5 * Math.cos(((p.hr - 15) / 24) * 2 * Math.PI)); return { temp: t, feels: t, rh: p.mo > 5 && p.mo < 9 ? 72 : 42, rain: 0, code: c > 50 ? 3 : c > 25 ? 2 : 1, cloud: c, wind: 2.2, dir: 300, gust: 4, vis: v * 1000, pm: null, src: 'typical' }; }

const WMO = { 0: 'Clear sky', 1: 'Mostly clear', 2: 'Partly cloudy', 3: 'Overcast', 45: 'Fog', 48: 'Freezing fog', 51: 'Light drizzle', 53: 'Drizzle', 55: 'Heavy drizzle', 56: 'Freezing drizzle', 57: 'Freezing drizzle', 61: 'Light rain', 63: 'Rain', 65: 'Heavy rain', 66: 'Freezing rain', 67: 'Freezing rain', 71: 'Light snow', 73: 'Snow', 75: 'Heavy snow', 77: 'Snow grains', 80: 'Light showers', 81: 'Showers', 82: 'Violent showers', 85: 'Snow showers', 86: 'Snow showers', 95: 'Thunderstorm', 96: 'Thunderstorm with hail', 99: 'Thunderstorm with hail' };
export const words = (w, night) => (w.code === 0 && night ? 'Clear night' : w.pm > 120 && w.code < 3 ? 'Hazy' : WMO[w.code] || 'Fair');
// Rain that falls per hour is estimated from the code when the station total is still zero.
const RATE = { 51: 0.2, 53: 0.5, 55: 1, 61: 1.2, 63: 4, 65: 9, 80: 2, 81: 6, 82: 16, 95: 8, 96: 12, 99: 14 };

export class Live {
  constructor(now = () => Date.now()) { this.now = now; this.w = typical(now()); this.at = 0; this.on = () => {}; }
  ms() { return this.now(); } // always the real moment: nobody can choose the hour or the weather
  weather() { return this.w; }
  start() { this.poll(); setInterval(() => { if (!document.hidden) this.poll(); }, 6e4); document.addEventListener('visibilitychange', () => { if (!document.hidden) this.poll(); }); }
  async poll(force) {
    const n = Date.now(); if (!force && (this.busy || n - this.at < 10 * 6e4 || n - (this.tried || 0) < 6e4)) return; this.busy = true; this.tried = n;
    const get = async (u) => { const c = new AbortController(), t = setTimeout(() => c.abort(), 9000); try { const r = await fetch(u, { signal: c.signal }); if (!r.ok) throw new Error(r.status); return await r.json(); } finally { clearTimeout(t); } }, q = `latitude=${LAT}&longitude=${LON}&timezone=Asia%2FKolkata`;
    try {
      const a = (await get(`https://api.open-meteo.com/v1/forecast?${q}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m,wind_gusts_10m,visibility&wind_speed_unit=ms&forecast_days=1`)).current; let pm = null;
      try { pm = (await get(`https://air-quality-api.open-meteo.com/v1/air-quality?${q}&current=pm2_5`)).current.pm2_5; } catch { /* air quality is optional */ }
      const code = a.weather_code, wet = code >= 51 && code < 70 || code >= 80 && code < 85 || code >= 95;
      this.w = { temp: a.temperature_2m, feels: a.apparent_temperature, rh: a.relative_humidity_2m, rain: wet ? Math.max(a.precipitation * 4, RATE[code] || 0.4) : a.precipitation * 4, code, cloud: a.cloud_cover, wind: a.wind_speed_10m, dir: a.wind_direction_10m, gust: a.wind_gusts_10m, vis: a.visibility ?? 9000, pm, src: 'live', t: a.time }; this.at = n; this.err = null;
    } catch (e) { this.err = e.message; if (this.w.src !== 'live') this.w = typical(this.now()); }
    this.busy = false; this.on(this.w);
  }
}
