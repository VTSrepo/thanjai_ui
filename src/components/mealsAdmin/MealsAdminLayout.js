import React, { useState } from "react";
import { Alert, AppBar, Box, Button, Card, CardContent, IconButton, Menu, MenuItem, Tab, Tabs, TextField, Toolbar, Typography, useMediaQuery } from "@mui/material";
import AccountCircle from "@mui/icons-material/AccountCircle";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import axios from "axios";
import { useUser, ROLE, canUse, rememberSignInPassword } from "../../utilities/UserContext";
import { API_URL } from "../../utilities/service";
import { staffHomeFor } from "../../utilities/routes";
import PasswordField from "../PasswordField";
import { guardClick, okToLeave } from "./unsaved";

/**
 * Weekly Meals admin - its own site area (like the Tanjo Foods admin), separate from the staff Indent app.
 * Same staff users and roles; each tab shows only when the user's role can open it.
 */
export const MEALS_TABS = [
  { key: "overview", label: "Overview", screens: ["SUB_ORDERS", "SUB_SETUP", "SUB_CUSTOMERS"] },
  { key: "orders", label: "Orders", screens: ["SUB_ORDERS"], noKitchen: true },
  { key: "kitchen", label: "Kitchen list", screens: ["SUB_KITCHEN", "SUB_ORDERS"] },
  { key: "menu", label: "Weekly menu", screens: ["SUB_SETUP"] },
  { key: "promos", label: "Discount codes", screens: ["SUB_SETUP"] },
  { key: "topups", label: "Top-ups", screens: ["SUB_SETUP"] },
  { key: "customers", label: "Subscribers", screens: ["SUB_CUSTOMERS"] },
  { key: "setup", label: "Shop setup", screens: ["SUB_SETUP"] },
];
export const MEALS_SCREENS = ["SUB_ORDERS", "SUB_SETUP", "SUB_CUSTOMERS", "SUB_KITCHEN"];

/** Tabs this user may open. Kitchen users never get the Orders tab (it has prices and addresses). */
export const mealsTabsFor = (user) => MEALS_TABS.filter((t) =>
  t.screens.some((s) => canUse(user, s)) && !(t.noKitchen && user?.user_type === ROLE.KITCHEN));

const BRAND = "#7a1f12";

const SignIn = () => {
  const { login } = useUser();
  const [v, setV] = useState({ user_id: "", pwd: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (!v.user_id.trim() || !v.pwd) return setError("Enter your user ID and password");
    setBusy(true); setError("");
    try {
      const { data } = await axios.post(`${API_URL}/login`, { user: { user_id: v.user_id.trim(), pwd: v.pwd } });
      if (data.user.must_change_pwd) rememberSignInPassword(v.pwd);
      login(data.user, data.token);
    } catch (err) {
      setError(err.response?.data?.message || "Could not reach the server. Please try again.");
    } finally { setBusy(false); }
  };
  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "#f6f2ec", display: "flex", alignItems: "center", justifyContent: "center", p: 2 }}>
      <Card component="form" onSubmit={submit} sx={{ width: "100%", maxWidth: 390, borderRadius: 4, boxShadow: 4 }}>
        <CardContent sx={{ p: 4 }}>
          <Box component="img" src={`${process.env.PUBLIC_URL || ""}/logo.png`} alt="" sx={{ height: 48, mb: 1 }} />
          <Typography variant="h5" fontWeight={800}>Weekly Meals admin</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>Sign in with your staff user ID</Typography>
          <TextField fullWidth label="User ID" autoComplete="username" autoCapitalize="none" sx={{ mb: 2 }} value={v.user_id} onChange={(e) => setV({ ...v, user_id: e.target.value })} />
          <PasswordField fullWidth label="Password" autoComplete="current-password" sx={{ mb: 2 }} value={v.pwd} onChange={(e) => setV({ ...v, pwd: e.target.value })} />
          {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
          <Button fullWidth size="large" type="submit" variant="contained" disabled={busy}>{busy ? "Signing in..." : "Sign in"}</Button>
        </CardContent>
      </Card>
    </Box>
  );
};

const MealsAdminLayout = ({ tab, children }) => {
  const { user, logoutReset } = useUser();
  const navigate = useNavigate();
  const location = useLocation();
  const phone = useMediaQuery((t) => t.breakpoints.down("md"));
  const [anchor, setAnchor] = useState(null);
  if (!user) return <SignIn />;
  if (user.must_change_pwd) return <Navigate to="/change-password" replace state={{ from: location.pathname }} />;
  const tabs = mealsTabsFor(user);
  if (!tabs.length) return (
    <Box sx={{ p: 4, maxWidth: 560, mx: "auto" }}>
      <Alert severity="warning" action={<Button color="inherit" onClick={() => { logoutReset(); }}>Sign out</Button>}>
        Your role has no Weekly Meals screens. Ask your admin to add them in Role Master.
      </Alert>
    </Box>
  );
  if (!tabs.some((t) => t.key === tab)) return <Navigate to={`/meals/admin/${tabs[0].key}`} replace />;
  const staffApp = staffHomeFor(user); // first staff-app page the role can open (e.g. Product Master), or null
  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "#f6f2ec" }}>
      <AppBar position="sticky" elevation={0} sx={{ bgcolor: BRAND }}>
        <Toolbar sx={{ gap: 2, minHeight: { xs: 56, md: 62 } }}>
          <Box sx={{ display: "flex", alignItems: "baseline", gap: 1, flexShrink: 0 }}>
            <Typography fontWeight={800} fontSize={{ xs: 17, md: 20 }} noWrap>Weekly Meals</Typography>
            <Typography variant="caption" sx={{ opacity: 0.8, textTransform: "uppercase", letterSpacing: ".1em" }}>Admin</Typography>
          </Box>
          {!phone && (
            <Tabs value={tab} onChange={(e, v) => { if (okToLeave()) navigate(`/meals/admin/${v}`); }} textColor="inherit" variant="scrollable" scrollButtons="auto"
              TabIndicatorProps={{ style: { backgroundColor: "#fcb12a", height: 3 } }} sx={{ flexGrow: 1, minHeight: 62, "& .MuiTab-root": { minHeight: 62, fontWeight: 600, opacity: 0.8 }, "& .Mui-selected": { opacity: 1 } }}>
              {tabs.map((t) => <Tab key={t.key} value={t.key} label={t.label} />)}
            </Tabs>
          )}
          {phone && <Box sx={{ flexGrow: 1 }} />}
          {staffApp && (
            <Button component={Link} to={staffApp} onClick={guardClick} color="inherit" size="small" variant="outlined"
              sx={{ borderColor: "rgba(255,255,255,.5)", whiteSpace: "nowrap", flexShrink: 0 }}>
              {staffApp === "/product-master" ? "Product Master" : "Staff app"}
            </Button>
          )}
          <Typography variant="body2" noWrap sx={{ display: { xs: "none", sm: "block" }, opacity: 0.9 }}>{user.user_name}</Typography>
          <IconButton color="inherit" aria-label="Account" onClick={(e) => setAnchor(e.currentTarget)}><AccountCircle /></IconButton>
          <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
            <MenuItem disabled sx={{ opacity: "1 !important" }}>{user.user_name} · {user.user_id}</MenuItem>
            {staffApp && <MenuItem component={Link} to={staffApp} onClick={(e) => { setAnchor(null); guardClick(e); }}>Open the staff app</MenuItem>}
            {canUse(user, "M_PRODUCT") && <MenuItem component={Link} to="/product-master" onClick={(e) => { setAnchor(null); guardClick(e); }}>Product Master</MenuItem>}
            <MenuItem component={Link} to="/meals" target="_blank" onClick={() => setAnchor(null)}>View the customer site</MenuItem>
            <MenuItem component={Link} to="/change-password" state={{ from: location.pathname }} onClick={() => setAnchor(null)}>Change password</MenuItem>
            <MenuItem onClick={() => { setAnchor(null); if (okToLeave()) { logoutReset(); navigate("/meals/admin"); } }}>Sign out</MenuItem>
          </Menu>
        </Toolbar>
        {phone && (
          <Tabs value={tab} onChange={(e, v) => { if (okToLeave()) navigate(`/meals/admin/${v}`); }} textColor="inherit" variant="scrollable" scrollButtons="auto"
            TabIndicatorProps={{ style: { backgroundColor: "#fcb12a", height: 3 } }} sx={{ bgcolor: "rgba(0,0,0,.15)", "& .MuiTab-root": { fontWeight: 600, opacity: 0.8 }, "& .Mui-selected": { opacity: 1 } }}>
            {tabs.map((t) => <Tab key={t.key} value={t.key} label={t.label} />)}
          </Tabs>
        )}
      </AppBar>
      <Box sx={{ p: { xs: 1.5, md: 3 }, maxWidth: 1300, mx: "auto" }}>{children}</Box>
    </Box>
  );
};

export default MealsAdminLayout;
