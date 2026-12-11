import {
  CodeSnippetSkeleton,
  InlineNotification,
  Search,
} from '@bahmni/design-system';
import { useTranslation } from '@bahmni/services';
import { useMemo, useState } from 'react';
import { SearchWidgetProps } from '../models';
import PatientCard from './PatientCard';
import styles from './styles/PatientListWidget.module.scss';
import { usePatientList } from './usePatientList';

/**
 * Patient list for one of the bahmnicore SQL searches. The query is chosen
 * with `extensionParams.queryName`, so one widget serves the Active,
 * My Patients and Location Patients tabs. Shows a card per patient and a
 * box that filters by name or ID.
 */
const PatientListWidget = ({ extensionParams }: SearchWidgetProps) => {
  const { t } = useTranslation();
  const queryName = extensionParams?.queryName ?? '';
  const { data, isLoading, isError } = usePatientList(queryName);
  const [filter, setFilter] = useState('');

  const rows = useMemo(() => {
    const term = filter.trim().toLowerCase();
    const all = data ?? [];
    if (!term) return all;
    return all.filter((row) =>
      [row.name, row.identifier, row.extraIdentifierVal]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term)),
    );
  }, [data, filter]);

  if (!queryName) {
    return (
      <p className={styles.message} data-testid="patient-list-no-query">
        {t('EXTENSION_WIDGET_NOT_REGISTERED')}
      </p>
    );
  }
  if (isLoading)
    return <CodeSnippetSkeleton type="multi" className={styles.loading} />;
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
  if ((data ?? []).length === 0) {
    return (
      <p className={styles.message} data-testid="patient-list-empty">
        {t('PATIENT_LIST_EMPTY', { defaultValue: 'No patients in this list' })}
      </p>
    );
  }

  return (
    <div>
      <div className={styles.filter}>
        <Search
          size="lg"
          labelText={t('PATIENT_LIST_FILTER', {
            defaultValue: 'Filter by name or ID',
          })}
          placeholder={t('PATIENT_LIST_FILTER', {
            defaultValue: 'Filter by name or ID',
          })}
          closeButtonLabelText={t('PATIENT_LIST_FILTER_CLEAR', {
            defaultValue: 'Clear',
          })}
          value={filter}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
            setFilter(e.target.value)
          }
          testId="patient-list-filter"
        />
      </div>
      {rows.length === 0 ? (
        <p className={styles.message} data-testid="patient-list-no-match">
          {t('PATIENT_LIST_NO_MATCH', {
            defaultValue: 'No patients match your filter',
          })}
        </p>
      ) : (
        <div className={styles.grid} data-testid="patient-list-grid">
          {rows.map((row) => (
            <PatientCard key={row.uuid} row={row} />
          ))}
        </div>
      )}
    </div>
  );
};

export default PatientListWidget;
