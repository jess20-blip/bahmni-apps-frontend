import { get, getUserLoginLocation } from '@bahmni/services';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { useActivePractitioner } from '../../../activePractitioner';
import PatientListTabLabel from '../PatientListTabLabel';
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
    activeVisitUuid: 'visit-uuid-1',
  },
  {
    name: 'SITI AMINAH',
    identifier: 'VN000003',
    extraIdentifierVal: null,
    uuid: 'patient-uuid-2',
    activeVisitUuid: null,
  },
];

const mockApi = (list: unknown[]) =>
  (get as jest.Mock).mockImplementation((url: string) =>
    url.includes('/visit/')
      ? Promise.resolve({
          startDatetime: '2026-12-10T15:08:00.000+0800',
          visitType: { display: 'OPD' },
        })
      : Promise.resolve(list),
  );

const wrap = (ui: React.ReactElement) => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
};

const renderWidget = (queryName: string) =>
  wrap(<PatientListWidget extensionParams={{ queryName }} />);

const listUrl = () =>
  (get as jest.Mock).mock.calls
    .map((c) => c[0] as string)
    .find((u) => u.includes('/bahmnicore/sql')) as string;

describe('PatientListWidget', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (getUserLoginLocation as jest.Mock).mockReturnValue({ uuid: 'loc-1' });
    (useActivePractitioner as jest.Mock).mockReturnValue({
      practitioner: { uuid: 'prov-1' },
    });
  });

  it('shows a card per patient using the configured query and login location', async () => {
    mockApi(rows);
    renderWidget('emrapi.sqlSearch.activePatients');

    expect(await screen.findByText('DANIEL YEE')).toBeInTheDocument();
    expect(screen.getByText('SITI AMINAH')).toBeInTheDocument();
    expect(screen.getByText('VN000002')).toBeInTheDocument();
    expect(listUrl()).toContain('q=emrapi.sqlSearch.activePatients');
    expect(listUrl()).toContain('location_uuid=loc-1');
    expect(listUrl()).not.toContain('provider_uuid');
  });

  it('shows the visit type and start for patients with an active visit', async () => {
    mockApi(rows);
    renderWidget('emrapi.sqlSearch.activePatients');

    expect(await screen.findByText(/^OPD · /)).toBeInTheDocument();
    const visitCalls = (get as jest.Mock).mock.calls.filter((c) =>
      (c[0] as string).includes('/visit/visit-uuid-1'),
    );
    expect(visitCalls).toHaveLength(1);
  });

  it('filters the cards by name or ID', async () => {
    mockApi(rows);
    renderWidget('emrapi.sqlSearch.activePatients');
    await screen.findByText('DANIEL YEE');

    const input = screen.getByRole('searchbox');
    fireEvent.change(input, { target: { value: 'vn000003' } });
    expect(screen.queryByText('DANIEL YEE')).not.toBeInTheDocument();
    expect(screen.getByText('SITI AMINAH')).toBeInTheDocument();

    fireEvent.change(input, { target: { value: 'zzz' } });
    expect(screen.getByTestId('patient-list-no-match')).toBeInTheDocument();
  });

  it('adds the provider for ByProvider queries', async () => {
    mockApi(rows);
    renderWidget('emrapi.sqlSearch.activePatientsByProvider');

    await waitFor(() => expect(get).toHaveBeenCalled());
    expect(listUrl()).toContain('provider_uuid=prov-1');
  });

  it('shows an empty message when there are no patients', async () => {
    mockApi([]);
    renderWidget('emrapi.sqlSearch.activePatients');

    expect(await screen.findByTestId('patient-list-empty')).toBeInTheDocument();
  });

  it('does not call the API without a query name', () => {
    renderWidget('');
    expect(get).not.toHaveBeenCalled();
    expect(screen.getByTestId('patient-list-no-query')).toBeInTheDocument();
  });
});

describe('PatientListTabLabel', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (getUserLoginLocation as jest.Mock).mockReturnValue({ uuid: 'loc-1' });
    (useActivePractitioner as jest.Mock).mockReturnValue({
      practitioner: { uuid: 'prov-1' },
    });
  });

  it('adds the patient count to the label once loaded', async () => {
    mockApi(rows);
    wrap(
      <PatientListTabLabel
        label="Active"
        extensionParams={{ queryName: 'emrapi.sqlSearch.activePatients' }}
      />,
    );

    expect(await screen.findByText('Active (2)')).toBeInTheDocument();
  });
});
