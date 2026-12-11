/** One row returned by the bahmnicore SQL patient searches (activePatients etc.). */
export interface PatientListRow {
  name: string;
  identifier: string;
  extraIdentifierVal?: string | null;
  uuid: string;
  activeVisitUuid?: string | null;
  hasBeenAdmitted?: string | boolean | null;
}
