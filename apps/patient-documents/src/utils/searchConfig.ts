import { BAHMNI_APP_BASE_PATH } from '@bahmni/services';

const SEARCH_CONFIG_BASE_URL = '/bahmni_config/openmrs/apps/documentUpload/v2';
const DEFAULT_ENCOUNTER_TYPE = 'Patient Document';

const SEARCH_CONFIG_URLS = new Map<string, string>([
  [
    'Patient Document',
    `${SEARCH_CONFIG_BASE_URL}/search-patient-document.json`,
  ],
  ['RADIOLOGY', `${SEARCH_CONFIG_BASE_URL}/search-radiology.json`],
]);

export const getSearchConfigUrl = (encounterType: string | null): string =>
  SEARCH_CONFIG_URLS.get(encounterType ?? '') ??
  (SEARCH_CONFIG_URLS.get(DEFAULT_ENCOUNTER_TYPE) as string);

export interface SearchPageParams {
  encounterType: string | null;
  topLevelConcept: string | null;
  defaultOption: string | null;
}

export const buildSearchPageHref = (params: SearchPageParams): string => {
  const query: string[] = [];
  if (params.encounterType)
    query.push(`encounterType=${encodeURIComponent(params.encounterType)}`);
  if (params.topLevelConcept)
    query.push(`topLevelConcept=${encodeURIComponent(params.topLevelConcept)}`);
  if (params.defaultOption)
    query.push(`defaultOption=${encodeURIComponent(params.defaultOption)}`);
  const suffix = query.length > 0 ? `?${query.join('&')}` : '';
  return `${BAHMNI_APP_BASE_PATH}/patient-documents/${suffix}`;
};
