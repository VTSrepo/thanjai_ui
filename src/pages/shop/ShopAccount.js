import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert, Box, Button, Card, CardContent, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Divider, FormControl,
  Grid, InputLabel, Link as MuiLink, MenuItem, Select, Stack, Tab, Table, TableBody, TableCell, TableHead, TableRow, Tabs,
  TextField, Typography,
} from "@mui/material";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import ShopLayout from "../../components/shop/ShopLayout";
import MealPicker from "../../components/shop/MealPicker";
import AddressFields, { emptyAddress } from "../../components/shop/AddressFields";
import Loader from "../../components/Loader";
import { useToast } from "../../components/ToastProvider";
import {
  applyPromo, topupFor, cad, changeShopPassword, confirmCard, linesOf, manageSubscription, niceDate, niceDateTime, saveMeals, saveProfile, shopMe, shopSession, skipWeek, updateCard, PLAN_TYPE, quote,
} from "../../utilities/shopApi";
import TopupStrip, { jumpToTopups } from "../../components/shop/TopupStrip";
import { TestModeNote, PromoBox } from "./ShopOrder";
import BillLines from "../../components/shop/BillLines";
import PasswordField from "../../components/PasswordField";

const STATUS_COLOR = { O: "info", P: "warning", C: "success", F: "error", K: "success", D: "default", S: "default", X: "default" };
const SUB_LABEL = { A: "Active", P: "Paused", N: "Awaiting first payment", C: "Cancelled" };

const OrderLines = ({ o }) => (
  <>
    {o.items.map((i) => (
      <Stack key={`${i.product_id}${i.topup ? "T" : ""}`} direction="row" justifyContent="space-between">
        <Typography variant="body2" sx={{ textTransform: "capitalize" }}>
          {i.name.toLowerCase()}{i.topup && <Typography component="span" variant="caption" sx={{ ml: 0.75, px: 0.75, borderRadius: 1, bgcolor: "#fff1df", color: "#8a5a00", textTransform: "none" }}>top-up</Typography>}
        </Typography>
        <Typography variant="body2">× {i.qty}{i.topup && i.unit_price ? ` · ${cad(i.qty * i.unit_price)}` : ""}</Typography>
      </Stack>
    ))}
  </>
);

// ---- This week (one plan) ----
const ThisWeek = ({ me, sub: subscription, reload }) => {
  const toast = useToast();
  const { week, menu } = me;
  const sid = subscription.subscription_id;
  const mine = me.orders.filter((o) => o.subscription_id === sid);
  const order = week && mine.find((o) => o.delivery_date === week.delivery_date);
  const several = (me.subscriptions || []).length > 1;
  const meals = order?.meals || subscription?.meals_per_week || 0;
  const initial = useMemo(() => Object.fromEntries((order?.items || []).filter((i) => !i.topup).map((i) => [i.product_id, i.qty])), [order]);
  const initialTops = useMemo(() => Object.fromEntries((order?.items || []).filter((i) => i.topup).map((i) => [i.product_id, i.qty])), [order]);
  const [counts, setCounts] = useState(initial);
  const [topups, setTopups] = useState(initialTops);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => setCounts(initial), [initial]);
  useEffect(() => setTopups(initialTops), [initialTops]);
  const offered = (me.topups || []).filter((t) => topupFor(subscription?.plan, t));
  // top-ups can be changed until the week is paid; a dish chosen as a meal is not a top-up as well
  const topupsOpen = !order || ["O", "P", "F", "S"].includes(order.status);
  const tops = Object.fromEntries(Object.entries(topups).filter(([id, n]) => n > 0 && !counts[id]));
  const topAmt = Math.round(Object.entries(tops).reduce((n, [id, k]) => {
    const t = offered.find((x) => x.product_id === id) || (order?.items || []).find((x) => x.topup && x.product_id === id);
    return n + k * Number(t?.price ?? t?.unit_price ?? 0);
  }, 0) * 100) / 100;
  const total = Object.values(counts).reduce((s, n) => s + n, 0);
  const plan = subscription?.plan || null;
  const q = quote(plan, menu || [], counts);
  const paid = order && ["C", "K", "D"].includes(order.status) ? Number(order.subtotal) : null;
  const tooMuch = paid !== null && q.subtotal > paid + 0.001;
  const costlyOver = plan && plan.max_costly !== null && plan.max_costly !== undefined && q.costly > plan.max_costly;
  const run = async (fn) => { setBusy(true); try { const r = await fn(); toast.success(r.message); setEditing(false); await reload(); } catch (e) { toast.error(e.message); } finally { setBusy(false); } };
  const [promoErr, setPromoErr] = useState("");
  const runPromo = async (code) => {
    setBusy(true); setPromoErr("");
    try { const r = await applyPromo(week.delivery_date, code, sid); toast.success(r.message); await reload(); }
    catch (e) { setPromoErr(e.message); } finally { setBusy(false); }
  };

  if (subscription.status === "N") return (
    <Alert severity="warning" action={<Button component={Link} to={`/meals/order?plan=${encodeURIComponent(subscription.plan_id)}`} color="inherit">Complete order</Button>}>
      {subscription.plan_name}: the first payment is not complete yet.
    </Alert>
  );
  const upcoming = mine.filter((o) => ["C", "K"].includes(o.status) && o.delivery_date !== week?.delivery_date);
  return (
    <Stack spacing={2}>
      {upcoming.map((o) => (
        <Card key={o.order_id}><CardContent>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
            <Typography fontWeight={700}>Coming {niceDate(o.delivery_date)}</Typography>
            <Chip size="small" color={STATUS_COLOR[o.status]} label={o.status_label} />
          </Stack>
          <OrderLines o={o} />
        </CardContent></Card>
      ))}
      {!week ? (
        <Alert severity="info">Next week's menu is not published yet. We'll fill your plan with the chef's picks if you don't choose.</Alert>
      ) : (
        <Card><CardContent>
          <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ xs: "flex-start", sm: "center" }} spacing={1} sx={{ mb: 1 }}>
            <Box>
              <Typography fontWeight={700}>Delivery {niceDate(week.delivery_date)}</Typography>
              <Typography variant="body2" color="text.secondary">Change or skip until {niceDateTime(week.cutoff_at)}</Typography>
            </Box>
            {order && <Chip color={STATUS_COLOR[order.status]} label={order.status === "O" && order.items.length ? "Meals chosen – charged at cutoff" : order.status_label} />}
          </Stack>
          {subscription.status === "P" && <Alert severity="info" sx={{ mb: 1 }}>This plan is paused until {niceDate(subscription.paused_until)}.</Alert>}
          {order?.status === "S" ? (
            <Stack direction="row" spacing={1} alignItems="center">
              <Typography sx={{ flexGrow: 1 }}>You're skipping this week – no charge.</Typography>
              <Button variant="contained" disabled={busy} onClick={() => run(() => skipWeek(week.delivery_date, false, sid))}>Un-skip</Button>
            </Stack>
          ) : editing ? (
            <>
              <Card sx={{ position: "sticky", top: 64, zIndex: 2, mb: 2 }}><CardContent sx={{ py: 1, "&:last-child": { pb: 1 } }}>
                <Stack direction="row" spacing={1} alignItems="center">
                  <Box sx={{ flexGrow: 1 }}>
                    <Typography>Chosen <b>{total} of {meals}</b> · <b style={{ color: tooMuch ? "#c62828" : undefined }}>{cad(q.subtotal)}</b>{paid !== null ? ` (paid ${cad(paid)})` : ""}{topAmt > 0 && <> + top-ups <b>{cad(topAmt)}</b></>}</Typography>
                    {plan?.max_costly !== null && plan?.max_costly !== undefined && <Typography variant="caption" sx={{ color: costlyOver ? "error.main" : "text.secondary" }}>Premium: {q.costly} of {plan.max_costly}</Typography>}
                    {tooMuch && <Typography variant="caption" color="error" display="block">This week is paid - choose dishes that total {cad(paid)} or less.</Typography>}
                  </Box>
                  {topupsOpen && total === meals && offered.length > 0 && <Button color="secondary" onClick={jumpToTopups}>Top up</Button>}
                  <Button onClick={() => { setCounts(initial); setTopups(initialTops); setEditing(false); }}>Cancel</Button>
                  <Button variant="contained" disabled={busy || total !== meals || tooMuch || costlyOver}
                    onClick={() => run(() => saveMeals(week.delivery_date, linesOf(counts), topupsOpen ? linesOf(tops) : undefined, sid))}>
                    Save meals
                  </Button>
                </Stack>
              </CardContent></Card>
              {topupsOpen && total === meals && <TopupStrip topups={offered} inMeals={counts} value={tops} onChange={setTopups} disabled={busy} />}
              <MealPicker menu={menu} counts={counts} onChange={setCounts} meals={meals} plan={plan} />
            </>
          ) : (
            <>
              {order?.items.length > 0 && ["O", "F"].includes(order.status) && (
                <Box sx={{ float: { md: "right" }, width: { xs: "100%", md: 340 }, ml: { md: 3 }, mb: 2, p: 1.5, border: 1, borderColor: "divider", borderRadius: 2 }}>
                  <Typography fontWeight={700} sx={{ mb: 0.5 }}>This week's bill</Typography>
                  <BillLines small p={order} feeCovered={several} totalLabel="Charged at cutoff" planLabel={plan?.fixed ? `Plan discount (${cad(plan.price)} a week${plan.discount_pct > 0 ? `, ${plan.discount_pct}% off` : ""})` : "Plan discount"} />
                  <PromoBox busy={busy} error={promoErr}
                    applied={order.promo_code ? { promo_code: order.promo_code } : null}
                    onApply={(code) => runPromo(code)} onRemove={() => runPromo("")} />
                  <TopupStrip topups={offered} inMeals={initial} value={initialTops} disabled={busy}
                    onChange={(v) => run(async () => { await saveMeals(week.delivery_date, linesOf(initial), linesOf(v), sid); return { message: "Top-ups updated" }; })} />
                </Box>
              )}
              {order?.items.length ? <OrderLines o={order} /> : <Typography color="text.secondary">You haven't chosen yet. If you don't, we'll send the chef's picks{me.customer.diet_pref === "V" ? " (vegetarian)" : ""}.</Typography>}
              <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
                {(!order || ["O", "P", "F", "C"].includes(order.status)) && <Button variant="contained" onClick={() => setEditing(true)}>{order?.items.length ? "Change meals" : "Choose meals"}</Button>}
                {(!order || ["O", "P", "F"].includes(order.status)) && subscription.status === "A" && (
                  <Button disabled={busy} onClick={() => run(() => skipWeek(week.delivery_date, true, sid))}>Skip this week</Button>
                )}
              </Stack>
            </>
          )}
        </CardContent></Card>
      )}
    </Stack>
  );
};

const PlanHeading = ({ s }) => (
  <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 1 }}>
    <Typography variant="h6" fontWeight={800}>{s.plan_name || s.plan_id}</Typography>
    {s.plan && PLAN_TYPE[s.plan.plan_type] && <Chip size="small" label={PLAN_TYPE[s.plan.plan_type].label} sx={{ bgcolor: PLAN_TYPE[s.plan.plan_type].tint, color: PLAN_TYPE[s.plan.plan_type].color, fontWeight: 700 }} />}
    <Typography variant="body2" color="text.secondary">{s.meals_per_week} meals a week</Typography>
  </Stack>
);

/** Upcoming: each plan's week, then "Add another plan". */
const Upcoming = ({ me, reload }) => {
  const subs = me.subscriptions || [];
  if (!subs.length) return (
    <Card><CardContent>
      <Typography fontWeight={700}>You don't have an active plan</Typography>
      <Button component={Link} to="/meals/order" variant="contained" sx={{ mt: 2 }}>Start a plan</Button>
    </CardContent></Card>
  );
  return (
    <Stack spacing={2}>
      {subs.length > 1 && <Alert severity="info">You have {subs.length} plans. They come in one delivery, so the delivery fee is charged once a week.</Alert>}
      {subs.map((s) => (
        <Box key={s.subscription_id}>
          <PlanHeading s={s} />
          <Box sx={{ mt: 1 }}><ThisWeek me={me} sub={s} reload={reload} /></Box>
        </Box>
      ))}
      <Box><Button component={Link} to="/meals/order" variant="outlined" size="large">+ Add another plan</Button></Box>
    </Stack>
  );
};

// ---- Orders ----
const Orders = ({ orders, plans }) => {
  const planName = (id) => (plans || []).find((p) => p.plan_id === id)?.plan_name || id;
  return (
  <Stack spacing={1.5}>
    {!orders.length && <Typography color="text.secondary">No orders yet.</Typography>}
    {orders.map((o) => (
      <Card key={o.order_id}><CardContent>
        <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
          <Box>
            <Typography fontWeight={700}>{niceDate(o.delivery_date)}</Typography>
            <Typography variant="caption" color="text.secondary">{planName(o.plan_id)} · Order {o.order_id}{o.picked_by === "A" ? " · chef's picks" : ""}</Typography>
          </Box>
          <Chip size="small" color={STATUS_COLOR[o.status]} label={o.status_label} />
        </Stack>
        {o.status !== "S" && (
          <>
            <Divider sx={{ my: 1 }} />
            <OrderLines o={o} />
            <Divider sx={{ my: 1 }} />
            <Box sx={{ maxWidth: 420, ml: "auto" }}><BillLines small p={o} totalLabel="Total" /></Box>
            <Typography variant="caption" color="text.secondary">Deliver to {o.ship_address} {o.ship_postal}</Typography>
          </>
        )}
      </CardContent></Card>
    ))}
  </Stack>
  );
};

// ---- Payments ----
const PAY_STATUS = { S: ["Paid", "success"], F: ["Failed", "error"], P: ["Pending", "warning"], R: ["Refunded", "default"] };
const Payments = ({ payments }) => (
  <Card sx={{ overflowX: "auto" }}>
    <Table size="small">
      <TableHead><TableRow>{["Date", "Order", "Amount", "Card", "Status", ""].map((h) => <TableCell key={h} sx={{ fontWeight: 700 }}>{h}</TableCell>)}</TableRow></TableHead>
      <TableBody>
        {!payments.length && <TableRow><TableCell colSpan={6} sx={{ color: "text.secondary" }}>No payments yet.</TableCell></TableRow>}
        {payments.map((p, i) => (
          <TableRow key={i}>
            <TableCell sx={{ whiteSpace: "nowrap" }}>{new Date(p.created_date).toLocaleDateString("en-CA", { day: "numeric", month: "short", year: "numeric" })}</TableCell>
            <TableCell>{p.order_id}</TableCell>
            <TableCell>{cad(p.amount)}</TableCell>
            <TableCell sx={{ textTransform: "capitalize" }}>{p.card_last4 ? `${p.card_brand} •••• ${p.card_last4}` : p.provider === "manual" ? "Paid offline" : "-"}</TableCell>
            <TableCell>
              <Chip size="small" color={(PAY_STATUS[p.status] || [])[1]} label={(PAY_STATUS[p.status] || [p.status])[0]} />
              {p.status === "F" && p.failure_message && <Typography variant="caption" color="error" display="block">{p.failure_message}</Typography>}
            </TableCell>
            <TableCell>{p.receipt_url && <MuiLink href={p.receipt_url} target="_blank" rel="noopener">Receipt</MuiLink>}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  </Card>
);

// ---- Plan ----
/** One plan: what it is, change it, pause / resume / cancel it. */
const PlanCard = ({ me, s, reload }) => {
  const toast = useToast();
  const [planId, setPlanId] = useState(s.plan_id || "");
  const [weeks, setWeeks] = useState(1);
  const [cancel, setCancel] = useState(null);
  const [busy, setBusy] = useState(false);
  const run = async (body) => { setBusy(true); try { const r = await manageSubscription({ ...body, subscription_id: s.subscription_id }); toast.success(r.message); setCancel(null); await reload(); } catch (e) { toast.error(e.message); } finally { setBusy(false); } };
  return (
    <Stack spacing={2}>
      <Card><CardContent>
        <Stack direction="row" justifyContent="space-between" alignItems="center">
          <Box>
            <Typography fontWeight={700}>{s.plan_name}</Typography>
            <Typography color="text.secondary">{s.plan ? `${PLAN_TYPE[s.plan.plan_type]?.long || ""} · ` : ""}{s.meals_per_week} meals a week{s.plan?.fixed ? ` · ${cad(s.plan.price)} a week${s.plan.discount_pct > 0 ? ` (${s.plan.discount_pct}% off)` : ""}` : s.plan?.discount_pct ? ` · ${s.plan.discount_pct}% off regular prices` : ""}{s.plan?.max_costly !== null && s.plan?.max_costly !== undefined ? ` · up to ${s.plan.max_costly} premium` : ""}</Typography>
            <Typography variant="caption" color="text.secondary">You pay for the dishes you choose each week, plus delivery and tax.</Typography>
          </Box>
          <Chip label={SUB_LABEL[s.status] || s.status} color={s.status === "A" ? "success" : "default"} />
        </Stack>
      </CardContent></Card>
      {s.status !== "N" && (
        <Card><CardContent>
          <Typography fontWeight={700} sx={{ mb: 1 }}>Change plan</Typography>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
            <FormControl size="small" sx={{ minWidth: 240 }}>
              <InputLabel>Plan</InputLabel>
              <Select label="Plan" value={planId} onChange={(e) => setPlanId(e.target.value)}>
                {me.plans.map((p) => <MenuItem key={p.plan_id} value={p.plan_id}>{p.plan_name} – {p.meals_per_week} meals{p.fixed ? `, ${cad(p.price)} a week` : p.from_price !== null ? `, from ${cad(p.from_price)}` : ""}</MenuItem>)}
              </Select>
            </FormControl>
            <Button variant="outlined" disabled={busy || planId === s.plan_id} onClick={() => run({ action: "change_plan", plan_id: planId })}>Change this plan</Button>
          </Stack>
        </CardContent></Card>
      )}
      {s.status !== "N" && (
        <Card><CardContent>
          <Typography fontWeight={700} sx={{ mb: 1 }}>Pause or cancel</Typography>
          {s.status === "P" ? (
            <Button variant="contained" disabled={busy} onClick={() => run({ action: "resume" })}>Resume this plan</Button>
          ) : (
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
              <FormControl size="small" sx={{ minWidth: 160 }}>
                <InputLabel>Pause for</InputLabel>
                <Select label="Pause for" value={weeks} onChange={(e) => setWeeks(e.target.value)}>
                  {[1, 2, 3, 4, 6, 8].map((w) => <MenuItem key={w} value={w}>{w} week{w > 1 ? "s" : ""}</MenuItem>)}
                </Select>
              </FormControl>
              <Button variant="outlined" disabled={busy} onClick={() => run({ action: "pause", weeks })}>Pause</Button>
              <Button color="error" onClick={() => setCancel({ reason: "" })}>Cancel this plan</Button>
            </Stack>
          )}
        </CardContent></Card>
      )}
      <Dialog open={!!cancel} onClose={() => setCancel(null)} fullWidth maxWidth="xs">
        <DialogTitle>Cancel {s.plan_name}?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ mb: 2 }}>Deliveries already paid will still arrive. {(me.subscriptions || []).length > 1 ? "Your other plans carry on. " : ""}You can start again any time.</Typography>
          <TextField fullWidth label="Tell us why (optional)" value={cancel?.reason || ""} onChange={(e) => setCancel({ reason: e.target.value })} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCancel(null)}>Keep this plan</Button>
          <Button color="error" disabled={busy} onClick={() => run({ action: "cancel", reason: cancel.reason })}>Cancel this plan</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
};

const Plan = ({ me, reload }) => {
  const toast = useToast();
  const subs = me.subscriptions || [];
  const card = async () => { try { const r = await updateCard(); window.location.assign(r.url); } catch (e) { toast.error(e.message); } };
  return (
    <Stack spacing={2}>
      {!subs.length && <Card><CardContent><Typography>No plan yet.</Typography><Button component={Link} to="/meals/order" variant="contained" sx={{ mt: 2 }}>Start a plan</Button></CardContent></Card>}
      {subs.map((s) => <Box key={s.subscription_id}><PlanHeading s={s} /><Box sx={{ mt: 1 }}><PlanCard me={me} s={s} reload={reload} /></Box></Box>)}
      {subs.length > 0 && <Box><Button component={Link} to="/meals/order" variant="outlined" size="large">+ Add another plan</Button></Box>}
      <Card><CardContent>
        <Typography fontWeight={700} sx={{ mb: 1 }}>Payment card</Typography>
        <Stack direction="row" spacing={1} alignItems="center">
          <Typography sx={{ flexGrow: 1, textTransform: "capitalize" }}>{me.customer.card ? `${me.customer.card.brand} •••• ${me.customer.card.last4}` : "No card saved"}</Typography>
          <Button variant="outlined" onClick={card}>Update card</Button>
        </Stack>
        <TestModeNote mode={me.payment_mode} />
      </CardContent></Card>
    </Stack>
  );
};

// ---- Details ----
const Details = ({ me, reload }) => {
  const toast = useToast();
  const [v, setV] = useState({ ...emptyAddress, ...me.customer });
  const [pw, setPw] = useState({ current_password: "", new_password: "" });
  const save = async () => { try { const r = await saveProfile(v); toast.success(r.message); await reload(); } catch (e) { toast.error(e.message); } };
  const changePw = async () => { try { const r = await changeShopPassword(pw); toast.success(r.message); setPw({ current_password: "", new_password: "" }); } catch (e) { toast.error(e.message); } };
  return (
    <Stack spacing={2}>
      <Card><CardContent>
        <Typography fontWeight={700} sx={{ mb: 2 }}>Delivery details · {me.customer.email}</Typography>
        <AddressFields value={v} onChange={setV} />
        <Button variant="contained" sx={{ mt: 2 }} onClick={save}>Save details</Button>
        {me.zone && <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>Delivery area: {me.zone.zone_name}{me.zone.delivery_fee ? ` (${cad(me.zone.delivery_fee)} per delivery)` : " (free delivery)"}</Typography>}
      </CardContent></Card>
      <Card><CardContent>
        <Typography fontWeight={700} sx={{ mb: 2 }}>Change password</Typography>
        <Grid container spacing={2}>
          <Grid item xs={12} sm={6}><PasswordField fullWidth label="Current password" autoComplete="current-password" value={pw.current_password} onChange={(e) => setPw({ ...pw, current_password: e.target.value })} /></Grid>
          <Grid item xs={12} sm={6}><PasswordField fullWidth label="New password (8+ characters)" autoComplete="new-password" value={pw.new_password} onChange={(e) => setPw({ ...pw, new_password: e.target.value })} /></Grid>
        </Grid>
        <Button variant="outlined" sx={{ mt: 2 }} disabled={!pw.current_password || pw.new_password.length < 8} onClick={changePw}>Change password</Button>
      </CardContent></Card>
    </Stack>
  );
};

const ShopAccount = () => {
  const toast = useToast();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [me, setMe] = useState(null);
  const [error, setError] = useState("");
  const tab = params.get("tab") || "week";
  const reload = useCallback(async () => {
    try { setMe(await shopMe()); } catch (e) { if (e.authExpired) navigate("/meals/login"); else setError(e.message); }
  }, [navigate]);
  useEffect(() => {
    const ref = params.get("card_ref");
    (async () => {
      if (ref) {
        try { const r = await confirmCard(ref); toast.success(r.message); } catch (e) { toast.error(e.message); }
        params.delete("card_ref"); setParams(params, { replace: true });
      }
      await reload();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!shopSession.token()) return <Navigate to="/meals/login" replace />;
  if (!me) return error ? <ShopLayout><Alert severity="error">{error}</Alert></ShopLayout> : <Loader />;
  document.title = "My account";
  return (
    <ShopLayout>
      <Typography variant="h5" fontWeight={800}>Hi {me.customer.full_name.split(" ")[0]}</Typography>
      <Typography color="text.secondary" sx={{ mb: 2 }}>
        {(me.subscriptions || []).length ? me.subscriptions.map((x) => `${x.plan_name || x.plan_id} · ${SUB_LABEL[x.status] || ""}`).join("  |  ") : "No plan yet"}
      </Typography>
      <Tabs value={tab} onChange={(e, v) => setParams({ tab: v })} variant="scrollable" sx={{ mb: 2 }}>
        <Tab value="week" label="Upcoming" />
        <Tab value="orders" label="Orders & deliveries" />
        <Tab value="payments" label="Payments" />
        <Tab value="plan" label={(me.subscriptions || []).length > 1 ? "My plans" : "My plan"} />
        <Tab value="details" label="My details" />
      </Tabs>
      {tab === "week" && <Upcoming me={me} reload={reload} />}
      {tab === "orders" && <Orders orders={me.orders} plans={me.plans.concat((me.subscriptions || []).map((x) => x.plan).filter(Boolean))} />}
      {tab === "payments" && <Payments payments={me.payments} />}
      {tab === "plan" && <Plan me={me} reload={reload} />}
      {tab === "details" && <Details me={me} reload={reload} />}
    </ShopLayout>
  );
};

export default ShopAccount;
