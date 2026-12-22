import DashboardLayout from '../../components/DashboardLayout.jsx';
import CampusNavigationView from '../../components/CampusNavigationView.jsx';
import { FACULTY_NAV_ITEMS } from './FacultyDashboard.jsx';

export default function FacultyNavigationPage() {
  return (
    <DashboardLayout
      role="faculty"
      pageTitle="College Navigation"
      navItems={FACULTY_NAV_ITEMS}
    >
      <CampusNavigationView />
    </DashboardLayout>
  );
}
