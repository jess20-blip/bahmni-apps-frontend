import { ClickableTile, Icon, ICON_SIZE } from '@bahmni/design-system';
import {
  formatDateTime,
  get,
  OPENMRS_REST_V1,
  useTranslation,
} from '@bahmni/services';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { PatientListRow } from './models';
import styles from './styles/PatientListWidget.module.scss';

interface VisitSummary {
  startDatetime: string;
  visitType?: { display: string };
}

const PatientCard = ({ row }: { row: PatientListRow }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const url = `/clinical/${row.uuid}`;

  const { data: visit } = useQuery({
    queryKey: ['patientListVisit', row.activeVisitUuid],
    enabled: !!row.activeVisitUuid,
    queryFn: () =>
      get<VisitSummary>(
        `${OPENMRS_REST_V1}/visit/${row.activeVisitUuid}?v=custom:(startDatetime,visitType:(display))`,
      ),
  });

  const visitLine = visit
    ? [
        visit.visitType?.display,
        formatDateTime(visit.startDatetime, t, true).formattedResult,
      ]
        .filter(Boolean)
        .join(' · ')
    : null;

  return (
    <ClickableTile
      href={`/app${url}`}
      className={styles.card}
      testId={`patient-list-row-${row.uuid}`}
      onClick={(e: React.MouseEvent) => {
        e.preventDefault();
        navigate(url);
      }}
    >
      <div className={styles.avatar}>
        <Icon
          id={`patient-avatar-${row.uuid}`}
          name="fa-user"
          size={ICON_SIZE.LG}
          ariaLabel={t('PATIENT_LIST_AVATAR', { defaultValue: 'Patient' })}
        />
      </div>
      <div className={styles.details}>
        <div className={styles.name}>{row.name.trim()}</div>
        <div className={styles.meta}>{row.identifier}</div>
        {row.extraIdentifierVal && (
          <div className={styles.meta}>{row.extraIdentifierVal}</div>
        )}
        {visitLine && <div className={styles.visit}>{visitLine}</div>}
      </div>
    </ClickableTile>
  );
};

export default PatientCard;
