import type { RunningShoe } from './types';

export interface BeginnerPaceSummary {
  paceLabel: string;
  distanceLabel: string;
  activityLabel: string;
  shortLine: string;
}

const LIGHT_OR_BRIGHT_START =
  /^(white|putih|cream|volt|pink|yellow|sunrise|glacier|ice|mist|arctic|pale|tangerine|crimson|cobalt|acid|solar|electric|coral|sky|flash|safety|light|off[\s-]*white|stone|beige|red|green|blue|orange|purple|maroon|emerald|forest|royal|turquoise|teal|gold|silver|terra|olive)/i;

const DARK_COLOR_WORD =
  /\b(all black|triple black|full black|core black|black|hitam|charcoal|obsidian|anthracite|eclipse|graphite|onyx|stealth|ink|dark grey|dark slate|midnight)\b/i;

export function isDarkColorway(shoe: RunningShoe): boolean {
  if (typeof shoe.isDarkPhoto === 'boolean') {
    return shoe.isDarkPhoto;
  }

  const lbl = shoe.colorway.label.toLowerCase();
  if (LIGHT_OR_BRIGHT_START.test(lbl)) {
    return false;
  }

  const hex = shoe.colorway.primary.replace('#', '');
  let neutralDarkHex = false;
  if (/^[0-9a-f]{6}$/i.test(hex)) {
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    neutralDarkHex = Math.max(r, g, b) <= 55 && Math.max(r, g, b) - Math.min(r, g, b) <= 25;
  }

  return neutralDarkHex || DARK_COLOR_WORD.test(lbl);
}

export function isStandingGymFriendly(shoe: RunningShoe): boolean {
  return (
    shoe.terrain.includes('road') &&
    shoe.plate === 'none' &&
    !shoe.useCases.includes('race') &&
    (shoe.useCases.includes('daily') || shoe.useCases.includes('recovery')) &&
    shoe.stackHeelMm >= 28 &&
    shoe.stackHeelMm <= 42
  );
}

export function getBeginnerPaceSummary(shoe: RunningShoe): BeginnerPaceSummary {
  const isTrailOnly = shoe.terrain.includes('trail') && !shoe.terrain.includes('road');

  let paceLabel: string;
  if (isTrailOnly) {
    paceLabel = 'Pace trail santai – menanjak';
  } else if (shoe.plate === 'carbon' && shoe.useCases.includes('race')) {
    paceLabel = 'Pace cepat < 5:30/km (Race)';
  } else if (
    shoe.useCases.includes('tempo') &&
    !shoe.useCases.includes('recovery') &&
    (shoe.plate !== 'none' || shoe.weightGrams <= 235)
  ) {
    paceLabel = 'Pace 4:30 – 6:30/km';
  } else if (
    shoe.useCases.includes('recovery') ||
    (shoe.cushioning === 'plush' && shoe.plate === 'none')
  ) {
    paceLabel = 'Pace santai 6:30 – 10:00/km';
  } else {
    paceLabel = 'Pace harian 5:30 – 9:00/km';
  }

  let distanceLabel: string;
  if (isTrailOnly) {
    distanceLabel = shoe.stackHeelMm >= 34 ? 'Trail 10K – 30K+' : 'Trail 5K – 15K';
  } else if (shoe.useCases.includes('race') && shoe.stackHeelMm >= 35) {
    distanceLabel = '10K – Full Marathon';
  } else if (shoe.stackHeelMm >= 35) {
    distanceLabel = '5K – Half / Long Run';
  } else if (shoe.stackHeelMm >= 31) {
    distanceLabel = '5K – 15K';
  } else {
    distanceLabel = '3K – 10K & Treadmill';
  }

  let activityLabel: string;
  if (isStandingGymFriendly(shoe)) {
    if (shoe.cushioning === 'plush' && shoe.stackHeelMm >= 35) {
      activityLabel = 'Nyaman berdiri lama & jalan jauh';
    } else if (shoe.stackHeelMm <= 33) {
      activityLabel = 'Aman buat gym, kuliah & jalan';
    } else {
      activityLabel = 'Aman buat jalan jauh & harian';
    }
  } else if (shoe.terrain.includes('trail')) {
    activityLabel = 'Jalur tanah, bukit & alam';
  } else if (shoe.plate === 'carbon') {
    activityLabel = 'Fokus sesi cepat & lomba';
  } else {
    activityLabel = 'Fokus latihan lari';
  }

  return {
    paceLabel,
    distanceLabel,
    activityLabel,
    shortLine: `${paceLabel} · ${activityLabel}`,
  };
}
