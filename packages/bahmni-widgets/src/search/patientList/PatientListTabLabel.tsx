import { type SearchExtensionParam } from '@bahmni/services';
import { usePatientList } from './usePatientList';

interface PatientListTabLabelProps {
  label: string;
  extensionParams?: SearchExtensionParam;
}

/** Tab title with the number of patients in the list, e.g. "Active (3)". */
const PatientListTabLabel = ({
  label,
  extensionParams,
}: PatientListTabLabelProps) => {
  const { data } = usePatientList(extensionParams?.queryName ?? '');
  return <span>{data ? `${label} (${data.length})` : label}</span>;
};

export default PatientListTabLabel;
