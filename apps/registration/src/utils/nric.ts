export interface NricInfo {
  dateOfBirth: Date;
  genderCode: 'M' | 'F';
}

/** Keeps digits only and caps at 12, so "900101-14-5678" becomes "900101145678". */
export const sanitizeNric = (value: string): string =>
  value.replace(/\D/g, '').slice(0, 12);

/**
 * Reads a Malaysian NRIC / MyKad number (12 digits, YYMMDD-PB-###G).
 * Century: 20YY unless that date is in the future, otherwise 19YY.
 * Gender: odd last digit = male, even = female.
 */
export const parseNric = (
  value: string,
  today: Date = new Date(),
): NricInfo | null => {
  if (!/^\d{12}$/.test(value)) return null;
  const yy = Number(value.slice(0, 2));
  const month = Number(value.slice(2, 4));
  const day = Number(value.slice(4, 6));
  if (month < 1 || month > 12) return null;

  const isReal = (d: Date, year: number) =>
    d.getFullYear() === year &&
    d.getMonth() === month - 1 &&
    d.getDate() === day;

  let year = 2000 + yy;
  let dob = new Date(year, month - 1, day);
  if (!isReal(dob, year) || dob > today) {
    year = 1900 + yy;
    dob = new Date(year, month - 1, day);
    if (!isReal(dob, year)) return null;
  }
  if (dob > today) return null;

  const lastDigit = Number(value.slice(11));
  return { dateOfBirth: dob, genderCode: lastDigit % 2 === 1 ? 'M' : 'F' };
};
