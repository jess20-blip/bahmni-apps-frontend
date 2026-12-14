import {
  Tag,
  TooltipIcon,
  SortableDataTable,
  Link,
  Modal,
} from '@bahmni/design-system';
import { useTranslation, getDiagnosticReportBundle } from '@bahmni/services';
import { useQuery } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import AttachmentViewer from './AttachmentViewer';
import { FormattedLabInvestigations, LabInvestigationPriority } from './models';
import { applyReferenceRangeRules } from './referenceRanges';
import styles from './styles/LabInvestigation.module.scss';
import type { ReferenceRangeContext } from './useReferenceRanges';
import { mapDiagnosticReportBundleToTestResults } from './utils';

// FHIR interpretation codes treated as abnormal: A, H/HH (high), L/LL (low)
const ABNORMAL_CODES = ['A', 'H', 'HH', 'L', 'LL'];

const getFlagLabel = (
  code: string | undefined,
  t: (key: string, options?: { defaultValue?: string }) => string,
): string | undefined => {
  if (code === 'H' || code === 'HH') {
    return `\u25B2 ${t('LAB_TEST_FLAG_HIGH', { defaultValue: 'High' })}`;
  }
  if (code === 'L' || code === 'LL') {
    return `\u25BC ${t('LAB_TEST_FLAG_LOW', { defaultValue: 'Low' })}`;
  }
  return undefined;
};

interface LabInvestigationItemProps {
  test: FormattedLabInvestigations;
  isOpen: boolean;
  hasProcessedReport: boolean;
  /** Optional sex-specific range rules and the patient they apply to */
  referenceContext?: ReferenceRangeContext;
}
const LabInvestigationItem: React.FC<LabInvestigationItemProps> = ({
  test,
  isOpen,
  hasProcessedReport,
  referenceContext,
}) => {
  const { t } = useTranslation();
  const [isAttachmentsModalOpen, setIsAttachmentsModalOpen] = useState(false);

  const reportIds = test.reportIds ?? [];
  const {
    data: diagnosticReportBundles,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ['diagnosticReportBundles', reportIds],
    queryFn: async () => {
      const bundles = await Promise.all(
        reportIds.map((reportId) => getDiagnosticReportBundle(reportId)),
      );
      return bundles;
    },
    enabled: isOpen && hasProcessedReport && reportIds.length > 0,
  });

  const testResults = useMemo(() => {
    if (!diagnosticReportBundles || diagnosticReportBundles.length === 0) {
      return undefined;
    }
    const allResults = diagnosticReportBundles.flatMap(
      (bundle) => mapDiagnosticReportBundleToTestResults(bundle, t) ?? [],
    );
    return applyReferenceRangeRules(
      allResults,
      referenceContext?.rules,
      referenceContext?.patient,
    );
  }, [diagnosticReportBundles, t, referenceContext]);

  const hasResults = Array.isArray(testResults) && testResults.length > 0;

  const tableRows = useMemo(() => {
    if (!hasResults || !testResults) return [];
    return testResults.map((result, index) => ({
      id: `${test.id}-${index}`,
      testName: result.TestName,
      value: result.value,
      unit: result.unit,
      referenceRange: result.referenceRange,
      reportedOn: result.reportedOn,
      status: result.status,
      interpretation: result.interpretation,
    }));
  }, [hasResults, testResults, test.id]);

  const tableHeaders = useMemo(
    () => [
      { key: 'testName', header: t('LAB_TEST_NAME') },
      { key: 'result', header: t('LAB_TEST_RESULT') },
      { key: 'referenceRange', header: t('LAB_TEST_REFERENCE_RANGE') },
      { key: 'reportedOn', header: t('LAB_TEST_REPORTED_ON') },
    ],
    [t],
  );

  const renderCell = (row: (typeof tableRows)[0], cellId: string) => {
    const isAbnormal = ABNORMAL_CODES.includes(row.interpretation ?? '');
    const flagLabel = getFlagLabel(row.interpretation, t);

    switch (cellId) {
      case 'testName':
        return <span className={styles.testName}>{row.testName ?? '--'}</span>;
      case 'result':
        return row.value ? (
          <div className={isAbnormal ? styles.abnormalResult : styles.result}>
            <span>{row.value}</span>
            {row.unit && <span> {row.unit}</span>}
            {flagLabel && (
              <span
                className={styles.abnormalFlag}
                data-testid={`lab-result-flag-${row.interpretation}`}
              >
                {flagLabel}
              </span>
            )}
          </div>
        ) : (
          '--'
        );
      case 'referenceRange':
        return row.referenceRange ?? '--';
      case 'reportedOn':
        return row.reportedOn ?? '--';
      default:
        return undefined;
    }
  };

  const renderTestResults = () => {
    if (!isOpen) return null;

    if (!hasProcessedReport) {
      return (
        <div className={styles.testResultsPending}>
          {t('LAB_TEST_RESULTS_PENDING') + ' ....'}
        </div>
      );
    }

    return (
      <SortableDataTable
        headers={tableHeaders}
        rows={tableRows}
        loading={isLoading}
        errorStateMessage={isError ? t('LAB_TEST_ERROR_LOADING') : undefined}
        ariaLabel={`${test.testName} results`}
        dataTestId={`lab-test-results-table-${test.testName}`}
        renderCell={renderCell}
        className={styles.labTestResultsTable}
      />
    );
  };

  const hasAttachments = test.attachments && test.attachments.length > 0;

  const viewAttachmentText =
    test.attachments &&
    t('LAB_TEST_VIEW_ATTACHMENT', { count: test.attachments.length });

  return (
    <div className={styles.labTest}>
      <div className={styles.labTestHeader}>
        <div className={styles.labTestInfo}>
          <span>{test.testName}</span>
          {test.testType === 'Panel' && (
            <span className={styles.testDetails}>
              {t(`LAB_TEST_${test.testType.toUpperCase()}`)}
            </span>
          )}
          {hasAttachments && (
            <Link
              onClick={() => setIsAttachmentsModalOpen(true)}
              className={styles.viewAttachmentsLink}
            >
              {viewAttachmentText}
            </Link>
          )}
          {test.note && (
            <TooltipIcon
              iconName="fa-file-lines"
              content={test.note}
              ariaLabel={test.note}
            />
          )}
          {test.priority === LabInvestigationPriority.stat && (
            <Tag type="red" data-testid={`lab-test-priority-${test.priority}`}>
              {t(`LAB_TEST_${test.priority.toUpperCase()}`)}
            </Tag>
          )}
        </div>
        <span className={styles.testDetails}>
          {t('LAB_TEST_ORDERED_BY')}: {test.orderedBy}
        </span>
      </div>
      {renderTestResults()}

      {hasAttachments && isAttachmentsModalOpen && (
        <Modal
          open={isAttachmentsModalOpen}
          onRequestClose={() => setIsAttachmentsModalOpen(false)}
          passiveModal
          modalHeading={viewAttachmentText}
          testId="attachments-modal"
          size="lg"
          id="modalIdForActionAreaLayout"
          portalId={'main-display-area'}
        >
          <Modal.Body>
            <div className={styles.attachmentsContainer}>
              {test.attachments.map((attachment, index) => (
                <AttachmentViewer
                  key={attachment.id || index}
                  attachment={attachment}
                  index={index + 1}
                  totalCount={test.attachments!.length}
                />
              ))}
            </div>
          </Modal.Body>
        </Modal>
      )}
    </div>
  );
};

export default LabInvestigationItem;
