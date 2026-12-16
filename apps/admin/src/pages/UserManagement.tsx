import {
  Button,
  Checkbox,
  DataTable,
  DataTableColumn,
  Dropdown,
  FilterableMultiSelect,
  Modal,
  Search,
  Tag,
  TextInput,
} from '@bahmni/design-system';
import {
  ManagedUser,
  UserRole,
  createManagedUser,
  deleteUser,
  disableUser,
  enableUser,
  fetchAllRoles,
  fetchManagedUsers,
  getConfig,
  getCurrentUser,
  setUserPassword,
  updateUserRoles,
  useTranslation,
} from '@bahmni/services';
import { useNotification } from '@bahmni/widgets';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useCallback, useMemo, useState } from 'react';
import { AdminLayout } from '../components/AdminLayout';
import styles from './styles/UserManagement.module.scss';
import {
  CUSTOM_PROFILE_ID,
  DEFAULT_PROTECTED_USERNAMES,
  matchProfile,
  resolveProfileRoles,
  USER_PROFILES_URL,
  UserProfile,
  UserProfilesConfig,
  userProfilesSchema,
} from './userProfiles';

const MIN_PASSWORD_LENGTH = 8;

type Dialog =
  | { kind: 'add' }
  | { kind: 'roles'; user: ManagedUser }
  | { kind: 'password'; user: ManagedUser }
  | { kind: 'disable'; user: ManagedUser }
  | { kind: 'delete'; user: ManagedUser }
  | null;

const emptyForm = {
  fullName: '',
  username: '',
  password: '',
  confirm: '',
  createProvider: true,
};

export const UserManagement: React.FC = () => {
  const { t } = useTranslation();
  const { addNotification } = useNotification();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [dialog, setDialog] = useState<Dialog>(null);
  const [form, setForm] = useState(emptyForm);
  const [selectedRoles, setSelectedRoles] = useState<UserRole[]>([]);
  const [profileId, setProfileId] = useState(CUSTOM_PROFILE_ID);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [formError, setFormError] = useState('');

  const usersQuery = useQuery({
    queryKey: ['admin-users', search],
    queryFn: () => fetchManagedUsers(search),
  });
  const rolesQuery = useQuery({
    queryKey: ['admin-roles'],
    queryFn: fetchAllRoles,
    staleTime: Infinity,
  });
  const currentUserQuery = useQuery({
    queryKey: ['admin-current-user'],
    queryFn: getCurrentUser,
    staleTime: Infinity,
  });

  const profilesQuery = useQuery({
    queryKey: ['admin-user-profiles'],
    queryFn: () =>
      getConfig<UserProfilesConfig>(USER_PROFILES_URL, userProfilesSchema),
    staleTime: Infinity,
    retry: false,
  });

  const roles = useMemo(() => rolesQuery.data ?? [], [rolesQuery.data]);
  const profiles: UserProfile[] = useMemo(
    () => profilesQuery.data?.profiles ?? [],
    [profilesQuery.data],
  );
  const protectedNames = useMemo(
    () =>
      new Set(
        [
          ...DEFAULT_PROTECTED_USERNAMES,
          ...(profilesQuery.data?.protectedUsernames ?? []),
        ].map((name) => name.toLowerCase()),
      ),
    [profilesQuery.data],
  );
  const isProtected = (user: ManagedUser) =>
    !user.username?.trim() || protectedNames.has(user.username.toLowerCase());
  const chosenProfile = profiles.find((p) => p.id === profileId);
  const profileMissing = useMemo(
    () =>
      chosenProfile ? resolveProfileRoles(chosenProfile, roles).missing : [],
    [chosenProfile, roles],
  );
  const chooseProfile = useCallback(
    (id: string) => {
      setProfileId(id);
      const profile = profiles.find((p) => p.id === id);
      if (profile) setSelectedRoles(resolveProfileRoles(profile, roles).roles);
    },
    [profiles, roles],
  );
  const refresh = useCallback(
    () => queryClient.invalidateQueries({ queryKey: ['admin-users'] }),
    [queryClient],
  );
  const close = useCallback(() => {
    setDialog(null);
    setForm(emptyForm);
    setSelectedRoles([]);
    setProfileId(CUSTOM_PROFILE_ID);
    setNewPassword('');
    setConfirmPassword('');
    setFormError('');
  }, []);
  const notify = useCallback(
    (title: string, message: string, type: 'success' | 'error' | 'warning') =>
      addNotification({ title, message, type }),
    [addNotification],
  );
  const onError = useCallback(
    (error: Error) => {
      setFormError(error.message);
      notify(t('ADMIN_USERS_ACTION_FAILED'), error.message, 'error');
    },
    [notify, t],
  );

  const addMutation = useMutation({
    mutationFn: () =>
      createManagedUser({
        fullName: form.fullName.trim(),
        username: form.username.trim(),
        password: form.password,
        roleUuids: selectedRoles.map((r) => r.uuid),
        createProvider: form.createProvider,
      }),
    onSuccess: (result) => {
      if (form.createProvider && !result.providerCreated) {
        notify(
          t('ADMIN_USERS_CREATED_TITLE'),
          t('ADMIN_USERS_PROVIDER_FAILED', { error: result.providerError }),
          'warning',
        );
      } else {
        notify(
          t('ADMIN_USERS_CREATED_TITLE'),
          t('ADMIN_USERS_CREATED_MESSAGE', { username: form.username.trim() }),
          'success',
        );
      }
      close();
      void refresh();
    },
    onError,
  });
  const rolesMutation = useMutation({
    mutationFn: (user: ManagedUser) =>
      updateUserRoles(
        user.uuid,
        selectedRoles.map((r) => r.uuid),
      ),
    onSuccess: () => {
      notify(t('ADMIN_USERS_ROLES_SAVED'), '', 'success');
      close();
      void refresh();
    },
    onError,
  });
  const passwordMutation = useMutation({
    mutationFn: (user: ManagedUser) => setUserPassword(user.uuid, newPassword),
    onSuccess: () => {
      notify(t('ADMIN_USERS_PASSWORD_SAVED'), '', 'success');
      close();
    },
    onError,
  });
  const disableMutation = useMutation({
    mutationFn: (user: ManagedUser) =>
      disableUser(user.uuid, t('ADMIN_USERS_DISABLE_REASON')),
    onSuccess: () => {
      notify(t('ADMIN_USERS_DISABLED'), '', 'success');
      close();
      void refresh();
    },
    onError,
  });
  const enableMutation = useMutation({
    mutationFn: (user: ManagedUser) => enableUser(user.uuid),
    onSuccess: () => {
      notify(t('ADMIN_USERS_ENABLED'), '', 'success');
      void refresh();
    },
    onError,
  });

  const deleteMutation = useMutation({
    mutationFn: (user: ManagedUser) =>
      deleteUser(user.uuid, user.person.uuid, user.username),
    onSuccess: () => {
      notify(t('ADMIN_USERS_DELETED'), '', 'success');
      close();
      void refresh();
    },
    onError: (error: Error) => {
      const message = t('ADMIN_USERS_DELETE_REFUSED', { error: error.message });
      setFormError(message);
      notify(t('ADMIN_USERS_ACTION_FAILED'), message, 'error');
    },
  });

  const passwordProblem = (password: string, confirm: string) => {
    if (password.length < MIN_PASSWORD_LENGTH)
      return t('ADMIN_USERS_PASSWORD_TOO_SHORT', { min: MIN_PASSWORD_LENGTH });
    if (
      !/[a-z]/.test(password) ||
      !/[A-Z]/.test(password) ||
      !/\d/.test(password)
    )
      return t('ADMIN_USERS_PASSWORD_WEAK');
    if (password !== confirm) return t('ADMIN_USERS_PASSWORD_MISMATCH');
    return '';
  };

  const submitAdd = () => {
    if (!form.fullName.trim() || !form.username.trim()) {
      setFormError(t('ADMIN_USERS_REQUIRED_FIELDS'));
      return;
    }
    const problem = passwordProblem(form.password, form.confirm);
    if (problem) {
      setFormError(problem);
      return;
    }
    if (profileMissing.length > 0) {
      setFormError(
        t('ADMIN_USERS_PROFILE_MISSING_ROLES', {
          roles: profileMissing.join(', '),
        }),
      );
      return;
    }
    setFormError('');
    addMutation.mutate();
  };

  const submitPassword = (user: ManagedUser) => {
    const problem = passwordProblem(newPassword, confirmPassword);
    if (problem) {
      setFormError(problem);
      return;
    }
    setFormError('');
    passwordMutation.mutate(user);
  };

  const columns: DataTableColumn<ManagedUser & { id: string }>[] = useMemo(
    () => [
      { key: 'name', header: t('ADMIN_USERS_COLUMN_NAME') },
      { key: 'username', header: t('ADMIN_USERS_COLUMN_USERNAME') },
      { key: 'roles', header: t('ADMIN_USERS_COLUMN_ROLES') },
      { key: 'status', header: t('ADMIN_USERS_COLUMN_STATUS') },
      { key: 'actions', header: '' },
    ],
    [t],
  );

  const rows = useMemo(
    () => (usersQuery.data ?? []).map((u) => ({ ...u, id: u.uuid })),
    [usersQuery.data],
  );

  const accountActions = (user: ManagedUser, isSelf: boolean) => {
    if (isProtected(user)) {
      return <Tag type="gray">{t('ADMIN_USERS_PROTECTED')}</Tag>;
    }
    if (!user.retired) {
      return (
        <Button
          kind="danger--ghost"
          size="sm"
          disabled={isSelf}
          onClick={() => setDialog({ kind: 'disable', user })}
          testId={`user-disable-${user.username}`}
        >
          {t('ADMIN_USERS_DISABLE')}
        </Button>
      );
    }
    return (
      <>
        <Button
          kind="ghost"
          size="sm"
          onClick={() => enableMutation.mutate(user)}
          testId={`user-enable-${user.username}`}
        >
          {t('ADMIN_USERS_ENABLE')}
        </Button>
        <Button
          kind="danger--ghost"
          size="sm"
          onClick={() => setDialog({ kind: 'delete', user })}
          testId={`user-delete-${user.username}`}
        >
          {t('ADMIN_USERS_DELETE')}
        </Button>
      </>
    );
  };

  const renderCell = (user: ManagedUser, key: string) => {
    const isSelf = user.username === currentUserQuery.data?.username;
    switch (key) {
      case 'name':
        return user.person?.display;
      case 'username':
        return user.username;
      case 'roles':
        return user.roles.map((r) => r.name).join(', ');
      case 'status':
        return user.retired ? (
          <Tag type="gray">{t('ADMIN_USERS_STATUS_DISABLED')}</Tag>
        ) : (
          <Tag type="green">{t('ADMIN_USERS_STATUS_ACTIVE')}</Tag>
        );
      case 'actions':
        return (
          <div className={styles.rowActions}>
            <Button
              kind="ghost"
              size="sm"
              onClick={() => {
                setSelectedRoles(user.roles);
                setProfileId(
                  matchProfile(user.roles, profiles)?.id ?? CUSTOM_PROFILE_ID,
                );
                setDialog({ kind: 'roles', user });
              }}
              testId={`user-roles-${user.username}`}
            >
              {t('ADMIN_USERS_EDIT_ROLES')}
            </Button>
            <Button
              kind="ghost"
              size="sm"
              onClick={() => setDialog({ kind: 'password', user })}
              testId={`user-password-${user.username}`}
            >
              {t('ADMIN_USERS_RESET_PASSWORD')}
            </Button>
            {accountActions(user, isSelf)}
          </div>
        );
      default:
        return null;
    }
  };

  const profileItems = [
    ...profiles.map((p) => ({ id: p.id, label: p.label })),
    { id: CUSTOM_PROFILE_ID, label: t('ADMIN_USERS_PROFILE_CUSTOM') },
  ];
  const roleChooser = (
    <>
      {profiles.length > 0 && (
        <>
          <Dropdown<{ id: string; label: string }>
            id="user-profile-select"
            titleText={t('ADMIN_USERS_PROFILE_LABEL')}
            label={t('ADMIN_USERS_PROFILE_LABEL')}
            items={profileItems}
            itemToString={(item) => item?.label ?? ''}
            selectedItem={profileItems.find((i) => i.id === profileId)}
            onChange={({ selectedItem }) => {
              if (selectedItem) chooseProfile(selectedItem.id);
            }}
          />
          {chosenProfile && (
            <p className={styles.profileHint}>
              {chosenProfile.description ? `${chosenProfile.description} ` : ''}
              {t('ADMIN_USERS_PROFILE_GRANTS', {
                roles: chosenProfile.roles.join(', '),
              })}
            </p>
          )}
          {profileMissing.length > 0 && (
            <p className={styles.formError} role="alert">
              {t('ADMIN_USERS_PROFILE_MISSING_ROLES', {
                roles: profileMissing.join(', '),
              })}
            </p>
          )}
        </>
      )}
      {(profiles.length === 0 || profileId === CUSTOM_PROFILE_ID) && (
        <FilterableMultiSelect
          id="user-roles-select"
          titleText={t('ADMIN_USERS_ROLES_LABEL')}
          placeholder={t('ADMIN_USERS_ROLES_PLACEHOLDER')}
          items={roles}
          itemToString={(item: unknown) =>
            (item as UserRole | null)?.name ?? ''
          }
          initialSelectedItems={selectedRoles}
          selectionFeedback="top-after-reopen"
          onChange={({ selectedItems }: { selectedItems: unknown[] }) =>
            setSelectedRoles(selectedItems as UserRole[])
          }
        />
      )}
    </>
  );

  const passwordFields = (
    password: string,
    confirm: string,
    onPassword: (v: string) => void,
    onConfirm: (v: string) => void,
    prefix: string,
  ) => (
    <>
      <TextInput
        type="password"
        id={`${prefix}-password`}
        labelText={t('ADMIN_USERS_PASSWORD_LABEL')}
        helperText={t('ADMIN_USERS_PASSWORD_HELP', {
          min: MIN_PASSWORD_LENGTH,
        })}
        value={password}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
          onPassword(e.target.value)
        }
        autoComplete="new-password"
      />
      <TextInput
        type="password"
        id={`${prefix}-confirm`}
        labelText={t('ADMIN_USERS_CONFIRM_PASSWORD_LABEL')}
        value={confirm}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
          onConfirm(e.target.value)
        }
        autoComplete="new-password"
      />
    </>
  );

  const errorLine = formError ? (
    <p className={styles.formError} role="alert">
      {formError}
    </p>
  ) : null;

  return (
    <AdminLayout breadcrumbLabel={t('ADMIN_USERS_TITLE')}>
      <div
        id="admin-users-page"
        data-testid="admin-users-page-test-id"
        className={styles.page}
      >
        <div className={styles.toolbar}>
          <Search
            id="admin-users-search"
            labelText={t('ADMIN_USERS_SEARCH_LABEL')}
            placeholder={t('ADMIN_USERS_SEARCH_PLACEHOLDER')}
            size="lg"
            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
              setSearch(e.target.value)
            }
          />
          <Button
            kind="primary"
            onClick={() => setDialog({ kind: 'add' })}
            testId="add-user-button"
          >
            {t('ADMIN_USERS_ADD')}
          </Button>
        </div>

        <DataTable
          columns={columns}
          rows={rows}
          ariaLabel={t('ADMIN_USERS_TITLE')}
          title={t('ADMIN_USERS_TITLE')}
          dataTestId="admin-users-table"
          loading={usersQuery.isLoading}
          renderCell={renderCell}
          emptyStateMessage={t('ADMIN_USERS_EMPTY')}
          errorStateMessage={
            usersQuery.isError ? t('ADMIN_USERS_LOAD_FAILED') : null
          }
        />
      </div>

      {dialog?.kind === 'add' && (
        <Modal
          open
          size="md"
          modalHeading={t('ADMIN_USERS_ADD')}
          primaryButtonText={t('ADMIN_USERS_CREATE')}
          secondaryButtonText={t('ADMIN_USERS_CANCEL')}
          primaryButtonDisabled={addMutation.isPending}
          onRequestSubmit={submitAdd}
          onRequestClose={close}
          onSecondarySubmit={close}
        >
          <div className={styles.formStack}>
            <TextInput
              id="new-user-fullname"
              labelText={t('ADMIN_USERS_FULL_NAME')}
              value={form.fullName}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                setForm({ ...form, fullName: e.target.value })
              }
            />
            <TextInput
              id="new-user-username"
              labelText={t('ADMIN_USERS_USERNAME')}
              value={form.username}
              autoComplete="off"
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                setForm({ ...form, username: e.target.value })
              }
            />
            {passwordFields(
              form.password,
              form.confirm,
              (v) => setForm({ ...form, password: v }),
              (v) => setForm({ ...form, confirm: v }),
              'new-user',
            )}
            {roleChooser}
            <Checkbox
              id="new-user-provider"
              labelText={t('ADMIN_USERS_CREATE_PROVIDER')}
              checked={form.createProvider}
              onChange={(_: unknown, { checked }: { checked: boolean }) =>
                setForm({ ...form, createProvider: checked })
              }
            />
            {errorLine}
          </div>
        </Modal>
      )}

      {dialog?.kind === 'roles' && (
        <Modal
          open
          size="md"
          modalHeading={t('ADMIN_USERS_ROLES_FOR', {
            name: dialog.user.person?.display,
          })}
          primaryButtonText={t('ADMIN_USERS_SAVE')}
          secondaryButtonText={t('ADMIN_USERS_CANCEL')}
          primaryButtonDisabled={rolesMutation.isPending}
          onRequestSubmit={() =>
            profileMissing.length > 0
              ? setFormError(
                  t('ADMIN_USERS_PROFILE_MISSING_ROLES', {
                    roles: profileMissing.join(', '),
                  }),
                )
              : rolesMutation.mutate(dialog.user)
          }
          onRequestClose={close}
          onSecondarySubmit={close}
        >
          <div className={styles.formStack}>
            {roleChooser}
            {errorLine}
          </div>
        </Modal>
      )}

      {dialog?.kind === 'password' && (
        <Modal
          open
          size="sm"
          modalHeading={t('ADMIN_USERS_PASSWORD_FOR', {
            name: dialog.user.person?.display,
          })}
          primaryButtonText={t('ADMIN_USERS_SAVE')}
          secondaryButtonText={t('ADMIN_USERS_CANCEL')}
          primaryButtonDisabled={passwordMutation.isPending}
          onRequestSubmit={() => submitPassword(dialog.user)}
          onRequestClose={close}
          onSecondarySubmit={close}
        >
          <div className={styles.formStack}>
            {passwordFields(
              newPassword,
              confirmPassword,
              setNewPassword,
              setConfirmPassword,
              'reset',
            )}
            {errorLine}
          </div>
        </Modal>
      )}

      {dialog?.kind === 'disable' && (
        <Modal
          open
          danger
          size="sm"
          modalHeading={t('ADMIN_USERS_DISABLE_TITLE', {
            name: dialog.user.person?.display,
          })}
          primaryButtonText={t('ADMIN_USERS_DISABLE')}
          secondaryButtonText={t('ADMIN_USERS_CANCEL')}
          primaryButtonDisabled={disableMutation.isPending}
          onRequestSubmit={() => disableMutation.mutate(dialog.user)}
          onRequestClose={close}
          onSecondarySubmit={close}
        >
          <p>{t('ADMIN_USERS_DISABLE_BODY')}</p>
          {errorLine}
        </Modal>
      )}

      {dialog?.kind === 'delete' && (
        <Modal
          open
          danger
          size="sm"
          modalHeading={t('ADMIN_USERS_DELETE_TITLE', {
            name: dialog.user.person?.display,
          })}
          primaryButtonText={t('ADMIN_USERS_DELETE')}
          secondaryButtonText={t('ADMIN_USERS_CANCEL')}
          primaryButtonDisabled={deleteMutation.isPending}
          onRequestSubmit={() => deleteMutation.mutate(dialog.user)}
          onRequestClose={close}
          onSecondarySubmit={close}
        >
          <p>{t('ADMIN_USERS_DELETE_BODY')}</p>
          {errorLine}
        </Modal>
      )}
    </AdminLayout>
  );
};
