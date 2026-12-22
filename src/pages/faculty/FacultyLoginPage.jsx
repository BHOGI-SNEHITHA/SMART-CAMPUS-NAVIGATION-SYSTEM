import { Navigate, useNavigate } from 'react-router-dom';
import { BadgeCheck } from 'lucide-react';
import LoginForm from '../../components/LoginForm.jsx';
import { useAuth } from '../../context/AuthContext.jsx';

export default function FacultyLoginPage() {
  const { user, loading, loginFaculty } = useAuth();
  const navigate = useNavigate();

  if (!loading && user) {
    const dest =
      user.role === 'admin'
        ? '/admin/dashboard'
        : user.role === 'faculty'
          ? '/faculty/dashboard'
          : '/student/dashboard';
    return <Navigate to={dest} replace />;
  }

  const handleLogin = async (facultyId, password) => {
    await loginFaculty(facultyId, password);
    navigate('/faculty/dashboard', { replace: true });
  };

  return (
    <LoginForm
      roleTitle="Faculty Portal"
      idLabel="Faculty ID"
      idPlaceholder="e.g., FAC2001"
      idIcon={BadgeCheck}
      heading="Faculty Login"
      subheading="Enter your Faculty ID and password provided by the Admin Panel."
      asideTitle="AITAM Faculty Digital Workspace"
      asideDescription="Sign in with your assigned faculty account to manage cabin availability updates and navigate AITAM campus blocks."
      asideHighlights={[
        'College Navigation across AITAM campus',
        'Update Cabin Availability in real time',
        'Interactive AITAM Campus Blueprint map',
      ]}
      adminPanelLink={true}
      switchLabel="Are you a student?"
      switchLinkText="Go to Student Login"
      switchTo="/student/login"
      onSubmitCredentials={handleLogin}
    />
  );
}
