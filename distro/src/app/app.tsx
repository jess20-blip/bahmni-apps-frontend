import { Loading } from '@bahmni/design-system';
import { AppContextProvider } from '@bahmni/widgets';
import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router';

const HomeApp = lazy(() =>
  import('@bahmni/home-app').then((module) => ({ default: module.HomeApp })),
);
const NotFoundPage = lazy(() =>
  import('./NotFoundPage').then((module) => ({ default: module.NotFoundPage })),
);
const ClinicalApp = lazy(() =>
  import('@bahmni/clinical-app').then((module) => ({
    default: module.ClinicalApp,
  })),
);
const RegistrationApp = lazy(() =>
  import('@bahmni/registration-app').then((module) => ({
    default: module.RegistrationApp,
  })),
);
const AppointmentsApp = lazy(() =>
  import('@bahmni/appointments-app').then((module) => ({
    default: module.AppointmentsApp,
  })),
);
const PatientDocumentsApp = lazy(() =>
  import('@bahmni/patient-documents-app').then((module) => ({
    default: module.PatientDocumentsApp,
  })),
);
const AdminApp = lazy(() =>
  import('@bahmni/admin-app').then((module) => ({
    default: module.AdminApp,
  })),
);
const ReportsApp = lazy(() =>
  import('@bahmni/reports-app').then((module) => ({
    default: module.ReportsApp,
  })),
);

const APP_TITLES: Record<string, string> = {
  home: 'Home',
  clinical: 'Clinical',
  registration: 'Registration',
  appointments: 'Appointments',
  'patient-documents': 'Patient Documents',
  admin: 'Administration',
  reports: 'Reports',
};

function PageTitle() {
  const { pathname } = useLocation();
  useEffect(() => {
    const app = pathname.split('/').filter(Boolean)[0];
    const name = APP_TITLES[app];
    document.title = name ? `${name} · VitalNeuron` : 'VitalNeuron';
    document.documentElement.dataset.app = app ?? '';
  }, [pathname]);
  return null;
}

export function App() {
  return (
    <AppContextProvider>
      <PageTitle />
      <Suspense fallback={<Loading />}>
        <Routes>
          <Route index element={<Navigate to="/home/" replace />} />
          <Route path="/home/*" element={<HomeApp />} />
          <Route path="/clinical/*" element={<ClinicalApp />} />
          <Route path="/registration/*" element={<RegistrationApp />} />
          <Route path="/appointments/*" element={<AppointmentsApp />} />
          <Route
            path="/patient-documents/*"
            element={<PatientDocumentsApp />}
          />
          <Route path="/admin/*" element={<AdminApp />} />
          <Route path="/reports/*" element={<ReportsApp />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </AppContextProvider>
  );
}

export default App;
