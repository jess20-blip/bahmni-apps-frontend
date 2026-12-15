import { Header, Icon, ICON_SIZE } from '@bahmni/design-system';
import { BAHMNI_HOME_PATH } from '@bahmni/services';
import { SearchPatient } from '@bahmni/widgets';
import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { BAHMNI_PATIENT_DOCUMENTS_NAMESPACE } from '../constants/app';
import { useDocumentUploadParams } from '../hooks/useDocumentUploadParams';
import { getSearchConfigUrl } from '../utils/searchConfig';
import styles from './styles/Index.module.scss';

export const SearchPage: React.FC = () => {
  const { t } = useTranslation(BAHMNI_PATIENT_DOCUMENTS_NAMESPACE);
  const { encounterType } = useDocumentUploadParams();
  const configUrl = getSearchConfigUrl(encounterType);

  const breadcrumbItems = useMemo(
    () => [
      {
        id: 'home',
        label: t('PATIENT_DOCUMENTS_BREADCRUMB_HOME'),
        href: BAHMNI_HOME_PATH,
      },
      {
        id: 'search',
        label: t('PATIENT_DOCUMENTS_BREADCRUMB_SEARCH'),
        isCurrentPage: true,
      },
    ],
    [t],
  );

  const globalActions = useMemo(
    () => [
      {
        id: 'user',
        label: t('PATIENT_DOCUMENTS_GLOBAL_ACTION_USER'),
        renderIcon: <Icon id="user-icon" name="fa-user" size={ICON_SIZE.LG} />,
        onClick: () => {},
      },
    ],
    [t],
  );

  return (
    <>
      <Header breadcrumbItems={breadcrumbItems} globalActions={globalActions} />
      <main className={styles.page}>
        <SearchPatient extensionParams={{ configUrl }} />
      </main>
    </>
  );
};
