export interface PrayerTimesResult {
  fajr: Date;
  sunrise: Date;
  dhuhr: Date;
  asr: Date;
  maghrib: Date;
  isha: Date;
}

export type PrayerName = 'Fajr' | 'Sunrise' | 'Dhuhr' | 'Asr' | 'Maghrib' | 'Isha';

const KAABA_LAT = 21.422487;
const KAABA_LNG = 39.826206;

const deg2rad = (d: number) => (d * Math.PI) / 180;
const rad2deg = (r: number) => (r * 180) / Math.PI;
const fixAngle = (a: number) => {
  const res = a - 360 * Math.floor(a / 360);
  return res < 0 ? res + 360 : res;
};
const fixHour = (a: number) => {
  const res = a - 24 * Math.floor(a / 24);
  return res < 0 ? res + 24 : res;
};

/**
 * Computes Qibla direction in degrees clockwise from true North (0 - 360)
 */
export function calculateQiblaBearing(lat: number, lng: number): number {
  const phi1 = deg2rad(lat);
  const phi2 = deg2rad(KAABA_LAT);
  const deltaLambda = deg2rad(KAABA_LNG - lng);

  const y = Math.sin(deltaLambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(deltaLambda);

  return fixAngle(rad2deg(Math.atan2(y, x)));
}

/**
 * Offline astronomical prayer times calculation (Morocco Habous standard: Fajr 19°, Isha 17°)
 */
export function calculatePrayerTimes(
  date: Date,
  lat: number,
  lng: number,
  fajrAngle = 19,
  ishaAngle = 17
): PrayerTimesResult {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();

  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  const jd =
    Math.floor(365.25 * (y + 4716)) +
    Math.floor(30.6001 * (m + 1)) +
    day +
    B -
    1524.5;

  const tzOffsetHours = -date.getTimezoneOffset() / 60;

  const sunPosition = (jdTime: number) => {
    const D = jdTime - 2451545.0;
    const g = fixAngle(357.529 + 0.98560028 * D);
    const q = fixAngle(280.459 + 0.98564736 * D);
    const L = fixAngle(q + 1.915 * Math.sin(deg2rad(g)) + 0.02 * Math.sin(deg2rad(2 * g)));
    const e = 23.439 - 0.00000036 * D;

    const RA = rad2deg(Math.atan2(Math.cos(deg2rad(e)) * Math.sin(deg2rad(L)), Math.cos(deg2rad(L)))) / 15;
    const decl = rad2deg(Math.asin(Math.sin(deg2rad(e)) * Math.sin(deg2rad(L))));
    const eqT = q / 15 - fixHour(RA);
    return { decl, eqT };
  };

  const midDay = (t: number) => {
    const { eqT } = sunPosition(jd + t);
    return fixHour(12 - eqT);
  };

  const sunAngleTime = (angle: number, t: number, ccw: boolean) => {
    const { decl } = sunPosition(jd + t);
    const noon = midDay(t);
    const num = -Math.sin(deg2rad(angle)) - Math.sin(deg2rad(decl)) * Math.sin(deg2rad(lat));
    const den = Math.cos(deg2rad(decl)) * Math.cos(deg2rad(lat));
    const cosVal = Math.max(-1, Math.min(1, num / den));
    const v = rad2deg(Math.acos(cosVal)) / 15;
    return noon + (ccw ? -v : v);
  };

  const asrTime = (factor: number, t: number) => {
    const { decl } = sunPosition(jd + t);
    const angle = -rad2deg(Math.atan(1 / (factor + Math.tan(deg2rad(Math.abs(lat - decl))))));
    return sunAngleTime(-angle, t, false);
  };

  // Iterative pass for accuracy
  let fajrH = sunAngleTime(fajrAngle, 5 / 24, true);
  let sunriseH = sunAngleTime(0.833, 6 / 24, true);
  let dhuhrH = midDay(12 / 24);
  let asrH = asrTime(1, 15 / 24);
  let maghribH = sunAngleTime(0.833, 18 / 24, false);
  let ishaH = sunAngleTime(ishaAngle, 20 / 24, false);

  const toLocalDate = (solarHour: number) => {
    const localH = fixHour(solarHour + tzOffsetHours - lng / 15);
    const hrs = Math.floor(localH);
    const mins = Math.floor((localH - hrs) * 60);
    const secs = Math.floor(((localH - hrs) * 60 - mins) * 60);
    const d = new Date(year, month - 1, day, hrs, mins, secs);
    return d;
  };

  return {
    fajr: toLocalDate(fajrH),
    sunrise: toLocalDate(sunriseH),
    dhuhr: toLocalDate(dhuhrH),
    asr: toLocalDate(asrH),
    maghrib: toLocalDate(maghribH),
    isha: toLocalDate(ishaH),
  };
}

export function getNextPrayer(times: PrayerTimesResult, now: Date = new Date()): {
  name: PrayerName;
  time: Date;
  remainingMs: number;
} {
  const order: { name: PrayerName; time: Date }[] = [
    { name: 'Fajr', time: times.fajr },
    { name: 'Sunrise', time: times.sunrise },
    { name: 'Dhuhr', time: times.dhuhr },
    { name: 'Asr', time: times.asr },
    { name: 'Maghrib', time: times.maghrib },
    { name: 'Isha', time: times.isha },
  ];

  for (const item of order) {
    if (item.time.getTime() > now.getTime()) {
      return {
        name: item.name,
        time: item.time,
        remainingMs: item.time.getTime() - now.getTime(),
      };
    }
  }

  // Next day Fajr
  const tomorrowFajr = new Date(times.fajr.getTime() + 24 * 60 * 60 * 1000);
  return {
    name: 'Fajr',
    time: tomorrowFajr,
    remainingMs: tomorrowFajr.getTime() - now.getTime(),
  };
}
