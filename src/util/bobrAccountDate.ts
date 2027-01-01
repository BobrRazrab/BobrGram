type RegistrationPoint = {
  id: bigint;
  year: number;
  month: number;
};

// Approximate Telegram user-id milestones. Months are 1-based here.
const REGISTRATION_POINTS: readonly RegistrationPoint[] = [
  { id: 1_000_000n, year: 2013, month: 8 },
  { id: 100_000_000n, year: 2015, month: 7 },
  { id: 300_000_000n, year: 2016, month: 12 },
  { id: 500_000_000n, year: 2018, month: 1 },
  { id: 800_000_000n, year: 2019, month: 3 },
  { id: 1_100_000_000n, year: 2020, month: 4 },
  { id: 1_700_000_000n, year: 2021, month: 3 },
  { id: 5_000_000_000n, year: 2021, month: 12 },
  { id: 5_800_000_000n, year: 2023, month: 1 },
  { id: 6_600_000_000n, year: 2024, month: 1 },
  { id: 7_400_000_000n, year: 2025, month: 1 },
  { id: 8_200_000_000n, year: 2026, month: 1 },
];

function getMonthIndex(point: RegistrationPoint) {
  return point.year * 12 + point.month - 1;
}

function formatMonthIndex(monthIndex: number) {
  const year = Math.floor(monthIndex / 12);
  const month = monthIndex % 12 + 1;
  return `${String(month).padStart(2, '0')}.${year}`;
}

/**
 * Returns an approximate registration month as MM.YYYY using linear interpolation.
 * Values outside the known range are clamped to the nearest milestone.
 */
export function getBobrRegistrationDate(userId: string | number | bigint): string | undefined {
  let id: bigint;
  try {
    id = BigInt(userId);
  } catch {
    return undefined;
  }

  if (id <= 0n) return undefined;

  const first = REGISTRATION_POINTS[0];
  const last = REGISTRATION_POINTS[REGISTRATION_POINTS.length - 1];
  if (id <= first.id) return formatMonthIndex(getMonthIndex(first));
  if (id >= last.id) return formatMonthIndex(getMonthIndex(last));

  let lower = first;
  let upper = REGISTRATION_POINTS[1];
  for (let index = 1; index < REGISTRATION_POINTS.length; index += 1) {
    const point = REGISTRATION_POINTS[index];
    if (id <= point.id) {
      lower = REGISTRATION_POINTS[index - 1];
      upper = point;
      break;
    }
  }

  const lowerMonthIndex = getMonthIndex(lower);
  const upperMonthIndex = getMonthIndex(upper);
  const ratio = Number(id - lower.id) / Number(upper.id - lower.id);
  const interpolatedMonthIndex = Math.round(
    lowerMonthIndex + (upperMonthIndex - lowerMonthIndex) * ratio,
  );

  return formatMonthIndex(interpolatedMonthIndex);
}
