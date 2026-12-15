import { BAHMNI_APP_BASE_PATH } from '@bahmni/services';
import { buildSearchPageHref, getSearchConfigUrl } from '../searchConfig';

describe('searchConfig', () => {
  it('uses the radiology search config for RADIOLOGY', () => {
    expect(getSearchConfigUrl('RADIOLOGY')).toContain('search-radiology.json');
  });

  it('uses the patient document search config for Patient Document', () => {
    expect(getSearchConfigUrl('Patient Document')).toContain(
      'search-patient-document.json',
    );
  });

  it('falls back to the patient document config for unknown or missing types', () => {
    expect(getSearchConfigUrl('SOMETHING_ELSE')).toContain(
      'search-patient-document.json',
    );
    expect(getSearchConfigUrl(null)).toContain('search-patient-document.json');
  });

  it('builds the search page link with encoded parameters', () => {
    expect(
      buildSearchPageHref({
        encounterType: 'Patient Document',
        topLevelConcept: 'Patient Document',
        defaultOption: 'Patient file',
      }),
    ).toBe(
      `${BAHMNI_APP_BASE_PATH}/patient-documents/?encounterType=Patient%20Document&topLevelConcept=Patient%20Document&defaultOption=Patient%20file`,
    );
  });

  it('builds the bare search page link when there are no parameters', () => {
    expect(
      buildSearchPageHref({
        encounterType: null,
        topLevelConcept: null,
        defaultOption: null,
      }),
    ).toBe(`${BAHMNI_APP_BASE_PATH}/patient-documents/`);
  });
});
