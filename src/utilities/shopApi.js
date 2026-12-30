// Online shop (weekly meals) API. Separate axios instance + token so a subscriber login never mixes with a staff login.
import axios from "axios";
import { API_URL } from "./service";

const KEY = "shopToken";
const CUST = "shopCustomer";

export const shopSession = {
  token: () => { try { return localStorage.getItem(KEY); } catch (e) { return null; } },
  customer: () => { try { return JSON.parse(localStorage.getItem(CUST)); } catch (e) { return null; } },
  set: (token, customer) => { try { localStorage.setItem(KEY, token); localStorage.setItem(CUST, JSON.stringify(customer)); } catch (e) {} },
  clear: () => { try { localStorage.removeItem(KEY); localStorage.removeItem(CUST); } catch (e) {} },
};

const http = axios.create();
http.interceptors.request.use((config) => {
  const t = shopSession.token();
  if (t) config.headers = { ...config.headers, Authorization: `Bearer ${t}` };
  return config;
});

const err = (e, fallback) => {
  const d = e.response?.data;
  const x = new Error(d?.message || fallback || "Something went wrong. Please try again.");
  x.status = e.response?.status;
  x.authExpired = e.response?.status === 401 && d?.code === "AUTH_REQUIRED";
  if (x.authExpired) shopSession.clear();
  return x;
};
const get = async (path, fallback) => { try { return (await http.get(`${API_URL}${path}`)).data; } catch (e) { throw err(e, fallback); } };
const post = async (path, body, fallback) => { try { return (await http.post(`${API_URL}${path}`, body)).data; } catch (e) { throw err(e, fallback); } };

// where the payment pages come back to (works under /v1 on the web)
const base = () => `${window.location.origin}${(process.env.REACT_APP_ROUTER_BASENAME || "/v1").replace(/\/$/, "")}`;

export const shopInfo = () => get("/shop/info", "Could not load the menu");
export const zoneCheck = (postal) => get(`/shop/zone-check?postal=${encodeURIComponent(postal)}`, "Could not check the postal code");
export const shopSignup = async (b) => { const r = await post("/shop/signup", b, "Could not create the account"); shopSession.set(r.token, r.customer); return r; };
export const shopLogin = async (b) => { const r = await post("/shop/login", b, "Could not log in"); shopSession.set(r.token, r.customer); return r; };
export const shopMe = () => get("/shop/me", "Could not load your account");
export const saveProfile = (b) => post("/shop/profile", b, "Could not save your details");
export const changeShopPassword = (b) => post("/shop/password", b, "Could not change the password");
export const startPlan = (plan_id, items, promo_code, topups) =>
  post("/shop/start", { plan_id, items, promo_code: promo_code || undefined, topups: topups && topups.length ? topups : undefined, success_url: `${base()}/meals/done`, cancel_url: `${base()}/meals/order` }, "Could not start the order");
export const confirmPayment = (ref) => get(`/shop/pay/confirm?ref=${encodeURIComponent(ref)}`, "Could not confirm the payment");
// topups: [{product_id, qty}] replaces the week's top-ups; leave it out to keep them as they are
// subscription_id: which of the customer's plans (needed once they have more than one)
export const saveMeals = (delivery_date, items, topups, subscription_id) => post("/shop/meals", { delivery_date, items, subscription_id, ...(topups ? { topups } : {}) }, "Could not save your meals");
/** { product_id: qty } -> [{product_id, qty}] */
export const linesOf = (counts) => Object.entries(counts || {}).filter(([, n]) => n > 0).map(([product_id, qty]) => ({ product_id, qty }));
/** Top-ups at their own price (no plan discount, no discount code) */
export const topupTotal = (topups, list) => r2((list || []).reduce((n, t) => n + (topups?.[t.product_id] || 0) * Number(t.price || 0), 0));
export const skipWeek = (delivery_date, skip = true, subscription_id) => post("/shop/skip", { delivery_date, skip, subscription_id }, "Could not update the week");
export const manageSubscription = (b) => post("/shop/subscription", b, "Could not update your plan");
export const updateCard = () => post("/shop/card", { success_url: `${base()}/meals/account?tab=plan`, cancel_url: `${base()}/meals/account?tab=plan` }, "Could not open the card page");
export const checkPromo = (code, plan_id, items) => post("/shop/promo/check", { code, plan_id, items }, "Could not check the code");
export const applyPromo = (delivery_date, code, subscription_id) => post("/shop/promo", { delivery_date, code, subscription_id }, "Could not apply the code");
export const confirmCard = (ref) => get(`/shop/card/confirm?ref=${encodeURIComponent(ref)}`, "Could not save the card");

export const DIET = { V: { label: "Veg", color: "success" }, N: { label: "Non-veg", color: "error" }, E: { label: "Egg", color: "warning" } };
export const WEEKDAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const cad = (n) => Number(n || 0).toLocaleString("en-CA", { style: "currency", currency: "CAD" });
export const niceDate = (d) => (d ? new Date(`${String(d).slice(0, 10)}T12:00:00`).toLocaleDateString("en-CA", { weekday: "long", day: "numeric", month: "long" }) : "");
export const niceDateTime = (d) => {
  if (!d) return "";
  const [day, time] = String(d).split(" ");
  const t = new Date(`${day}T${time || "00:00"}:00`);
  return t.toLocaleString("en-CA", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
};
const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

/** Discount code amount on the meals (same rule as the server): percent or fixed amount, never more than the meals. */
export const promoAmount = (promo, subtotal) => {
  if (!promo) return 0;
  const v = promo.discount_type === "A" ? Number(promo.discount_value) : (Number(subtotal) * Number(promo.discount_value)) / 100;
  return r2(Math.max(0, Math.min(Number(subtotal), v)));
};

/**
 * Price for the week (same formula as the server): meals after the plan discount, less a discount code,
 * plus delivery, then GST/QST. regular = meals at regular prices (for the "Plan discount" line).
 */
export const priceFor = (subtotal, fee, tax, regular, promo, topups = 0) => {
  const sub = r2(Number(subtotal || 0));
  const promoOff = promoAmount(promo, sub);
  const base = r2(sub - promoOff + Number(topups || 0) + Number(fee || 0));
  const gst = tax?.taxable === "Y" ? r2((base * Number(tax.gst_rate)) / 100) : 0;
  const qst = tax?.taxable === "Y" ? r2((base * Number(tax.qst_rate)) / 100) : 0;
  return {
    regular: Math.max(r2(Number(regular ?? sub)), sub), subtotal: sub, promo: promoOff, promo_code: promo ? promo.promo_code : null, topup_amount: r2(Number(topups || 0)),
    fee: Number(fee || 0), gst, qst, total: r2(base + gst + qst),
  };
};

export const PLAN_TYPE = {
  V: { label: "Veg Curry", long: "Veg curries", color: "#2e7d32", tint: "#edf7ee", blurb: "Paneer, dals, sambar and seasonal vegetable curries." },
  N: { label: "Non-Veg Curry", long: "Non-veg curries", color: "#c62828", tint: "#fdecec", blurb: "Chicken, mutton, fish and egg curries - Indian & Fusion." },
  C: { label: "Mix Curry", long: "Mix veg & non-veg curries", color: "#e07800", tint: "#fff3e0", blurb: "Mix and match - pick any veg or non-veg curry from the week's menu." },
  M: { label: "Combo", long: "Combo meals", color: "#6a1b9a", tint: "#f4ecf8", blurb: "Complete combo meals from the week's menu, with the plan discount taken off." },
};
export const PLAN_ORDER = ["V", "N", "C", "M"];
/** Can this dish be chosen in this plan? (same rule as the server) Combo plans: COMBO-category dishes only; curry plans leave them out. */
export const allowedIn = (plan, m) => {
  if (m.topup_ticked) return false; // ticked "Eligible for Top-up": offered only in "Top up your order", never as a plan meal
  if (!plan) return true;
  const combo = !!Number(m.combo || 0);
  if (plan.plan_type === "M") return combo;
  if (combo) return false;
  if (plan.plan_type === "C") return true;
  return plan.plan_type === "V" ? m.diet === "V" : ["N", "E"].includes(m.diet);
};
/** Veg Curry plans are offered veg top-ups only; every other plan all of them. */
export const topupFor = (plan, t) => !plan || plan.plan_type !== "V" || t.diet === "V";
/** One meal of this dish in this plan, after the plan's (or the dish's own) discount. */
/** Veg / Non-Veg Curry plans have a fixed weekly price; Mix Curry and Combo plans are priced by the dishes chosen. */
export const isFixed = (plan) => !!plan && (plan.plan_type === "V" || plan.plan_type === "N");
export const unitPrice = (plan, m) => {
  if (isFixed(plan)) return Number(plan.price) > 0 ? r2(Number(plan.price) / plan.meals_per_week) : null;
  if (m.price === null || m.price === undefined) return null;
  if (!plan) return Number(m.price);
  const ov = plan.overrides && plan.overrides[m.product_id];
  const own = m.dish_discount !== null && m.dish_discount !== undefined ? Number(m.dish_discount) : null;
  const pct = ov !== undefined ? Number(ov) : own !== null ? own : Number(plan.discount_pct || 0);
  return r2(Number(m.price) * (1 - pct / 100));
};
/** Subtotal, meals and premium meals chosen. counts = { product_id: qty } */
export const quote = (plan, menu, counts) => {
  let subtotal = 0; let meals = 0; let costly = 0; let regular = 0;
  menu.forEach((m) => {
    const q = counts?.[m.product_id] || 0;
    if (!q) return;
    meals += q;
    if (m.costly === "Y") costly += q;
    subtotal += q * (unitPrice(plan, m) || 0);
    regular += q * (m.price !== null && m.price !== undefined ? Number(m.price) : unitPrice(plan, m) || 0);
  });
  if (isFixed(plan)) subtotal = Number(plan.price) || 0;
  return { subtotal: r2(subtotal), meals, costly, regular: Math.max(r2(regular), r2(subtotal)) };
};
