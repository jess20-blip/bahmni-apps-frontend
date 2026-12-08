import { parseNric, sanitizeNric } from '../nric';

describe('sanitizeNric', () => {
  it('strips dashes and spaces and caps at 12 digits', () => {
    expect(sanitizeNric('900101-14-5678')).toBe('900101145678');
    expect(sanitizeNric('9001011456789999')).toBe('900101145678');
  });
});

describe('parseNric', () => {
  const today = new Date(2026, 11, 7);
  it('reads a 1990 male', () => {
    const r = parseNric('900101145677', today);
    expect(r?.genderCode).toBe('M');
    expect(r?.dateOfBirth.getFullYear()).toBe(1990);
  });
  it('reads a 2005 female', () => {
    const r = parseNric('050615101234', today);
    expect(r?.genderCode).toBe('F');
    expect(r?.dateOfBirth.getFullYear()).toBe(2005);
  });
  it('rejects impossible dates and short numbers', () => {
    expect(parseNric('901301145677', today)).toBeNull();
    expect(parseNric('900230145677', today)).toBeNull();
    expect(parseNric('90010114567', today)).toBeNull();
  });
});
