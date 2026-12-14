import {
  matchProfile,
  resolveProfileRoles,
  UserProfile,
} from '../userProfiles';

const roles = [
  { uuid: '1', name: 'Doctor' },
  { uuid: '2', name: 'Clinical-App' },
  { uuid: '3', name: 'Provider' },
];
const nurse: UserProfile = {
  id: 'nurse',
  label: 'Nurse',
  roles: ['Clinical-App', 'Provider'],
};
const doctor: UserProfile = {
  id: 'doctor',
  label: 'Doctor',
  roles: ['Doctor'],
};

describe('userProfiles', () => {
  it('resolves role names to server roles, ignoring case', () => {
    const result = resolveProfileRoles(
      { ...nurse, roles: ['clinical-app', 'PROVIDER'] },
      roles,
    );
    expect(result.roles.map((r) => r.uuid)).toEqual(['2', '3']);
    expect(result.missing).toEqual([]);
  });

  it('reports roles the server does not have', () => {
    const result = resolveProfileRoles(
      { ...nurse, roles: ['Clinical-App', 'User Manager'] },
      roles,
    );
    expect(result.roles).toHaveLength(1);
    expect(result.missing).toEqual(['User Manager']);
  });

  it('matches a user whose roles equal a profile', () => {
    expect(matchProfile([roles[2], roles[1]], [doctor, nurse])).toBe(nurse);
  });

  it('does not match when the user has extra or fewer roles', () => {
    expect(matchProfile([roles[1]], [doctor, nurse])).toBeUndefined();
    expect(matchProfile([roles[0], roles[2]], [doctor, nurse])).toBeUndefined();
    expect(matchProfile([], [doctor, nurse])).toBeUndefined();
  });
});
