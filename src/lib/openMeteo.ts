import type { AirSnapshot, HourPoint, Place } from './types.js';

const AIR = 'https://air-quality-api.open-meteo.com/v1/air-quality';
const WX = 'https://api.open-meteo.com/v1/forecast';
const GEO = 'https://geocoding-api.open-meteo.com/v1/search';
const REVERSE = 'https://api.bigdatacloud.net/data/reverse-geocode-client';

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return res.json() as Promise<T>;
}

interface GeoResp { results?: { name: string; latitude: number; longitude: number; country?: string; admin1?: string }[] }

export async function searchPlaces(query: string, signal?: AbortSignal): Promise<Place[]> {
  const q = query.trim().slice(0, 80);
  if (q.length < 2) return [];
  const data = await getJson<GeoResp>(`${GEO}?name=${encodeURIComponent(q)}&count=5&language=en&format=json`, signal);
  return (data.results ?? []).map((r) => ({ name: r.name, lat: r.latitude, lon: r.longitude, country: r.country, admin: r.admin1 }));
}

export async function reverseGeocode(lat: number, lon: number): Promise<Place> {
  try {
    const d = await getJson<{ city?: string; locality?: string; principalSubdivision?: string; countryName?: string }>(
      `${REVERSE}?latitude=${lat}&longitude=${lon}&localityLanguage=en`,
    );
    return { name: d.city || d.locality || 'Your location', lat, lon, admin: d.principalSubdivision, country: d.countryName };
  } catch {
    return { name: 'Your location', lat, lon };
  }
}

interface AirResp {
  current: { us_aqi: number; pm2_5: number; pm10: number; nitrogen_dioxide: number; ozone: number; sulphur_dioxide: number; carbon_monoxide: number; time: string };
  hourly: { time: string[]; us_aqi: (number | null)[]; pm2_5: (number | null)[] };
}
interface WxResp { current: { temperature_2m: number; relative_humidity_2m: number; wind_speed_10m: number } }

export function sliceNext24(hourly: AirResp['hourly'], nowIso: string): HourPoint[] {
  const nowHour = nowIso.slice(0, 13); // YYYY-MM-DDTHH
  let start = hourly.time.findIndex((t) => t.slice(0, 13) >= nowHour);
  if (start < 0) start = 0;
  const out: HourPoint[] = [];
  for (let i = start; i < Math.min(hourly.time.length, start + 24); i++) {
    out.push({ time: hourly.time[i], aqi: hourly.us_aqi[i], pm25: hourly.pm2_5[i] });
  }
  return out;
}

export async function fetchAirSnapshot(place: Place, signal?: AbortSignal): Promise<AirSnapshot> {
  const ll = `latitude=${place.lat.toFixed(4)}&longitude=${place.lon.toFixed(4)}&timezone=auto`;
  const [air, wx] = await Promise.all([
    getJson<AirResp>(
      `${AIR}?${ll}&current=us_aqi,pm2_5,pm10,nitrogen_dioxide,ozone,sulphur_dioxide,carbon_monoxide&hourly=us_aqi,pm2_5&forecast_days=2`,
      signal,
    ),
    getJson<WxResp>(`${WX}?${ll}&current=temperature_2m,relative_humidity_2m,wind_speed_10m`, signal),
  ]);
  const c = air.current;
  return {
    place,
    fetchedAt: c.time,
    current: {
      aqi: Math.round(c.us_aqi ?? 0),
      pm25: c.pm2_5 ?? 0,
      pm10: c.pm10 ?? 0,
      no2: c.nitrogen_dioxide ?? 0,
      o3: c.ozone ?? 0,
      so2: c.sulphur_dioxide ?? 0,
      co: c.carbon_monoxide ?? 0,
    },
    weather: { tempC: wx.current.temperature_2m, humidity: wx.current.relative_humidity_2m, windKmh: wx.current.wind_speed_10m },
    hourly: sliceNext24(air.hourly, c.time),
  };
}
