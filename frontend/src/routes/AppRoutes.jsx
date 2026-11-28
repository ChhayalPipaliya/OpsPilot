import React from "react";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import { MainLayout } from "../layouts/MainLayout";
import { AuthLayout } from "../layouts/AuthLayout";
import { AppLayout } from "../layouts/AppLayout";
import { TechnicianLayout } from "../layouts/TechnicianLayout";
import { PlatformLayout } from "../layouts/PlatformLayout";
import { LandingPage } from "../pages/Landing";
import { PricingPage } from "../pages/Public/PricingPage";
import { PrivacyPolicy } from "../pages/Public/PrivacyPolicy";
import { TermsOfService } from "../pages/Public/TermsOfService";
import { RefundPolicy } from "../pages/Public/RefundPolicy";
import { ContactSupport } from "../pages/Public/ContactSupport";
import { Login } from "../pages/Auth/Login";
import { Register } from "../pages/Auth/Register";
import { ForgotPassword } from "../pages/Auth/ForgotPassword";
import { Onboarding } from "../pages/Onboarding/Onboarding";
import { Dashboard } from "../pages/Dashboard/Dashboard";
import { CustomerList } from "../pages/Customers/CustomerList";
import { CustomerDetails } from "../pages/Customers/CustomerDetails";
import { ServiceRequestList } from "../pages/ServiceRequests/ServiceRequestList";
import { ServiceRequestCreate } from "../pages/ServiceRequests/ServiceRequestCreate";
import { ServiceRequestDetails } from "../pages/ServiceRequests/ServiceRequestDetails";
import { QuotationList } from "../pages/Quotations/QuotationList";
import { QuotationCreate } from "../pages/Quotations/QuotationCreate";
import { QuotationDetails } from "../pages/Quotations/QuotationDetails";
import { JobList } from "../pages/Jobs/JobList";
import { JobDetails } from "../pages/Jobs/JobDetails";
import { InvoiceList } from "../pages/Invoices/InvoiceList";
import { InvoiceDetails } from "../pages/Invoices/InvoiceDetails";
import { ReconciliationView } from "../pages/Invoices/ReconciliationView";
import { NotificationSettings } from "../pages/Settings/NotificationSettings";
import { AutomationSettings } from "../pages/Settings/AutomationSettings";
import { SubscriptionSettings } from "../pages/Settings/SubscriptionSettings";
import { ServiceCoverageSettings } from "../pages/Settings/ServiceCoverageSettings";
import { WhatsAppSettings } from "../pages/Settings/WhatsAppSettings";
import { WhatsAppInbox } from "../pages/WhatsApp/WhatsAppInbox";
import { DeliveryLogs } from "../pages/Notifications/DeliveryLogs";
import { TechnicianHome } from "../pages/Technician/TechnicianHome";
import { TechnicianJobList } from "../pages/Technician/TechnicianJobList";
import { TechnicianJobDetail } from "../pages/Technician/TechnicianJobDetail";
import { TechnicianHistory } from "../pages/Technician/TechnicianHistory";
import { TechnicianProfile } from "../pages/Technician/TechnicianProfile";
import { PartsList } from "../pages/Inventory/PartsList";
import { PartDetail } from "../pages/Inventory/PartDetail";
import { ConsumptionReport } from "../pages/Inventory/ConsumptionReport";
import { ExpenseList } from "../pages/Expenses/ExpenseList";
import { ExpenseSummary } from "../pages/Expenses/ExpenseSummary";
import { ReviewManagement } from "../pages/Reviews/ReviewManagement";
import { FeatureGate } from "../components/subscription/FeatureGate";
import { PlatformDashboard } from "../pages/Platform/PlatformDashboard";
import { OrganizationList } from "../pages/Platform/Organizations/OrganizationList";
import { OrganizationDetail } from "../pages/Platform/Organizations/OrganizationDetail";
import { PlanManagement } from "../pages/Platform/Plans/PlanManagement";
import { SubscriptionList } from "../pages/Platform/Subscriptions/SubscriptionList";
import { PlatformUsage } from "../pages/Platform/Usage/PlatformUsage";
import { EntitlementManagement } from "../pages/Platform/Entitlements/EntitlementManagement";
import { BusinessTypeManagement } from "../pages/Platform/BusinessTypes/BusinessTypeManagement";
import { PlatformAuditLogs } from "../pages/Platform/AuditLogs/PlatformAuditLogs";
import { PlatformHealth } from "../pages/Platform/Health/PlatformHealth";
import { DemoWorkspaces } from "../pages/Platform/Demo/DemoWorkspaces";
import { PlatformSettings } from "../pages/Platform/Settings/PlatformSettings";
import { CustomerLayout } from "../layouts/CustomerLayout";
import { CustomerDashboard } from "../pages/Customer/CustomerDashboard";
import { CustomerProfile } from "../pages/Customer/CustomerProfile";
import { CustomerBooking } from "../pages/Customer/CustomerBooking";
import { CustomerRequestList } from "../pages/Customer/CustomerRequestList";
import { CustomerRequestDetails } from "../pages/Customer/CustomerRequestDetails";
import { CustomerJobs } from "../pages/Customer/CustomerJobs";
import { CustomerJobDetails } from "../pages/Customer/CustomerJobDetails";
import { CustomerQuotations } from "../pages/Customer/CustomerQuotations";
import { CustomerQuotationDetails } from "../pages/Customer/CustomerQuotationDetails";
import CustomerHistory from "../pages/Customer/CustomerHistory";
import CustomerInvoices from "../pages/Customer/CustomerInvoices";
import CustomerInvoiceDetails from "../pages/Customer/CustomerInvoiceDetails";
import CustomerPayments from "../pages/Customer/CustomerPayments";

import { useAuth } from "../context/AuthContext";
import { Loader } from "../components/ui";

const ProtectedRoute = ({
  children,
  allowPlatformAdmin = false,
  allowedRoles,
}) => {
  const { isAuthenticated, user, loading } = useAuth();
  const location = useLocation();

  if (loading && !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <Loader size="lg" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (user?.role === "PLATFORM_ADMIN" && !allowPlatformAdmin) {
    return <Navigate to="/platform" replace />;
  }

  if (user?.role === "CUSTOMER") {
    if (!allowedRoles || !allowedRoles.includes("CUSTOMER")) {
      return <Navigate to="/customer" replace />;
    }
  }

  if (allowedRoles && !allowedRoles.includes(user?.role)) {
    if (user?.role === "CUSTOMER") return <Navigate to="/customer" replace />;
    if (user?.role === "TECHNICIAN")
      return <Navigate to="/technician" replace />;
    return <Navigate to="/dashboard" replace />;
  }

  return children;
};

const OWNER_ONLY_ROLES = ["OWNER"];
const ADMIN_ROLES = ["OWNER", "ADMIN"];
const DISPATCHER_ROLES = ["OWNER", "ADMIN", "DISPATCHER"];
const JOB_INVOICE_ROLES = [
  "OWNER",
  "ADMIN",
  "DISPATCHER",
  "ACCOUNTANT",
  "TECHNICIAN",
];
const EXPENSE_ADMIN_ROLES = ["OWNER", "ADMIN", "ACCOUNTANT"];
const RECONCILIATION_ROLES = ["OWNER", "ADMIN", "ACCOUNTANT"];

const DashboardRoute = () => {
  const { user } = useAuth();
  if (user?.role === "PLATFORM_ADMIN") {
    return <Navigate to="/platform" replace />;
  }
  if (user?.role === "TECHNICIAN") {
    return <Navigate to="/technician" replace />;
  }
  if (user?.role === "CUSTOMER") {
    return <Navigate to="/customer" replace />;
  }
  return <Dashboard />;
};

export const AppRoutes = () => {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route path="/" element={<LandingPage />} />
        <Route path="/pricing" element={<PricingPage />} />
        <Route path="/marketplace/*" element={<Navigate to="/" replace />} />
        <Route path="/privacy" element={<PrivacyPolicy />} />
        <Route path="/terms" element={<TermsOfService />} />
        <Route path="/refund-policy" element={<RefundPolicy />} />
        <Route path="/contact" element={<ContactSupport />} />
      </Route>
      <Route
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/dashboard" element={<DashboardRoute />} />
        <Route
          path="/dashboard/owner"
          element={
            <ProtectedRoute allowedRoles={OWNER_ONLY_ROLES}>
              <DashboardRoute />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard/admin"
          element={
            <ProtectedRoute allowedRoles={["ADMIN"]}>
              <DashboardRoute />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard/dispatcher"
          element={
            <ProtectedRoute allowedRoles={["DISPATCHER"]}>
              <DashboardRoute />
            </ProtectedRoute>
          }
        />
        <Route
          path="/onboarding"
          element={
            <ProtectedRoute allowedRoles={OWNER_ONLY_ROLES}>
              <Onboarding />
            </ProtectedRoute>
          }
        />
        <Route
          path="/customers"
          element={
            <ProtectedRoute allowedRoles={DISPATCHER_ROLES}>
              <CustomerList />
            </ProtectedRoute>
          }
        />
        <Route
          path="/customers/:id"
          element={
            <ProtectedRoute allowedRoles={DISPATCHER_ROLES}>
              <CustomerDetails />
            </ProtectedRoute>
          }
        />
        <Route
          path="/service-requests"
          element={
            <ProtectedRoute allowedRoles={DISPATCHER_ROLES}>
              <ServiceRequestList />
            </ProtectedRoute>
          }
        />
        <Route
          path="/service-requests/new"
          element={
            <ProtectedRoute allowedRoles={DISPATCHER_ROLES}>
              <ServiceRequestCreate />
            </ProtectedRoute>
          }
        />
        <Route
          path="/service-requests/:id"
          element={
            <ProtectedRoute allowedRoles={DISPATCHER_ROLES}>
              <ServiceRequestDetails />
            </ProtectedRoute>
          }
        />
        <Route
          path="/quotations"
          element={
            <ProtectedRoute allowedRoles={DISPATCHER_ROLES}>
              <QuotationList />
            </ProtectedRoute>
          }
        />
        <Route
          path="/quotations/new"
          element={
            <ProtectedRoute allowedRoles={DISPATCHER_ROLES}>
              <QuotationCreate />
            </ProtectedRoute>
          }
        />
        <Route
          path="/quotations/:id"
          element={
            <ProtectedRoute allowedRoles={JOB_INVOICE_ROLES}>
              <QuotationDetails />
            </ProtectedRoute>
          }
        />
        <Route
          path="/jobs"
          element={
            <ProtectedRoute allowedRoles={JOB_INVOICE_ROLES}>
              <JobList />
            </ProtectedRoute>
          }
        />
        <Route
          path="/jobs/:id"
          element={
            <ProtectedRoute allowedRoles={JOB_INVOICE_ROLES}>
              <JobDetails />
            </ProtectedRoute>
          }
        />
        <Route
          path="/inventory"
          element={
            <ProtectedRoute allowedRoles={ADMIN_ROLES}>
              <FeatureGate
                feature="inventory_enabled"
                featureName="Inventory & Stock Master"
                requiredPlan="Growth"
              >
                <PartsList />
              </FeatureGate>
            </ProtectedRoute>
          }
        />
        <Route
          path="/inventory/consumption"
          element={
            <ProtectedRoute allowedRoles={ADMIN_ROLES}>
              <FeatureGate
                feature="inventory_enabled"
                featureName="Inventory Consumption Reports"
                requiredPlan="Growth"
              >
                <ConsumptionReport />
              </FeatureGate>
            </ProtectedRoute>
          }
        />
        <Route
          path="/inventory/:id"
          element={
            <ProtectedRoute allowedRoles={ADMIN_ROLES}>
              <FeatureGate
                feature="inventory_enabled"
                featureName="Inventory & Stock Master"
                requiredPlan="Growth"
              >
                <PartDetail />
              </FeatureGate>
            </ProtectedRoute>
          }
        />
        <Route
          path="/expenses"
          element={
            <ProtectedRoute allowedRoles={EXPENSE_ADMIN_ROLES}>
              <FeatureGate
                feature="expenses_enabled"
                featureName="Expense Management"
                requiredPlan="Growth"
              >
                <ExpenseList />
              </FeatureGate>
            </ProtectedRoute>
          }
        />
        <Route
          path="/expenses/summary"
          element={
            <ProtectedRoute allowedRoles={EXPENSE_ADMIN_ROLES}>
              <FeatureGate
                feature="expenses_enabled"
                featureName="Financial Expense Summary"
                requiredPlan="Growth"
              >
                <ExpenseSummary />
              </FeatureGate>
            </ProtectedRoute>
          }
        />
        <Route
          path="/reviews"
          element={
            <ProtectedRoute allowedRoles={ADMIN_ROLES}>
              <FeatureGate
                feature="ratings_enabled"
                featureName="Customer Ratings & Reviews"
                requiredPlan="Starter"
              >
                <ReviewManagement />
              </FeatureGate>
            </ProtectedRoute>
          }
        />
        <Route
          path="/invoices"
          element={
            <ProtectedRoute allowedRoles={JOB_INVOICE_ROLES}>
              <InvoiceList />
            </ProtectedRoute>
          }
        />
        <Route
          path="/invoices/:id"
          element={
            <ProtectedRoute allowedRoles={JOB_INVOICE_ROLES}>
              <InvoiceDetails />
            </ProtectedRoute>
          }
        />
        <Route
          path="/reconciliation"
          element={
            <ProtectedRoute allowedRoles={RECONCILIATION_ROLES}>
              <ReconciliationView />
            </ProtectedRoute>
          }
        />
        <Route
          path="/settings/notifications"
          element={
            <ProtectedRoute allowedRoles={ADMIN_ROLES}>
              <NotificationSettings />
            </ProtectedRoute>
          }
        />
        <Route
          path="/settings/whatsapp"
          element={
            <ProtectedRoute allowedRoles={ADMIN_ROLES}>
              <WhatsAppSettings />
            </ProtectedRoute>
          }
        />
        <Route
          path="/whatsapp/inbox"
          element={
            <ProtectedRoute allowedRoles={DISPATCHER_ROLES}>
              <WhatsAppInbox />
            </ProtectedRoute>
          }
        />
        <Route
          path="/settings/automations"
          element={
            <ProtectedRoute allowedRoles={ADMIN_ROLES}>
              <AutomationSettings />
            </ProtectedRoute>
          }
        />
        <Route
          path="/settings/subscription"
          element={
            <ProtectedRoute allowedRoles={OWNER_ONLY_ROLES}>
              <SubscriptionSettings />
            </ProtectedRoute>
          }
        />
        <Route
          path="/settings/service-area"
          element={
            <ProtectedRoute allowedRoles={ADMIN_ROLES}>
              <ServiceCoverageSettings />
            </ProtectedRoute>
          }
        />
        <Route
          path="/notifications/logs"
          element={
            <ProtectedRoute allowedRoles={ADMIN_ROLES}>
              <DeliveryLogs />
            </ProtectedRoute>
          }
        />
      </Route>
      <Route
        path="/technician"
        element={
          <ProtectedRoute allowedRoles={["TECHNICIAN"]}>
            <TechnicianLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<TechnicianHome />} />
        <Route path="jobs" element={<TechnicianJobList />} />
        <Route path="jobs/:id" element={<TechnicianJobDetail />} />
        <Route path="history" element={<TechnicianHistory />} />
        <Route path="profile" element={<TechnicianProfile />} />
      </Route>
      <Route
        path="/platform"
        element={
          <ProtectedRoute
            allowPlatformAdmin={true}
            allowedRoles={["PLATFORM_ADMIN"]}
          >
            <PlatformLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<PlatformDashboard />} />
        <Route path="organizations" element={<OrganizationList />} />
        <Route path="organizations/:id" element={<OrganizationDetail />} />
        <Route path="plans" element={<PlanManagement />} />
        <Route path="subscriptions" element={<SubscriptionList />} />
        <Route path="usage" element={<PlatformUsage />} />
        <Route path="entitlements" element={<EntitlementManagement />} />
        <Route path="business-types" element={<BusinessTypeManagement />} />
        <Route path="audit-logs" element={<PlatformAuditLogs />} />
        <Route path="health" element={<PlatformHealth />} />
        <Route path="demo" element={<DemoWorkspaces />} />
        <Route path="settings" element={<PlatformSettings />} />
      </Route>
      <Route
        path="/customer"
        element={
          <ProtectedRoute allowedRoles={["CUSTOMER"]}>
            <CustomerLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<CustomerDashboard />} />
        <Route path="book" element={<CustomerBooking />} />
        <Route path="requests" element={<CustomerRequestList />} />
        <Route path="requests/:id" element={<CustomerRequestDetails />} />
        <Route path="jobs" element={<CustomerJobs />} />
        <Route path="jobs/:id" element={<CustomerJobDetails />} />
        <Route path="quotations" element={<CustomerQuotations />} />
        <Route path="quotations/:id" element={<CustomerQuotationDetails />} />
        <Route path="invoices" element={<CustomerInvoices />} />
        <Route path="invoices/:id" element={<CustomerInvoiceDetails />} />
        <Route path="payments" element={<CustomerPayments />} />
        <Route path="history" element={<CustomerHistory />} />
        <Route path="profile" element={<CustomerProfile />} />
      </Route>
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};

export default AppRoutes;
