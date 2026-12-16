import { OPENMRS_REST_V1 } from '../constants/app';

const USER_FIELDS =
  'uuid,username,systemId,retired,person:(uuid,display,gender),roles:(uuid,name)';

export const MANAGED_USERS_URL = (query: string) =>
  `${OPENMRS_REST_V1}/user?includeAll=true&limit=100&v=custom:(${USER_FIELDS})` +
  (query.trim() ? `&q=${encodeURIComponent(query.trim())}` : '');
export const ROLES_URL = `${OPENMRS_REST_V1}/role?v=custom:(uuid,name,description)&limit=200`;
export const USER_URL = `${OPENMRS_REST_V1}/user`;
export const USER_BY_UUID_URL = (userUuid: string) =>
  `${OPENMRS_REST_V1}/user/${userUuid}`;
export const PROVIDER_URL = `${OPENMRS_REST_V1}/provider`;
export const PERSON_URL = `${OPENMRS_REST_V1}/person`;
/** Finds provider records whose identifier or name matches (retired ones included). */
export const PROVIDER_LOOKUP_URL = (query: string) =>
  `${PROVIDER_URL}?includeAll=true&v=custom:(uuid,person:(uuid))&q=${encodeURIComponent(query)}`;
export const USER_PASSWORD_URL = (userUuid: string) =>
  `${OPENMRS_REST_V1}/password/${userUuid}`;
