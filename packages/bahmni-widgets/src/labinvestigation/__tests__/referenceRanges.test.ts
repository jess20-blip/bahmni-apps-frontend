import { LabTestResult } from '../models';
import {
  applyReferenceRangeRules,
  calculateAgeInYears,
  formatRange,
  referenceRangeRulesSchema,
  resolveReferenceLimits,
  ReferenceRangeRules,
} from '../referenceRanges';

const TODAY = new Date('2026-12-14T10:00:00Z');

const rules: ReferenceRangeRules = {
  appliesFromAgeYears: 18,
  ranges: [
    {
      test: 'Haemoglobin',
      unit: 'g/dL',
      male: { low: 13, high: 17 },
      female: { low: 12, high: 15 },
    },
    { test: 'White blood cells', unit: '10^3/uL', all: { low: 4, high: 11 } },
    { test: 'Platelets', all: { low: 150, high: 410 } },
  ],
};

const makeResult = (over: Partial<LabTestResult>): LabTestResult => ({
  status: 'final',
  TestName: 'Haemoglobin',
  value: '12.5',
  unit: 'g/dL',
  referenceRange: '10.4 - 17.8',
  reportedOn: '',
  actions: '',
  ...over,
});

const man = { gender: 'male', birthDate: '2007-08-15' };
const woman = { gender: 'female', birthDate: '1990-01-01' };

describe('calculateAgeInYears', () => {
  it('counts completed years', () => {
    expect(calculateAgeInYears('2007-08-15', TODAY)).toBe(19);
    expect(calculateAgeInYears('2007-12-15', TODAY)).toBe(18);
    expect(calculateAgeInYears('2008-12-14', TODAY)).toBe(18);
    expect(calculateAgeInYears('2008-12-15', TODAY)).toBe(17);
  });

  it('returns undefined for missing or invalid dates', () => {
    expect(calculateAgeInYears(null, TODAY)).toBeUndefined();
    expect(calculateAgeInYears('not a date', TODAY)).toBeUndefined();
  });
});

describe('formatRange', () => {
  it('formats both, only low and only high', () => {
    expect(formatRange({ low: 13, high: 17 })).toBe('13 - 17');
    expect(formatRange({ low: 5 })).toBe('> 5');
    expect(formatRange({ high: 5 })).toBe('< 5');
  });
});

describe('resolveReferenceLimits', () => {
  it('uses the limits for the patient sex', () => {
    expect(resolveReferenceLimits(makeResult({}), rules, man, TODAY)).toEqual({
      low: 13,
      high: 17,
    });
    expect(resolveReferenceLimits(makeResult({}), rules, woman, TODAY)).toEqual(
      { low: 12, high: 15 },
    );
  });

  it('matches names ignoring case and extra spaces', () => {
    const result = makeResult({
      TestName: ' white  BLOOD cells',
      unit: '10^3/uL',
    });
    expect(resolveReferenceLimits(result, rules, man, TODAY)).toEqual({
      low: 4,
      high: 11,
    });
  });

  it('uses the all-sexes limits when the sex is unknown, and nothing when there are none', () => {
    const unknown = { gender: 'unknown', birthDate: '1990-01-01' };
    expect(
      resolveReferenceLimits(
        makeResult({ TestName: 'Platelets', unit: '10^3/mL' }),
        rules,
        unknown,
        TODAY,
      ),
    ).toEqual({ low: 150, high: 410 });
    expect(
      resolveReferenceLimits(makeResult({}), rules, unknown, TODAY),
    ).toBeUndefined();
  });

  it('keeps the default range for children, unknown age, other tests and other units', () => {
    const child = { gender: 'male', birthDate: '2015-01-01' };
    expect(
      resolveReferenceLimits(makeResult({}), rules, child, TODAY),
    ).toBeUndefined();
    expect(
      resolveReferenceLimits(
        makeResult({}),
        rules,
        { gender: 'male', birthDate: null },
        TODAY,
      ),
    ).toBeUndefined();
    expect(
      resolveReferenceLimits(
        makeResult({ TestName: 'Glucose' }),
        rules,
        man,
        TODAY,
      ),
    ).toBeUndefined();
    expect(
      resolveReferenceLimits(makeResult({ unit: 'g/L' }), rules, man, TODAY),
    ).toBeUndefined();
  });
});

describe('applyReferenceRangeRules', () => {
  it('flags the same value Low for a man and normal for a woman', () => {
    const results = [makeResult({ value: '12.5' })];
    const [forMan] = applyReferenceRangeRules(results, rules, man, TODAY);
    const [forWoman] = applyReferenceRangeRules(results, rules, woman, TODAY);

    expect(forMan.interpretation).toBe('L');
    expect(forMan.referenceRange).toBe('13 - 17');
    expect(forWoman.interpretation).toBeUndefined();
    expect(forWoman.referenceRange).toBe('12 - 15');
  });

  it('replaces an earlier Low/High flag that no longer applies', () => {
    const [result] = applyReferenceRangeRules(
      [makeResult({ value: '12.5', interpretation: 'L' })],
      rules,
      woman,
      TODAY,
    );
    expect(result.interpretation).toBeUndefined();
  });

  it('keeps a code supplied by the lab', () => {
    const [result] = applyReferenceRangeRules(
      [makeResult({ value: '5', interpretation: 'LL' })],
      rules,
      man,
      TODAY,
    );
    expect(result.interpretation).toBe('LL');
    expect(result.referenceRange).toBe('13 - 17');
  });

  it('leaves non-numeric results, missing rules and missing patient alone', () => {
    const text = makeResult({ value: 'Positive' });
    const numeric = makeResult({});
    expect(applyReferenceRangeRules([text], rules, man, TODAY)).toEqual([text]);
    expect(applyReferenceRangeRules([numeric], null, man, TODAY)).toEqual([
      numeric,
    ]);
    expect(applyReferenceRangeRules([numeric], rules, null, TODAY)).toEqual([
      numeric,
    ]);
  });
});

describe('referenceRangeRulesSchema', () => {
  it('requires a ranges list', () => {
    expect(referenceRangeRulesSchema.required).toContain('ranges');
  });
});
