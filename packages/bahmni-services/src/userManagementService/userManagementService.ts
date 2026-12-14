import axios from 'axios';
import { del, get, post } from '../api';
import { getFormattedError } from '../errorHandling';
import {
  MANAGED_USERS_URL,
  PROVIDER_URL,
  ROLES_URL,
  USER_BY_UUID_URL,
  USER_PASSWORD_URL,
  USER_URL,
} from './constants';
import {
  CreateUserResult,
  ManagedUser,
  ManagedUserResponse,
  NewUserInput,
  RoleResponse,
  UserRole,
} from './models';

/**
 * OpenMRS explains a rejection in `{ error: { message } }` (for example a
 * password that breaks its policy). The shared error formatter replaces a 500
 * with generic text, so read the backend's own message first.
 */
const describeError = (error: unknown): string => {
  const source = axios.isAxiosError(error)
    ? error
    : (error as { cause?: unknown } | null)?.cause;
  if (axios.isAxiosError(source)) {
    const data = source.response?.data as
      | { error?: { message?: string }; message?: string }
      | undefined;
    const message = data?.error?.message ?? data?.message;
    if (typeof message === 'string' && message.trim()) return message.trim();
  }
  return getFormattedError(error).message;
};

const fail = (error: unknown): never => {
  throw new Error(describeError(error));
};

/** Lists users (including disabled ones), optionally filtered by name/username. */
export const fetchManagedUsers = async (
  query: string = '',
): Promise<ManagedUser[]> => {
  try {
    const response = await get<ManagedUserResponse>(MANAGED_USERS_URL(query));
    return response.results ?? [];
  } catch (error) {
    return fail(error);
  }
};

export const fetchAllRoles = async (): Promise<UserRole[]> => {
  try {
    const response = await get<RoleResponse>(ROLES_URL);
    return response.results ?? [];
  } catch (error) {
    return fail(error);
  }
};

/**
 * Creates the person + user in OpenMRS and, when asked, the provider record that
 * lets the user be selected on clinical encounters. A provider failure does not
 * undo the user; it is reported in the result so the UI can say so.
 */
export const createManagedUser = async (
  input: NewUserInput,
): Promise<CreateUserResult> => {
  let user: ManagedUser;
  try {
    user = await post<ManagedUser>(USER_URL, {
      username: input.username,
      password: input.password,
      person: {
        names: [{ givenName: input.givenName, familyName: input.familyName }],
        gender: input.gender,
      },
      roles: input.roleUuids,
    });
  } catch (error) {
    return fail(error);
  }

  if (!input.createProvider) {
    return { user, providerCreated: false };
  }

  try {
    await post(PROVIDER_URL, {
      person: user.person.uuid,
      identifier: input.username,
    });
    return { user, providerCreated: true };
  } catch (error) {
    return {
      user,
      providerCreated: false,
      providerError: describeError(error),
    };
  }
};

export const updateUserRoles = async (
  userUuid: string,
  roleUuids: string[],
): Promise<void> => {
  try {
    await post(USER_BY_UUID_URL(userUuid), { roles: roleUuids });
  } catch (error) {
    fail(error);
  }
};

/** Sets a new password for another user (needs the "Edit User Passwords" privilege). */
export const setUserPassword = async (
  userUuid: string,
  newPassword: string,
): Promise<void> => {
  try {
    await post(USER_PASSWORD_URL(userUuid), { newPassword });
  } catch (error) {
    fail(error);
  }
};

/** Disables (retires) a user. The account and its history are kept. */
export const disableUser = async (
  userUuid: string,
  reason: string,
): Promise<void> => {
  try {
    await del(
      `${USER_BY_UUID_URL(userUuid)}?reason=${encodeURIComponent(reason)}`,
    );
  } catch (error) {
    fail(error);
  }
};

export const enableUser = async (userUuid: string): Promise<void> => {
  try {
    await post(USER_BY_UUID_URL(userUuid), { retired: false });
  } catch (error) {
    fail(error);
  }
};
