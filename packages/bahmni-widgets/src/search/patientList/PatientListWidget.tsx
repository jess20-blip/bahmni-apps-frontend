import {
  CodeSnippetSkeleton,
  InlineNotification,
  Link,
} from '@bahmni/design-system';
import {
  get,
  getUserLoginLocation,
  OPENMRS_REST_V1,
  useTranslation,
} from '@bahmni/services';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { useActivePractitioner } from '../../activePractitioner';
import { SearchWidgetProps } from '../models';
import { PatientListRow } from './models';
import styles from './styles/PatientListWidget.module.scss';

const SQL_SEARCH_URL = `${OPENMRS_REST_V1}/bahmnicore/sql`;
const PROVIDER_QUERY_PATTERN = /ByProvider$/;
const REFRESH_INTERVAL_MS = 60_000;

/**
 * Lists patients from one of the bahmnicore SQL searches
 * (emrapi.sqlSearch.activePatients, ...ByProvider, ...ByLocation).
 * The query is chosen with `extensionParams.queryName`, so one widget
 * serves the Active, My Patients and Location Patients tabs.
 */
const PatientListWidget = ({ extensionParams }: SearchWidgetProps) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { practitioner } = useActivePractitioner();
  const queryName = extensionParams?.queryName ?? '';
  const needsProvider = PROVIDER_QUERY_PATTERN.test(queryName);
  const providerUuid = practitioner?.uuid;

  const { data, isLoading, isError } = useQuery({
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

  if (!queryName) {
    return (
      <p className={styles.message} data-testid="patient-list-no-query">
        {t('EXTENSION_WIDGET_NOT_REGISTERED')}
      </p>
    );
  }
  if (isLoading) return <CodeSnippetSkeleton type="multi" />;
  if (isError) {
    return (
      <InlineNotification
        kind="error"
        lowContrast
        hideCloseButton
        title={t('ERROR_DEFAULT_TITLE')}
      />
    );
  }
  const rows = data ?? [];
  if (rows.length === 0) {
    return (
      <p className={styles.message} data-testid="patient-list-empty">
        {t('PATIENT_LIST_EMPTY', { defaultValue: 'No patients in this list' })}
      </p>
    );
  }

  return (
    <table className={styles.table} data-testid="patient-list-table">
      <thead>
        <tr>
          <th>{t('PATIENT_LIST_NAME', { defaultValue: 'Name' })}</th>
          <th>{t('PATIENT_LIST_ID', { defaultValue: 'Patient ID' })}</th>
          <th>{t('PATIENT_LIST_NRIC', { defaultValue: 'NRIC / Passport' })}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => {
          const url = `/clinical/${row.uuid}`;
          return (
            <tr key={row.uuid} data-testid={`patient-list-row-${row.uuid}`}>
              <td>
                <Link
                  href={`/app${url}`}
                  onClick={(e) => {
                    e.preventDefault();
                    navigate(url);
                  }}
                >
                  {row.name.trim()}
                </Link>
              </td>
              <td>{row.identifier}</td>
              <td>{row.extraIdentifierVal ?? '-'}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
};

export default PatientListWidget;
