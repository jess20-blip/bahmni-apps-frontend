import type { UserRole } from '@bahmni/services';

export const USER_PROFILES_URL =
  '/bahmni_config/openmrs/apps/admin/v2/userProfiles.json';

/** Choice in the dropdown that lets the admin pick individual roles. */
export const CUSTOM_PROFILE_ID = 'custom';

/**
 * Accounts the system itself relies on (lab link, reports, registration, the
 * main administrator). They cannot be disabled or deleted from the Users page.
 * Accounts with no username are always protected too. More names can be added
 * with `protectedUsernames` in userProfiles.json.
 */
export const DEFAULT_PROTECTED_USERNAMES = [
  'superman',
  'reports-user',
  'registration',
  'Lab System',
  'Lab Manager',
];

export interface UserProfile {
  id: string;
  label: string;
  description?: string;
  /** OpenMRS role names this job profile grants. */
  roles: string[];
}

export interface UserProfilesConfig {
  status?: string;
  approvedBy?: string;
  protectedUsernames?: string[];
  profiles: UserProfile[];
}

export const userProfilesSchema = {
  type: 'object',
  required: ['profiles'],
  properties: {
    status: { type: 'string' },
    approvedBy: { type: 'string' },
    protectedUsernames: { type: 'array', items: { type: 'string' } },
    profiles: {
      type: 'array',
      items: {
        type: 'object',
        required: ['id', 'label', 'roles'],
        properties: {
          id: { type: 'string' },
          label: { type: 'string' },
          description: { type: 'string' },
          roles: { type: 'array', items: { type: 'string' } },
        },
      },
    },
  },
};

/** Maps a profile's role names to the server's roles; names the server lacks are reported. */
export const resolveProfileRoles = (
  profile: UserProfile,
  allRoles: UserRole[],
): { roles: UserRole[]; missing: string[] } => {
  const byName = new Map(allRoles.map((r) => [r.name.toLowerCase(), r]));
  const roles: UserRole[] = [];
  const missing: string[] = [];
  for (const name of profile.roles) {
    const role = byName.get(name.toLowerCase());
    if (role) roles.push(role);
    else missing.push(name);
  }
  return { roles, missing };
};

/** The profile whose roles exactly equal the user's roles, if any. */
export const matchProfile = (
  userRoles: UserRole[],
  profiles: UserProfile[],
): UserProfile | undefined => {
  const have = new Set(userRoles.map((r) => r.name.toLowerCase()));
  return profiles.find((p) => {
    const want = new Set(p.roles.map((n) => n.toLowerCase()));
    return want.size === have.size && [...want].every((n) => have.has(n));
  });
};
