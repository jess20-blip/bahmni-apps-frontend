import './commonSearch';
import './patientList';

export {
  registerSearchWidget,
  getSearchWidget,
  clearSearchWidgetRegistry,
  type SearchWidget,
} from './registry';

export type { SearchWidgetProps } from './models';

export { CommonSearchWidget } from './commonSearch';

export { PatientListTabLabel, usePatientList } from './patientList';
