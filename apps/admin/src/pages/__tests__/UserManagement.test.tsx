import {
  createManagedUser,
  deleteUser,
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
  deleteUser: jest.fn(),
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
    fireEvent.change(screen.getByLabelText('ADMIN_USERS_FULL_NAME'), {
      target: { value: 'Aisha Rahman' },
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
    fireEvent.change(screen.getByLabelText('ADMIN_USERS_FULL_NAME'), {
      target: { value: 'Aisha Rahman' },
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
    fireEvent.change(screen.getByLabelText('ADMIN_USERS_FULL_NAME'), {
      target: { value: 'Aisha Rahman' },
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
      fullName: 'Aisha Rahman',
      createProvider: true,
    });
  });

  it('asks for one full name and no gender', async () => {
    renderPage();
    await screen.findByText('Admin One');
    fireEvent.click(screen.getByTestId('add-user-button'));
    expect(screen.getByLabelText('ADMIN_USERS_FULL_NAME')).toBeInTheDocument();
    expect(screen.queryByLabelText('ADMIN_USERS_GIVEN_NAME')).toBeNull();
    expect(screen.queryByLabelText('ADMIN_USERS_FAMILY_NAME')).toBeNull();
    expect(screen.queryByText('ADMIN_USERS_GENDER')).toBeNull();
  });

  it('offers Delete only for disabled users', async () => {
    renderPage();
    await screen.findByText('Nurse One');
    expect(screen.getByTestId('user-delete-nurse1')).toBeInTheDocument();
    expect(screen.queryByTestId('user-delete-admin1')).toBeNull();
  });

  it('protects system accounts from Disable and Delete', async () => {
    (fetchManagedUsers as jest.Mock).mockResolvedValue([
      {
        uuid: 'u3',
        username: 'registration',
        retired: false,
        person: { uuid: 'p3', display: 'Registration User' },
        roles: [],
      },
      {
        uuid: 'u4',
        username: 'Lab System',
        retired: true,
        person: { uuid: 'p4', display: 'Lab System User' },
        roles: [],
      },
      {
        uuid: 'u5',
        username: '',
        retired: false,
        person: { uuid: 'p5', display: 'Super User' },
        roles: [],
      },
    ]);
    renderPage();
    await screen.findByText('Registration User');
    expect(screen.getAllByText('ADMIN_USERS_PROTECTED')).toHaveLength(3);
    expect(screen.queryByTestId('user-disable-registration')).toBeNull();
    expect(screen.queryByTestId('user-delete-Lab System')).toBeNull();
    expect(screen.queryByTestId('user-enable-Lab System')).toBeNull();
  });

  it('also protects names listed in the configuration', async () => {
    (getConfig as jest.Mock).mockResolvedValue({
      profiles: [],
      protectedUsernames: ['nurse1'],
    });
    renderPage();
    await screen.findByText('Nurse One');
    await waitFor(() =>
      expect(screen.queryByTestId('user-delete-nurse1')).toBeNull(),
    );
    expect(screen.getAllByText('ADMIN_USERS_PROTECTED').length).toBeGreaterThan(
      0,
    );
  });

  it('asks for confirmation, then deletes the user', async () => {
    (deleteUser as jest.Mock).mockResolvedValue(undefined);
    renderPage();
    await screen.findByText('Nurse One');
    fireEvent.click(screen.getByTestId('user-delete-nurse1'));
    expect(
      await screen.findByText('ADMIN_USERS_DELETE_BODY'),
    ).toBeInTheDocument();
    expect(deleteUser).not.toHaveBeenCalled();
    const deleteButtons = screen.getAllByText('ADMIN_USERS_DELETE');
    fireEvent.click(deleteButtons[deleteButtons.length - 1]);
    await waitFor(() => expect(deleteUser).toHaveBeenCalled());
    expect((deleteUser as jest.Mock).mock.calls[0]).toEqual([
      'u2',
      'p2',
      'nurse1',
    ]);
  });

  it('keeps the dialog open and explains when the server refuses', async () => {
    (deleteUser as jest.Mock).mockRejectedValue(new Error('has activity'));
    renderPage();
    await screen.findByText('Nurse One');
    fireEvent.click(screen.getByTestId('user-delete-nurse1'));
    await screen.findByText('ADMIN_USERS_DELETE_BODY');
    const deleteButtons = screen.getAllByText('ADMIN_USERS_DELETE');
    fireEvent.click(deleteButtons[deleteButtons.length - 1]);
    expect(
      await screen.findByText('ADMIN_USERS_DELETE_REFUSED'),
    ).toBeInTheDocument();
    expect(screen.getByText('ADMIN_USERS_DELETE_BODY')).toBeInTheDocument();
  });
});
