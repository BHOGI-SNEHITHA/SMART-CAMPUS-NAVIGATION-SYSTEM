import { Navigate, useNavigate } from 'react-router-dom';
import { IdCard } from 'lucide-react';
import LoginForm from '../../components/LoginForm.jsx';
import { useAuth } from '../../context/AuthContext.jsx';

export default function StudentLoginPage() {
  const { user, loading, loginStudent } = useAuth();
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

  const handleLogin = async (studentId, password) => {
    await loginStudent(studentId, password);
    navigate('/student/dashboard', { replace: true });
  };

  return (
    <LoginForm
      roleTitle="Student Portal"
      idLabel="Student ID"
      idPlaceholder="e.g., 24A51A04E5"
      idIcon={IdCard}
      heading="Student Login"
      subheading="Enter your Student ID and password provided by the Admin Panel."
      asideTitle="Welcome back, AITAM Student"
      asideDescription="Sign in with your assigned student account to access QR campus navigation and live faculty cabin availability."
      asideHighlights={[
        'College Navigation across blocks and labs',
        'Faculty Cabin Status & real-time availability',
        'Interactive AITAM Campus Blueprint map',
      ]}
      adminPanelLink={true}
      switchLabel="Are you a faculty member?"
      switchLinkText="Go to Faculty Login"
      switchTo="/faculty/login"
      onSubmitCredentials={handleLogin}
    />
  );
}
