import {
  createManagedUser,
  fetchAllRoles,
  fetchManagedUsers,
  getConfig,
  getCurrentUser,
} from '@bahmni/services';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { UserManagement } from '../UserManagement';

jest.mock('../../components/AdminLayout', () => ({
  AdminLayout: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));
jest.mock('@bahmni/widgets', () => ({
  useNotification: () => ({ addNotification: jest.fn() }),
}));
jest.mock('@bahmni/services', () => ({
  ...jest.requireActual('@bahmni/services'),
  useTranslation: () => ({ t: (key: string) => key }),
  fetchManagedUsers: jest.fn(),
  fetchAllRoles: jest.fn(),
  createManagedUser: jest.fn(),
  updateUserRoles: jest.fn(),
  setUserPassword: jest.fn(),
  disableUser: jest.fn(),
  enableUser: jest.fn(),
  getCurrentUser: jest.fn(),
  getConfig: jest.fn(),
}));

const users = [
  {
    uuid: 'u1',
    username: 'admin1',
    retired: false,
    person: { uuid: 'p1', display: 'Admin One' },
    roles: [{ uuid: 'r1', name: 'System Developer' }],
  },
  {
    uuid: 'u2',
    username: 'nurse1',
    retired: true,
    person: { uuid: 'p2', display: 'Nurse One' },
    roles: [],
  },
];

const renderPage = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <UserManagement />
    </QueryClientProvider>,
  );

describe('UserManagement', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (fetchManagedUsers as jest.Mock).mockResolvedValue(users);
    (fetchAllRoles as jest.Mock).mockResolvedValue([
      { uuid: 'r1', name: 'System Developer' },
    ]);
    (getCurrentUser as jest.Mock).mockResolvedValue({ username: 'admin1' });
    (getConfig as jest.Mock).mockRejectedValue(new Error('no profiles'));
  });

  it('lists users with their status', async () => {
    renderPage();
    expect(await screen.findByText('Admin One')).toBeInTheDocument();
    expect(screen.getByText('ADMIN_USERS_STATUS_ACTIVE')).toBeInTheDocument();
    expect(screen.getByText('ADMIN_USERS_STATUS_DISABLED')).toBeInTheDocument();
  });

  it('does not let you disable your own account', async () => {
    renderPage();
    await screen.findByText('Admin One');
    await waitFor(() =>
      expect(screen.getByTestId('user-disable-admin1')).toBeDisabled(),
    );
  });

  it('offers Enable for a disabled user', async () => {
    renderPage();
    await screen.findByText('Nurse One');
    expect(screen.getByTestId('user-enable-nurse1')).toBeInTheDocument();
  });

  it('blocks creation when the passwords differ', async () => {
    renderPage();
    await screen.findByText('Admin One');
    fireEvent.click(screen.getByTestId('add-user-button'));
    fireEvent.change(screen.getByLabelText('ADMIN_USERS_GIVEN_NAME'), {
      target: { value: 'Aisha' },
    });
    fireEvent.change(screen.getByLabelText('ADMIN_USERS_FAMILY_NAME'), {
      target: { value: 'Rahman' },
    });
    fireEvent.change(screen.getByLabelText('ADMIN_USERS_USERNAME'), {
      target: { value: 'aisha' },
    });
    fireEvent.change(document.getElementById('new-user-password')!, {
      target: { value: 'Passw0rdX' },
    });
    fireEvent.change(document.getElementById('new-user-confirm')!, {
      target: { value: 'different1' },
    });
    fireEvent.click(screen.getByText('ADMIN_USERS_CREATE'));
    expect(
      await screen.findByText('ADMIN_USERS_PASSWORD_MISMATCH'),
    ).toBeInTheDocument();
    expect(createManagedUser).not.toHaveBeenCalled();
  });

  it('blocks a password without upper case, lower case and a digit', async () => {
    renderPage();
    await screen.findByText('Admin One');
    fireEvent.click(screen.getByTestId('add-user-button'));
    fireEvent.change(screen.getByLabelText('ADMIN_USERS_GIVEN_NAME'), {
      target: { value: 'Aisha' },
    });
    fireEvent.change(screen.getByLabelText('ADMIN_USERS_FAMILY_NAME'), {
      target: { value: 'Rahman' },
    });
    fireEvent.change(screen.getByLabelText('ADMIN_USERS_USERNAME'), {
      target: { value: 'aisha' },
    });
    fireEvent.change(document.getElementById('new-user-password')!, {
      target: { value: 'testnurse' },
    });
    fireEvent.change(document.getElementById('new-user-confirm')!, {
      target: { value: 'testnurse' },
    });
    fireEvent.click(screen.getByText('ADMIN_USERS_CREATE'));
    expect(
      await screen.findByText('ADMIN_USERS_PASSWORD_WEAK'),
    ).toBeInTheDocument();
    expect(createManagedUser).not.toHaveBeenCalled();
  });

  it('shows the job profile choice when profiles are configured', async () => {
    (getConfig as jest.Mock).mockResolvedValue({
      profiles: [{ id: 'nurse', label: 'Nurse', roles: ['Clinical-App'] }],
    });
    renderPage();
    await screen.findByText('Admin One');
    fireEvent.click(screen.getByTestId('add-user-button'));
    expect(
      (await screen.findAllByText('ADMIN_USERS_PROFILE_LABEL')).length,
    ).toBeGreaterThan(0);
  });

  it('falls back to individual roles when no profiles are configured', async () => {
    renderPage();
    await screen.findByText('Admin One');
    fireEvent.click(screen.getByTestId('add-user-button'));
    expect(screen.queryByText('ADMIN_USERS_PROFILE_LABEL')).toBeNull();
    expect(screen.getByText('ADMIN_USERS_ROLES_LABEL')).toBeInTheDocument();
  });

  it('creates the user when the form is valid', async () => {
    (createManagedUser as jest.Mock).mockResolvedValue({
      user: users[0],
      providerCreated: true,
    });
    renderPage();
    await screen.findByText('Admin One');
    fireEvent.click(screen.getByTestId('add-user-button'));
    fireEvent.change(screen.getByLabelText('ADMIN_USERS_GIVEN_NAME'), {
      target: { value: 'Aisha' },
    });
    fireEvent.change(screen.getByLabelText('ADMIN_USERS_FAMILY_NAME'), {
      target: { value: 'Rahman' },
    });
    fireEvent.change(screen.getByLabelText('ADMIN_USERS_USERNAME'), {
      target: { value: 'aisha' },
    });
    fireEvent.change(document.getElementById('new-user-password')!, {
      target: { value: 'Passw0rdX' },
    });
    fireEvent.change(document.getElementById('new-user-confirm')!, {
      target: { value: 'Passw0rdX' },
    });
    fireEvent.click(screen.getByText('ADMIN_USERS_CREATE'));
    await waitFor(() => expect(createManagedUser).toHaveBeenCalled());
    expect((createManagedUser as jest.Mock).mock.calls[0][0]).toMatchObject({
      username: 'aisha',
      givenName: 'Aisha',
      createProvider: true,
    });
  });
});
