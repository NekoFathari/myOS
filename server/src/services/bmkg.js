const CACHE_TTL_MS = 10 * 60_000;

let cachedWeather = null;
let cachedAt = 0;
let cachedAdm4 = '';

function mapWeatherCode(desc = '') {
  const d = desc.toLowerCase();
  if (d.includes('petir')) return 'thunder';
  if (d.includes('lebat')) return 'heavy-rain';
  if (d.includes('hujan')) return 'rain';
  if (d.includes('cerah berawan')) return 'partly-cloudy';
  if (d.includes('berawan') || d.includes('mendung')) return 'cloudy';
  if (d.includes('kabut') || d.includes('udara kabur')) return 'fog';
  return 'clear';
}

function buildDailyForecast(entries) {
  const byDate = new Map();
  for (const item of entries) {
    const dt = String(item.local_datetime || item.datetime || '');
    const dateKey = dt.slice(0, 10);
    if (!dateKey) continue;
    if (!byDate.has(dateKey)) byDate.set(dateKey, []);
    byDate.get(dateKey).push(item);
  }

  const days = [];
  for (const [dateKey, list] of byDate.entries()) {
    const temps = list.map((x) => Number(x.t)).filter(Number.isFinite);
    const minTemp = temps.length ? Math.min(...temps) : 25;
    const maxTemp = temps.length ? Math.max(...temps) : 33;
    const midday = list[Math.floor(list.length / 2)] || list[0];
    const hasRain = list.some((x) => String(x.weather_desc || '').toLowerCase().includes('hujan'));
    const maxHu = Math.max(...list.map((x) => Number(x.hu || 0)));
    const rainChance = hasRain ? Math.min(95, Math.max(45, Math.round(maxHu * 0.9))) : Math.min(35, Math.round(maxHu * 0.3));
    const dateObj = new Date(`${dateKey}T12:00:00+07:00`);
    const label = Number.isNaN(dateObj.getTime())
      ? dateKey
      : dateObj.toLocaleDateString('id-ID', { weekday: 'long' });

    days.push({
      dateKey,
      label: days.length === 0 ? 'Hari Ini' : label,
      condition: midday.weather_desc || 'Berawan',
      icon: mapWeatherCode(midday.weather_desc),
      rainChance,
      minTemp,
      maxTemp,
    });
  }
  return days.slice(0, 7);
}

/**
 * Fetch official BMKG forecast (adm4), AutoGempa, and RainViewer radar animation frames.
 */
export async function fetchBmkgWeatherAndRadar(config, options = {}) {
  const adm4 = options.adm4 || config.bmkgAdm4;
  const now = Date.now();
  if (!options.force && cachedWeather && cachedAdm4 === adm4 && now - cachedAt < CACHE_TTL_MS) {
    return cachedWeather;
  }

  let bmkgData = null;
  let gempaData = null;
  let radarFrames = [];
  let sourceStatus = 'live';

  const fetchJson = async (url, timeoutMs = 6000) => {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(timeoutMs),
      headers: { 'User-Agent': 'myOS-Dashboard/1.0' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  };

  const [bmkgRes, gempaRes, rainRes] = await Promise.allSettled([
    fetchJson(`https://api.bmkg.go.id/publik/prakiraan-cuaca?adm4=${encodeURIComponent(adm4)}`),
    fetchJson('https://data.bmkg.go.id/DataMKG/TEWS/autogempa.json'),
    fetchJson('https://api.rainviewer.com/public/weather-maps.json'),
  ]);

  if (bmkgRes.status === 'fulfilled') {
    bmkgData = bmkgRes.value;
  } else {
    sourceStatus = 'offline-fallback';
  }

  if (gempaRes.status === 'fulfilled') {
    const g = gempaRes.value?.Infogempa?.gempa;
    if (g) {
      gempaData = {
        tanggal: g.Tanggal,
        jam: g.Jam,
        magnitude: g.Magnitude,
        kedalaman: g.Kedalaman,
        wilayah: g.Wilayah,
        potensi: g.Potensi,
      };
    }
  }

  if (rainRes.status === 'fulfilled') {
    const host = rainRes.value?.host || 'https://tilecache.rainviewer.com';
    const past = rainRes.value?.radar?.past || [];
    const nowcast = rainRes.value?.radar?.nowcast || [];
    radarFrames = [...past.slice(-6), ...nowcast.slice(0, 3)].map((frame) => ({
      time: frame.time * 1000,
      path: frame.path,
      tileBase: `${host}${frame.path}/256`,
      isForecast: nowcast.some((n) => n.time === frame.time),
    }));
  }

  const lokasi = bmkgData?.lokasi || {};
  const flatEntries = (bmkgData?.data?.[0]?.cuaca || []).flat();
  const currentEntry = flatEntries[0] || {
    t: 29,
    hu: 78,
    ws: 14,
    vs_text: '10 km',
    weather_desc: 'Berawan Sebagian',
    local_datetime: new Date().toISOString(),
  };

  const hourly = (flatEntries.length ? flatEntries.slice(0, 4) : [
    { local_datetime: '01:00', t: 28, weather_desc: 'Berawan' },
    { local_datetime: '04:00', t: 27, weather_desc: 'Berawan' },
    { local_datetime: '10:00', t: 32, weather_desc: 'Cerah' },
    { local_datetime: '16:00', t: 26, weather_desc: 'Hujan Ringan' },
  ]).map((item) => {
    const dtStr = String(item.local_datetime || '');
    const timeLabel = dtStr.includes(' ') ? dtStr.split(' ')[1].slice(0, 5) : dtStr.slice(0, 5);
    return {
      time: timeLabel || '--:--',
      temp: Number(item.t ?? 29),
      condition: item.weather_desc || 'Berawan',
      icon: mapWeatherCode(item.weather_desc),
    };
  });

  const daily = flatEntries.length
    ? buildDailyForecast(flatEntries)
    : [
        { dateKey: 'today', label: 'Hari Ini', condition: 'Berawan Sebagian', icon: 'partly-cloudy', rainChance: 40, minTemp: 26, maxTemp: 32 },
      ];

  const warningEntry = flatEntries.slice(0, 8).find((e) => {
    const desc = String(e.weather_desc || '').toLowerCase();
    return desc.includes('petir') || desc.includes('lebat') || desc.includes('hujan sedang');
  });

  const cityLabel = lokasi.kotkab
    ? `${lokasi.kecamatan ? `${lokasi.kecamatan}, ` : ''}${lokasi.kotkab}`
    : config.bmkgCityLabel;

  const payload = {
    adm4,
    cityLabel,
    sourceStatus,
    bmkgCredit: 'BMKG (Badan Meteorologi, Klimatologi, dan Geofisika)',
    current: {
      temp: Number(currentEntry.t ?? 29),
      feelsLike: Number(currentEntry.t ?? 29) + (Number(currentEntry.hu ?? 75) > 75 ? 3 : 1),
      humidity: Number(currentEntry.hu ?? 78),
      windKmh: Number(currentEntry.ws ?? 14),
      windDir: currentEntry.wd || 'Tenggara',
      visibility: currentEntry.vs_text || '10 km',
      condition: currentEntry.weather_desc || 'Berawan Sebagian',
      icon: mapWeatherCode(currentEntry.weather_desc),
    },
    hourly,
    daily,
    warning: warningEntry
      ? {
          active: true,
          title: 'Peringatan Dini BMKG',
          message: `Potensi ${warningEntry.weather_desc} sekitar pukul ${String(warningEntry.local_datetime || '').slice(11, 16)} WIB di ${cityLabel}.`,
        }
      : {
          active: false,
          title: 'Cuaca Relatif Kondusif',
          message: `Belum ada indikasi hujan lebat atau petir dalam 24 jam ke depan di ${cityLabel}.`,
        },
    earthquake: gempaData,
    radar: {
      lat: Number(lokasi.lat || config.radarLat),
      lon: Number(lokasi.lon || config.radarLon),
      bmkgRadarUrl: 'https://inderaja.bmkg.go.id/Radar/SBY_MAX.png',
      frames: radarFrames,
    },
    updatedAt: now,
  };

  cachedWeather = payload;
  cachedAt = now;
  cachedAdm4 = adm4;
  return payload;
}
