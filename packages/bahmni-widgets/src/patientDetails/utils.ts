import {
  FormattedPatientData,
  formatDateTime,
  getFormattedAge,
} from '@bahmni/services';
import { PatientDetailsViewModel } from './models';

// Identity documents are confidential: never print them in the patient banner.
const HIDDEN_IDENTIFIER_TYPES = /nric|mykad|passport/i;

function formatPatientIdentifiers(
  identifiers: Map<string, string | null>,
): string {
  if (!identifiers.size) return '';
  const joined = Array.from(identifiers.entries())
    .filter(
      ([type, value]) =>
        !HIDDEN_IDENTIFIER_TYPES.test(type) && value != null && value !== '',
    )
    .map(([, value]) => value)
    .join(' | ');
  return joined || '';
}

function formatAgeDetails(
  birthDate: string | null,
  t: (key: string) => string,
): string {
  if (!birthDate) return '';
  const age = getFormattedAge(birthDate, t);
  const date = formatDateTime(birthDate, t).formattedResult;
  return [age, date].filter(Boolean).join(' | ') || '';
}

export function createPatientDetailsViewModel(
  patient: FormattedPatientData,
  t: (key: string) => string,
): PatientDetailsViewModel {
  return {
    fullName: patient.fullName ?? '',
    gender: patient.gender ?? '',
    formattedIdentifiers: formatPatientIdentifiers(patient.identifiers),
    ageDetails: formatAgeDetails(patient.birthDate, t),
  };
}
