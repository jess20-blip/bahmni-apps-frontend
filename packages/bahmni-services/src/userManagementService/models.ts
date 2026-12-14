export interface UserRole {
  uuid: string;
  name: string;
  description?: string;
}

export interface ManagedUser {
  uuid: string;
  username: string;
  systemId?: string;
  retired: boolean;
  person: { uuid: string; display: string; gender?: string };
  roles: UserRole[];
}

export interface ManagedUserResponse {
  results: ManagedUser[];
}

export interface RoleResponse {
  results: UserRole[];
}

export interface NewUserInput {
  givenName: string;
  familyName: string;
  gender: 'M' | 'F';
  username: string;
  password: string;
  roleUuids: string[];
  createProvider: boolean;
}

export interface CreateUserResult {
  user: ManagedUser;
  providerCreated: boolean;
  /** Set when the user exists but the provider record could not be created. */
  providerError?: string;
}
