import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import DashboardLayout from './layouts/DashboardLayout';
import Dashboard from './pages/Dashboard';
import Members from './pages/Members';
import AddMember from './pages/AddMember';
import MemberDetails from './pages/MemberDetails';
import ExpiringMembers from './pages/ExpiringMembers';
import Payments from './pages/Payments';
import Attendance from './pages/Attendance';
import Reports from './pages/Reports';
import InvoiceManagement from './pages/InvoiceManagement';
import DownloadCenter from './pages/DownloadCenter';
import AdminLogin from './admin/AdminLogin';
import ProtectedAdminRoute from './admin/ProtectedAdminRoute';
import AdminLayout from './admin/AdminLayout';
import AdminDashboard from './admin/AdminDashboard';
import GymManagement from './admin/GymManagement';
import SubscriptionManagement from './admin/SubscriptionManagement';
import { AuthProvider } from './context/AuthContext';
import { TenantProvider } from './tenant/TenantContext';
import TenantLogin from './auth/TenantLogin';
import ForgotPassword from './auth/ForgotPassword';
import Unauthorized from './auth/Unauthorized';
import ProtectedRoleRoute from './auth/ProtectedRoleRoute';
import ReceptionistManagement from './gym/ReceptionistManagement';
import BrandingSettings from './settings/BrandingSettings';
import TrialMembers from './crm/trial-members/TrialMembers';
import TrialAttendanceDashboard from './attendance/pages/TrialAttendanceDashboard';
import TrialConversionDashboard from './crm/pages/TrialConversionDashboard';
import CrmIntelligenceDashboard from './crm/intelligence/CrmIntelligenceDashboard';

function App() {
  return (
    <TenantProvider>
      <AuthProvider>
        <Router>
        <Toaster position="top-right" />
        <Routes>
          <Route path="/login" element={<TenantLogin mode="owner" />} />
          <Route path="/receptionist/login" element={<TenantLogin mode="receptionist" />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/unauthorized" element={<Unauthorized />} />
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route path="/admin" element={<ProtectedAdminRoute />}>
            <Route element={<AdminLayout />}>
              <Route index element={<AdminDashboard />} />
              <Route path="gyms" element={<GymManagement />} />
              <Route path="subscriptions" element={<SubscriptionManagement />} />
            </Route>
          </Route>
          <Route path="/" element={<ProtectedRoleRoute roles={['GYM_OWNER', 'RECEPTIONIST']} />}>
            <Route element={<DashboardLayout />}>
              <Route index element={<Dashboard />} />
              <Route path="members" element={<Members />} />
              <Route path="members/:id" element={<MemberDetails />} />
              <Route path="add-member" element={<AddMember />} />
              <Route path="expiring" element={<ExpiringMembers />} />
              <Route path="crm/trials" element={<TrialMembers />} />
              <Route path="crm/conversions" element={<ProtectedRoleRoute roles={['GYM_OWNER']} />}>
                <Route index element={<TrialConversionDashboard />} />
              </Route>
              <Route path="crm/intelligence" element={<CrmIntelligenceDashboard />} />
              <Route path="attendance/trials" element={<TrialAttendanceDashboard />} />
              <Route path="payments" element={<Payments />} />
              <Route path="invoices" element={<InvoiceManagement />} />
              <Route path="attendance" element={<Attendance />} />
              <Route path="reports" element={<Reports />} />
              <Route path="downloads" element={<DownloadCenter />} />
              <Route path="receptionists" element={<ProtectedRoleRoute roles={['GYM_OWNER']} />}>
                <Route index element={<ReceptionistManagement />} />
              </Route>
              <Route path="settings/branding" element={<ProtectedRoleRoute roles={['GYM_OWNER']} />}>
                <Route index element={<BrandingSettings />} />
              </Route>
            </Route>
          </Route>
        </Routes>
        </Router>
      </AuthProvider>
    </TenantProvider>
  );
}

export default App;
