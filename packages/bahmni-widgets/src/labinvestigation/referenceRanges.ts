import { LabTestResult } from './models';

/** Where the sex-specific range rules are served from (clinical v2 config). */
export const LAB_REFERENCE_RANGES_URL =
  '/bahmni_config/openmrs/apps/clinical/v2/labReferenceRanges.json';

export interface RangeLimits {
  low?: number;
  high?: number;
}

export interface ReferenceRangeRule {
  /** Result name as shown in Clinical, compared ignoring case and spacing */
  test: string;
  /** Optional unit the rule is written for; the rule is skipped if it differs */
  unit?: string;
  male?: RangeLimits;
  female?: RangeLimits;
  /** Used for either sex when no sex-specific limits are given */
  all?: RangeLimits;
}

export interface ReferenceRangeRules {
  status?: string;
  approvedBy?: string;
  /** Rules are written for adults: younger patients keep the default range */
  appliesFromAgeYears?: number;
  ranges: ReferenceRangeRule[];
}

export interface ReferencePatientContext {
  gender?: string | null;
  birthDate?: string | null;
}

export const referenceRangeRulesSchema = {
  type: 'object',
  required: ['ranges'],
  properties: {
    status: { type: 'string' },
    approvedBy: { type: 'string' },
    appliesFromAgeYears: { type: 'number', minimum: 0 },
    ranges: {
      type: 'array',
      items: {
        type: 'object',
        required: ['test'],
        properties: {
          test: { type: 'string' },
          unit: { type: 'string' },
          male: { $ref: '#/$defs/limits' },
          female: { $ref: '#/$defs/limits' },
          all: { $ref: '#/$defs/limits' },
        },
      },
    },
  },
  $defs: {
    limits: {
      type: 'object',
      properties: {
        low: { type: 'number' },
        high: { type: 'number' },
      },
    },
  },
};

const normalise = (text: string): string =>
  text.toLowerCase().replace(/\s+/g, ' ').trim();

const normaliseUnit = (unit: string): string =>
  normalise(unit).replace(/[µμ]/g, 'u');

export const calculateAgeInYears = (
  birthDate: string | null | undefined,
  today: Date = new Date(),
): number | undefined => {
  if (!birthDate) return undefined;
  const birth = new Date(birthDate);
  if (Number.isNaN(birth.getTime())) return undefined;
  let years = today.getFullYear() - birth.getFullYear();
  const hadBirthday =
    today.getMonth() > birth.getMonth() ||
    (today.getMonth() === birth.getMonth() &&
      today.getDate() >= birth.getDate());
  if (!hadBirthday) years -= 1;
  return years;
};

type Sex = 'male' | 'female' | undefined;

const toSex = (gender: string | null | undefined): Sex => {
  const value = gender?.trim().toLowerCase();
  if (value === 'male' || value === 'm') return 'male';
  if (value === 'female' || value === 'f') return 'female';
  return undefined;
};

export const formatRange = ({ low, high }: RangeLimits): string => {
  if (low !== undefined && high !== undefined) return `${low} - ${high}`;
  if (low !== undefined) return `> ${low}`;
  if (high !== undefined) return `< ${high}`;
  return '';
};

/** "L" below the low limit, "H" above the high limit, otherwise undefined */
export const flagFromLimits = (
  value: number,
  { low, high }: RangeLimits,
): 'L' | 'H' | undefined => {
  if (low !== undefined && value < low) return 'L';
  if (high !== undefined && value > high) return 'H';
  return undefined;
};

/**
 * Picks the limits for one result, or undefined when the default range from
 * the lab system should be kept (no rule, unit differs, patient is younger
 * than the rules are written for, or the sex is unknown and the rule has no
 * range for everybody).
 */
export const resolveReferenceLimits = (
  result: Pick<LabTestResult, 'TestName' | 'unit'>,
  rules: ReferenceRangeRules,
  patient: ReferencePatientContext,
  today: Date = new Date(),
): RangeLimits | undefined => {
  const rule = rules.ranges.find(
    (r) => normalise(r.test) === normalise(result.TestName ?? ''),
  );
  if (!rule) return undefined;

  if (rule.unit && result.unit) {
    if (normaliseUnit(rule.unit) !== normaliseUnit(result.unit)) {
      return undefined;
    }
  }

  if (rules.appliesFromAgeYears !== undefined) {
    const age = calculateAgeInYears(patient.birthDate, today);
    if (age === undefined || age < rules.appliesFromAgeYears) return undefined;
  }

  const sex = toSex(patient.gender);
  const limits = (sex ? rule[sex] : undefined) ?? rule.all;
  if (!limits || (limits.low === undefined && limits.high === undefined)) {
    return undefined;
  }
  return limits;
};

// Codes sent by a lab that must never be replaced by our own comparison
const LAB_SUPPLIED_CODES = ['A', 'N', 'HH', 'LL'];

/**
 * Replaces the reference range and the Low/High flag of numeric results with
 * the sex-specific rules. Non-numeric results and results without a matching
 * rule are returned unchanged.
 */
export const applyReferenceRangeRules = (
  results: LabTestResult[],
  rules: ReferenceRangeRules | null | undefined,
  patient: ReferencePatientContext | null | undefined,
  today: Date = new Date(),
): LabTestResult[] => {
  if (!rules || !patient) return results;

  return results.map((result) => {
    const value = Number(result.value);
    if (result.value === '' || Number.isNaN(value)) return result;

    const limits = resolveReferenceLimits(result, rules, patient, today);
    if (!limits) return result;

    const keepsLabCode =
      result.interpretation !== undefined &&
      LAB_SUPPLIED_CODES.includes(result.interpretation);

    return {
      ...result,
      referenceRange: formatRange(limits),
      interpretation: keepsLabCode
        ? result.interpretation
        : flagFromLimits(value, limits),
    };
  });
};
