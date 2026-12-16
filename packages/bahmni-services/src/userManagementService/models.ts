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

export interface ProviderResponse {
  results: { uuid: string; person?: { uuid: string } }[];
}

export interface NewUserInput {
  /** The person's whole name as they write it; stored as a single name part. */
  fullName: string;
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
