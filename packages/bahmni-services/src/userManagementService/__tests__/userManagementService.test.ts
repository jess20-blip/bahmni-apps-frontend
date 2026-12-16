import { AxiosError } from 'axios';
import { del, get, post } from '../../api';
import {
  createManagedUser,
  deleteUser,
  disableUser,
  enableUser,
  fetchAllRoles,
  fetchManagedUsers,
  setUserPassword,
  updateUserRoles,
} from '../userManagementService';

jest.mock('../../api');

const mockGet = get as jest.Mock;
const mockPost = post as jest.Mock;
const mockDel = del as jest.Mock;

const input = {
  fullName: 'Aisha Rahman',
  username: 'aisha',
  password: 'Passw0rdX',
  roleUuids: ['role-1'],
  createProvider: true,
};

describe('userManagementService', () => {
  beforeEach(() => jest.clearAllMocks());

  it('lists users including disabled, with the search text encoded', async () => {
    mockGet.mockResolvedValue({ results: [{ uuid: 'u1' }] });
    const users = await fetchManagedUsers(' a b ');
    expect(users).toEqual([{ uuid: 'u1' }]);
    const url = mockGet.mock.calls[0][0] as string;
    expect(url).toContain('includeAll=true');
    expect(url).toContain('&q=a%20b');
  });

  it('omits q when the search is blank', async () => {
    mockGet.mockResolvedValue({ results: [] });
    await fetchManagedUsers('  ');
    expect(mockGet.mock.calls[0][0]).not.toContain('&q=');
  });

  it('returns roles', async () => {
    mockGet.mockResolvedValue({
      results: [{ uuid: 'r', name: 'Clinical:ReadOnly' }],
    });
    expect(await fetchAllRoles()).toHaveLength(1);
  });

  it('creates the user then the provider', async () => {
    mockPost
      .mockResolvedValueOnce({ uuid: 'u1', person: { uuid: 'p1' } })
      .mockResolvedValueOnce({});
    const result = await createManagedUser(input);
    expect(result.providerCreated).toBe(true);
    expect(mockPost.mock.calls[0][1]).toMatchObject({
      username: 'aisha',
      roles: ['role-1'],
      person: {
        gender: 'O',
        names: [{ givenName: 'Aisha Rahman' }],
      },
    });
    const sentPerson = mockPost.mock.calls[0][1] as {
      person: { names: Record<string, unknown>[] };
    };
    expect(sentPerson.person.names[0]).not.toHaveProperty('familyName');
    expect(mockPost.mock.calls[1][1]).toEqual({
      person: 'p1',
      identifier: 'aisha',
    });
  });

  it('skips the provider when not requested', async () => {
    mockPost.mockResolvedValueOnce({ uuid: 'u1', person: { uuid: 'p1' } });
    const result = await createManagedUser({ ...input, createProvider: false });
    expect(result.providerCreated).toBe(false);
    expect(mockPost).toHaveBeenCalledTimes(1);
  });

  it('keeps the user and reports the error when the provider fails', async () => {
    mockPost
      .mockResolvedValueOnce({ uuid: 'u1', person: { uuid: 'p1' } })
      .mockRejectedValueOnce(new Error('boom'));
    const result = await createManagedUser(input);
    expect(result.user.uuid).toBe('u1');
    expect(result.providerCreated).toBe(false);
    expect(result.providerError).toBeTruthy();
  });

  it("shows OpenMRS's own message when it rejects the request", async () => {
    const rejection = new AxiosError('Request failed');
    rejection.response = {
      status: 500,
      data: {
        error: {
          message:
            'Please choose a password that contains both upper- and lower-case letters',
        },
      },
    } as AxiosError['response'];
    mockPost.mockRejectedValueOnce(rejection);
    await expect(createManagedUser(input)).rejects.toThrow(
      'Please choose a password that contains both upper- and lower-case letters',
    );
  });

  it('throws when the user cannot be created', async () => {
    mockPost.mockRejectedValueOnce(new Error('Username already in use'));
    await expect(createManagedUser(input)).rejects.toThrow();
    expect(mockPost).toHaveBeenCalledTimes(1);
  });

  it('updates roles, password, disable and enable with the right calls', async () => {
    mockPost.mockResolvedValue({});
    mockDel.mockResolvedValue({});
    await updateUserRoles('u1', ['a']);
    expect(mockPost).toHaveBeenLastCalledWith(
      expect.stringContaining('/user/u1'),
      { roles: ['a'] },
    );
    await setUserPassword('u1', 'Xyz12345');
    expect(mockPost).toHaveBeenLastCalledWith(
      expect.stringContaining('/password/u1'),
      { newPassword: 'Xyz12345' },
    );
    await disableUser('u1', 'left the clinic');
    expect(mockDel.mock.calls[0][0]).toContain(
      '/user/u1?reason=left%20the%20clinic',
    );
    await enableUser('u1');
    expect(mockPost).toHaveBeenLastCalledWith(
      expect.stringContaining('/user/u1'),
      { retired: false },
    );
  });

  it('deletes the user, then its provider and person records', async () => {
    mockDel.mockResolvedValue({});
    mockGet.mockResolvedValue({
      results: [
        { uuid: 'pr1', person: { uuid: 'p1' } },
        { uuid: 'pr2', person: { uuid: 'someone-else' } },
      ],
    });
    await deleteUser('u1', 'p1', 'aisha');
    expect(mockDel.mock.calls[0][0]).toContain('/user/u1?purge=true');
    expect(mockGet.mock.calls[0][0]).toContain('q=aisha');
    expect(mockDel).toHaveBeenCalledWith(
      expect.stringContaining('/provider/pr1?purge=true'),
    );
    expect(mockDel).not.toHaveBeenCalledWith(
      expect.stringContaining('/provider/pr2'),
    );
    expect(mockDel).toHaveBeenLastCalledWith(
      expect.stringContaining('/person/p1?purge=true'),
    );
  });

  it("passes on OpenMRS's refusal and leaves the other records alone", async () => {
    const rejection = new AxiosError('Request failed');
    rejection.response = {
      status: 500,
      data: { error: { message: 'User has recorded activity' } },
    } as AxiosError['response'];
    mockDel.mockRejectedValueOnce(rejection);
    await expect(deleteUser('u1', 'p1', 'aisha')).rejects.toThrow(
      'User has recorded activity',
    );
    expect(mockGet).not.toHaveBeenCalled();
    expect(mockDel).toHaveBeenCalledTimes(1);
  });

  it('still succeeds when the provider and person cleanup fails', async () => {
    mockDel.mockResolvedValueOnce({});
    mockGet.mockRejectedValueOnce(new Error('lookup failed'));
    mockDel.mockRejectedValueOnce(new Error('person in use'));
    await expect(deleteUser('u1', 'p1', 'aisha')).resolves.toBeUndefined();
  });
});
