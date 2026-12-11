import { get, getUserLoginLocation, OPENMRS_REST_V1 } from '@bahmni/services';
import { useQuery } from '@tanstack/react-query';
import { useActivePractitioner } from '../../activePractitioner';
import { PatientListRow } from './models';

const SQL_SEARCH_URL = `${OPENMRS_REST_V1}/bahmnicore/sql`;
const PROVIDER_QUERY_PATTERN = /ByProvider$/;
const REFRESH_INTERVAL_MS = 60_000;

/**
 * Loads one of the bahmnicore SQL patient searches
 * (emrapi.sqlSearch.activePatients, ...ByProvider, ...ByLocation).
 * The query key is shared, so a tab title and its panel use one request.
 */
export const usePatientList = (queryName: string) => {
  const { practitioner } = useActivePractitioner();
  const needsProvider = PROVIDER_QUERY_PATTERN.test(queryName);
  const providerUuid = practitioner?.uuid;

  return useQuery({
    queryKey: ['patientList', queryName, providerUuid],
    enabled: !!queryName && (!needsProvider || !!providerUuid),
    refetchInterval: REFRESH_INTERVAL_MS,
    queryFn: () => {
      const params = new URLSearchParams({
        q: queryName,
        v: 'full',
        location_uuid: getUserLoginLocation().uuid,
      });
      if (needsProvider && providerUuid) {
        params.set('provider_uuid', providerUuid);
      }
      return get<PatientListRow[]>(`${SQL_SEARCH_URL}?${params.toString()}`);
    },
  });
};
