import {
  getConfig,
  getFormattedPatientById,
  FormattedPatientData,
} from '@bahmni/services';
import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import {
  LAB_REFERENCE_RANGES_URL,
  ReferencePatientContext,
  ReferenceRangeRules,
  referenceRangeRulesSchema,
} from './referenceRanges';

export interface ReferenceRangeContext {
  rules: ReferenceRangeRules;
  patient: ReferencePatientContext;
}

/**
 * Loads the optional sex-specific range rules and the patient's sex and age.
 * Returns undefined while loading, when no rules file is configured, or when
 * anything fails, so the lab results then simply keep their default ranges.
 */
export const useReferenceRanges = (
  patientUUID: string | null,
): ReferenceRangeContext | undefined => {
  const { data: rules } = useQuery<ReferenceRangeRules | null>({
    queryKey: ['labReferenceRangeRules'],
    queryFn: async () => {
      try {
        return await getConfig<ReferenceRangeRules>(
          LAB_REFERENCE_RANGES_URL,
          referenceRangeRulesSchema,
        );
      } catch {
        return null;
      }
    },
    staleTime: Infinity,
    retry: false,
  });

  const { data: patient } = useQuery<FormattedPatientData | null>({
    queryKey: ['labReferencePatient', patientUUID],
    queryFn: async () => {
      try {
        return await getFormattedPatientById(patientUUID as string);
      } catch {
        return null;
      }
    },
    enabled: !!patientUUID && !!rules,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  return useMemo(
    () =>
      rules && patient
        ? {
            rules,
            patient: { gender: patient.gender, birthDate: patient.birthDate },
          }
        : undefined,
    [rules, patient],
  );
};
