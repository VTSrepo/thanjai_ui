import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useUser, ROLE, canUse } from "./UserContext";

// Pages tried in order when the role has no Dashboard / Batches / Indents
const FIRST_SCREENS = [
  [["SUB_ORDERS", "SUB_SETUP", "SUB_CUSTOMERS", "SUB_KITCHEN"], "/meals/admin"],
  [["RES_BOOKINGS"], "/reservations"], [["RES_SETUP"], "/reservations/setup"], [["RES_REPORTS"], "/reservations/reports"],
  [["PAYMENTS"], "/payments"], [["INVENTORY"], "/inventory"], [["TIMESHEET"], "/ts"],
  [["M_PRODUCT"], "/product-master"], [["M_USER"], "/user"], [["M_EMPLOYEE"], "/employee"], [["M_BRANCH"], "/branch"],
  [["M_CATEGORY"], "/category"], [["M_ROLE"], "/roles"], [["STOCK_IMPORT"], "/stock-import"],
  [["R_PRODUCTION"], "/reports"], [["R_INDENT"], "/indent"], [["R_INVOICES"], "/invoices"], [["R_BATCH"], "/batch-reports"],
];

/** First staff-app page (not Meals admin) the role can open, or null - for the "Open the staff app" link in Meals admin. */
export const staffHomeFor = (user) => {
  if (!user) return null;
  if (user.user_type === ROLE.ADMIN || canUse(user, "DASHBOARD")) return "/admin";
  if ([ROLE.BRANCH, ROLE.EXTERNAL].includes(user.user_type)) return "/home";
  if (user.user_type === ROLE.KITCHEN) return "/indents";
  if (canUse(user, "BATCHES")) return "/batches";
  if (canUse(user, "INDENTS")) return "/indents";
  const hit = FIRST_SCREENS.find(([sc, path]) => path !== "/meals/admin" && sc.some((x) => canUse(user, x)));
  return hit ? hit[1] : null;
};

// First screen after login
export const landingFor = (user) => {
  switch (user?.user_type) {
    case ROLE.BRANCH:
    case ROLE.EXTERNAL: return "/home";
    case ROLE.KITCHEN: return "/indents";
    default:
      if (canUse(user, "DASHBOARD")) return "/admin";
      if (canUse(user, "BATCHES")) return "/batches";
      if (canUse(user, "INDENTS")) return "/indents";
      // otherwise the first screen the role can open (a role with only Meals + Product Master went to Change password)
      return (FIRST_SCREENS.find(([sc]) => sc.some((x) => canUse(user, x))) || [null, "/change-password"])[1];
  }
};

/**
 * <Guard roles={["B"]} screens={["PAYMENTS"]}> - requires login; passes when the user type is in roles
 * OR the user's role can open one of the screens (admin always passes). Neither given = any logged-in user.
 * Users flagged by an admin reset are sent to Change password first.
 */
export const Guard = ({ roles, screens, children }) => {
  const { user } = useUser();
  const location = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (user.must_change_pwd && location.pathname !== "/change-password") return <Navigate to="/change-password" replace state={{ from: location.pathname }} />;
  const limited = (roles && roles.length) || (screens && screens.length);
  const allowed = !limited || user.user_type === ROLE.ADMIN || (roles || []).includes(user.user_type)
    || (screens || []).some((s) => canUse(user, s));
  if (!allowed) {
    const home = landingFor(user);
    return home === location.pathname ? <Navigate to="/change-password" replace /> : <Navigate to={home} replace />;
  }
  return children;
};
