import { Navigate, useNavigate } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import LoginForm from '../../components/LoginForm.jsx';
import { useAuth } from '../../context/AuthContext.jsx';

export default function AdminLoginPage() {
  const { user, loading, loginAdmin } = useAuth();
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

  const handleLogin = async (adminId, password) => {
    await loginAdmin(adminId, password);
    navigate('/admin/dashboard', { replace: true });
  };

  return (
    <LoginForm
      roleTitle="Admin Portal"
      idLabel="Admin ID"
      idPlaceholder="Enter your Admin ID"
      idIcon={ShieldCheck}
      heading="Admin Login"
      subheading="Sign in to manage AITAM campus locations, pathways, and QR codes."
      asideTitle="AITAM Campus Navigation Admin"
      asideDescription="Maintain the official SQLite campus location directory, connect building walkways, and generate printable QR signage for campus checkpoints."
      asideHighlights={[
        'Add, edit, or remove campus buildings & labs',
        'Interactive map coordinate picker & pathway editor',
        'Generate & print unique QR codes for every location',
      ]}
      switchLabel="Looking for student access?"
      switchLinkText="Go to Student Login"
      switchTo="/student/login"
      onSubmitCredentials={handleLogin}
    />
  );
}
