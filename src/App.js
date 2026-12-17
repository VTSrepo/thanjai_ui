import React, { Suspense, lazy } from "react";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import { Container, CssBaseline, ThemeProvider } from "@mui/material";
import appTheme from "./utilities/theme";
import { UserProvider, useUser, ROLE } from "./utilities/UserContext";
import { Guard, landingFor } from "./utilities/routes";
import ToastProvider from "./components/ToastProvider";
import Loader from "./components/Loader";
import Login from "./pages/Login";

// Each screen loads only when first opened (keeps the first download small on phones)
const Home = lazy(() => import("./pages/Home"));
const Admin = lazy(() => import("./pages/Admin"));
const Reports = lazy(() => import("./pages/Reports"));
const Employee = lazy(() => import("./pages/Employee"));
const ProductForm = lazy(() => import("./pages/ProductForm"));
const ProductMaster = lazy(() => import("./pages/ProductMaster"));
const IndentMaster = lazy(() => import("./pages/IndentMaster"));
const ProductionMonitor = lazy(() => import("./pages/ProductionMonitor"));
const ProductionMonitorForm = lazy(() => import("./pages/ProductionMonitorForm"));
const TimesheetListing = lazy(() => import("./pages/TimesheetListing"));
const TimesheetForm = lazy(() => import("./pages/TimesheetForm"));
const CreateEmployeeForm = lazy(() => import("./pages/CreateEmployeeForm"));
const CreateUserForm = lazy(() => import("./pages/CreateUserForm"));
const User = lazy(() => import("./pages/User"));
const Category = lazy(() => import("./pages/Category"));
const CreateCategoryForm = lazy(() => import("./pages/CreateCategoryForm"));
const IndentReports = lazy(() => import("./pages/IndentReports"));
const Branch = lazy(() => import("./pages/Branch"));
const BranchForm = lazy(() => import("./pages/BranchForm"));
const InvoiceReport = lazy(() => import("./pages/InvoiceReport"));
const Payments = lazy(() => import("./pages/Payments"));
const MyInvoices = lazy(() => import("./pages/MyInvoices"));
const ChangePassword = lazy(() => import("./pages/ChangePassword"));
const RoleMaster = lazy(() => import("./pages/RoleMaster"));
const Batches = lazy(() => import("./pages/Batches"));
const Inventory = lazy(() => import("./pages/Inventory"));
const StockImport = lazy(() => import("./pages/StockImport"));
const ProductImport = lazy(() => import("./pages/ProductImport"));
const BatchReports = lazy(() => import("./pages/BatchReports"));
// Weekly Meals admin: its own site area (own sign-in, top bar and tabs), separate from the staff Indent app
const MealsAdmin = lazy(() => import("./pages/online/MealsAdmin"));
// public online shop (weekly meals) - its own login, no staff guard
const ShopHome = lazy(() => import("./pages/shop/ShopHome"));
const ShopOrder = lazy(() => import("./pages/shop/ShopOrder"));
const ShopDone = lazy(() => import("./pages/shop/ShopDone"));
const ShopLogin = lazy(() => import("./pages/shop/ShopLogin"));
const ShopAccount = lazy(() => import("./pages/shop/ShopAccount"));
const Help = lazy(() => import("./pages/Help"));
// public table reservations - no login
const ReserveHome = lazy(() => import("./pages/reserve/ReserveHome"));
const ReserveBooking = lazy(() => import("./pages/reserve/ReserveBooking"));
// staff reservations
const Reservations = lazy(() => import("./pages/reservations/Reservations"));
const ReservationReports = lazy(() => import("./pages/reservations/ReservationReports"));
const ReservationSetup = lazy(() => import("./pages/reservations/ReservationSetup"));

const { BRANCH: B, KITCHEN: K, EXTERNAL: X } = ROLE;

// path, component, user types allowed, screens allowed (Role Master). Both empty = any logged-in user.
const ROUTES = [
  ["/home", Home, [B, X], ["HOME"]],
  ["/admin", Admin, [], ["DASHBOARD"]],
  ["/indents", IndentMaster, null, null],
  ["/change-password", ChangePassword, null, null],
  ["/production-monitor", ProductionMonitor, [K], []],
  ["/job-create", ProductionMonitorForm, [K], []],
  ["/ts", TimesheetListing, [K], ["TIMESHEET"]],
  ["/ts-create", TimesheetForm, [K], ["TIMESHEET"]],
  ["/employee", Employee, [], ["M_EMPLOYEE"]],
  ["/employee-create", CreateEmployeeForm, [], ["M_EMPLOYEE"]],
  ["/product-master", ProductMaster, [], ["M_PRODUCT"]],
  ["/product-create", ProductForm, [], ["M_PRODUCT"]],
  ["/user", User, [], ["M_USER"]],
  ["/create-user", CreateUserForm, [], ["M_USER"]],
  ["/category", Category, [], ["M_CATEGORY"]],
  ["/create-category", CreateCategoryForm, [], ["M_CATEGORY"]],
  ["/branch", Branch, [], ["M_BRANCH"]],
  ["/branch-form", BranchForm, [], ["M_BRANCH"]],
  ["/roles", RoleMaster, [], ["M_ROLE"]],
  ["/reports", Reports, [], ["R_PRODUCTION"]],
  ["/indent", IndentReports, [], ["R_INDENT"]],
  ["/invoices", InvoiceReport, [], ["R_INVOICES"]],
  ["/payments", Payments, [], ["PAYMENTS"]],
  ["/my-invoices", MyInvoices, [B, X], ["MY_INVOICES"]],
  ["/batches", Batches, [], ["BATCHES"]],
  ["/inventory", Inventory, [K], ["INVENTORY"]],
  ["/stock-import", StockImport, [], ["STOCK_IMPORT"]],
  ["/product-import", ProductImport, [], ["M_PRODUCT"]],
  ["/batch-reports", BatchReports, [], ["R_BATCH"]],
  ["/reservations", Reservations, [], ["RES_BOOKINGS"]],
  ["/reservations/reports", ReservationReports, [], ["RES_REPORTS", "RES_BOOKINGS"]],
  ["/reservations/setup", ReservationSetup, [], ["RES_SETUP"]],
];

const SHOP_ROUTES = [
  ["/meals", ShopHome], ["/meals/order", ShopOrder], ["/meals/done", ShopDone], ["/meals/login", ShopLogin], ["/meals/account", ShopAccount],
  ["/reserve", ReserveHome], ["/reserve/booking/:token", ReserveBooking],
];

// old staff-app addresses of the online screens now open the Meals admin
const OLD_ONLINE = [["/online/orders", "orders"], ["/online/menu", "menu"], ["/online/setup", "setup"], ["/online/customers", "customers"]];
const ToMealsAdmin = ({ tab }) => {
  const { search } = useLocation();
  return <Navigate to={`/meals/admin/${tab}${search}`} replace />;
};

const Start = () => {
  const { user } = useUser();
  return <Navigate to={user ? landingFor(user) : "/login"} replace />;
};

function App() {
  return (
    <ThemeProvider theme={appTheme}>
      <CssBaseline />
      <ToastProvider>
        <UserProvider>
          <Container maxWidth={false} disableGutters>
            <Suspense fallback={<Loader />}>
              <Routes>
                <Route path="/login" element={<Login />} />
                {SHOP_ROUTES.map(([path, Page]) => <Route key={path} path={path} element={<Page />} />)}
                <Route path="/help" element={<Help />} />
                <Route path="/meals/admin" element={<MealsAdmin />} />
                <Route path="/meals/admin/:tab" element={<MealsAdmin />} />
                {OLD_ONLINE.map(([path, tab]) => <Route key={path} path={path} element={<ToMealsAdmin tab={tab} />} />)}
                {ROUTES.map(([path, Page, roles, screens]) => (
                  <Route key={path} path={path} element={<Guard roles={roles} screens={screens}><Page /></Guard>} />
                ))}
                <Route path="*" element={<Start />} />
              </Routes>
            </Suspense>
          </Container>
        </UserProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

export default App;
