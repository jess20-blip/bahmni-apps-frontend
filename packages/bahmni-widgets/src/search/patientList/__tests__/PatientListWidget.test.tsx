import { get, getUserLoginLocation } from '@bahmni/services';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { useActivePractitioner } from '../../../activePractitioner';
import PatientListWidget from '../PatientListWidget';

jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  get: jest.fn(),
  getUserLoginLocation: jest.fn(),
}));
jest.mock('../../../activePractitioner');

const rows = [
  {
    name: 'DANIEL YEE ',
    identifier: 'VN000002',
    extraIdentifierVal: '070815100215',
    uuid: 'patient-uuid-1',
  },
];

const renderWidget = (queryName: string) => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <PatientListWidget extensionParams={{ queryName }} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

describe('PatientListWidget', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (getUserLoginLocation as jest.Mock).mockReturnValue({ uuid: 'loc-1' });
    (useActivePractitioner as jest.Mock).mockReturnValue({
      practitioner: { uuid: 'prov-1' },
    });
  });

  it('lists patients from the configured query with the login location', async () => {
    (get as jest.Mock).mockResolvedValue(rows);
    renderWidget('emrapi.sqlSearch.activePatients');

    expect(await screen.findByText('DANIEL YEE')).toBeInTheDocument();
    expect(screen.getByText('VN000002')).toBeInTheDocument();
    const url = (get as jest.Mock).mock.calls[0][0] as string;
    expect(url).toContain('q=emrapi.sqlSearch.activePatients');
    expect(url).toContain('location_uuid=loc-1');
    expect(url).not.toContain('provider_uuid');
  });

  it('adds the provider for ByProvider queries', async () => {
    (get as jest.Mock).mockResolvedValue(rows);
    renderWidget('emrapi.sqlSearch.activePatientsByProvider');

    await waitFor(() => expect(get).toHaveBeenCalled());
    expect((get as jest.Mock).mock.calls[0][0]).toContain(
      'provider_uuid=prov-1',
    );
  });

  it('shows an empty message when there are no patients', async () => {
    (get as jest.Mock).mockResolvedValue([]);
    renderWidget('emrapi.sqlSearch.activePatients');

    expect(await screen.findByTestId('patient-list-empty')).toBeInTheDocument();
  });

  it('does not call the API without a query name', () => {
    renderWidget('');
    expect(get).not.toHaveBeenCalled();
    expect(screen.getByTestId('patient-list-no-query')).toBeInTheDocument();
  });
});
