import DashboardLayout from '../../components/DashboardLayout.jsx';
import CampusNavigationView from '../../components/CampusNavigationView.jsx';
import { STUDENT_NAV_ITEMS } from './StudentDashboard.jsx';

export default function StudentNavigationPage() {
  return (
    <DashboardLayout
      role="student"
      pageTitle="College Navigation"
      navItems={STUDENT_NAV_ITEMS}
    >
      <CampusNavigationView />
    </DashboardLayout>
  );
}
