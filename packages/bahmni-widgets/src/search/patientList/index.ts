import { registerSearchWidget } from '../registry';
import PatientListWidget from './PatientListWidget';

registerSearchWidget({
  key: 'patientList',
  component: PatientListWidget,
});

export { default as PatientListWidget } from './PatientListWidget';
export { default as PatientListTabLabel } from './PatientListTabLabel';
export { usePatientList } from './usePatientList';
export type { PatientListRow } from './models';
