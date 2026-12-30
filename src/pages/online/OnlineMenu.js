import React, { useCallback, useEffect, useState } from "react";
import {
  Alert, Box, Button, Card, CardContent, Checkbox, Chip, Dialog, DialogActions, DialogContent, DialogTitle, FormControl,
  Grid, IconButton, InputAdornment, InputLabel, List, ListItemButton, ListItemText, MenuItem, Select, Stack, Switch, Tab, Table, TableBody,
  TableCell, TableHead, TableRow, Tabs, TextField, Tooltip, Typography,
} from "@mui/material";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import EditIcon from "@mui/icons-material/Edit";
import { CONFIG } from "../../config-global";
import PageHeader from "../../components/PageHeader";
import Loader from "../../components/Loader";
import { useToast } from "../../components/ToastProvider";
import { useUser } from "../../utilities/UserContext";
import { getSubDishes, getSubWeek, getSubWeeks, saveSubDish, saveSubWeek } from "../../utilities/service";
import { DIET, niceDate, niceDateTime } from "../../utilities/shopApi";
import { okToLeave, useUnsaved } from "../../components/mealsAdmin/unsaved";

const WEEK = { D: ["Draft", "default"], P: ["Open for orders", "success"], C: ["Cut off", "warning"], K: ["Sent to kitchen", "primary"] };

/** Online-menu details of one dish (shared by every week). */
export const DishDialog = ({ dish, onClose, onSaved }) => {
  const toast = useToast();
  const [v, setV] = useState(null);
  useEffect(() => setV(dish ? {
    product_id: dish.product_id, description: dish.description || "", diet: dish.diet || "", allergens: dish.allergens || "", image_url: dish.image_url || "",
    price: dish.price ?? "", kind: dish.kind || "C", costly: dish.costly || "N",
  } : null), [dish]);
  if (!dish || !v) return null;
  const save = async () => { try { const r = await saveSubDish(v); toast.success(r.message); onSaved(); } catch (e) { toast.error(e.message); } };
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{dish.product_name || dish.name}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
            <TextField label="Regular price of one meal (CAD)" type="number" value={v.price} onChange={(e) => setV({ ...v, price: e.target.value })} inputProps={{ step: 0.01, min: 0 }} helperText="Each plan takes its discount off this" fullWidth />
          </Stack>
          <Stack direction="row" alignItems="center" spacing={1}>
            <Switch checked={v.costly === "Y"} onChange={(e) => setV({ ...v, costly: e.target.checked ? "Y" : "N" })} />
            <Typography variant="body2"><b>Costly dish</b> - each plan can limit how many a customer picks per week (customers see "Premium")</Typography>
          </Stack>
          <TextField label="Description on the menu" multiline minRows={2} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} inputProps={{ maxLength: 500 }} />
          <FormControl>
            <InputLabel>Diet</InputLabel>
            <Select label="Diet" value={v.diet} onChange={(e) => setV({ ...v, diet: e.target.value })}>
              <MenuItem value="">Not set</MenuItem>
              {Object.entries(DIET).map(([k, d]) => <MenuItem key={k} value={k}>{d.label}</MenuItem>)}
            </Select>
          </FormControl>
          <TextField label="Allergens (comma separated)" placeholder="Milk, Nuts, Gluten" value={v.allergens} onChange={(e) => setV({ ...v, allergens: e.target.value })} />
          <TextField label="Photo link (https://…)" value={v.image_url} onChange={(e) => setV({ ...v, image_url: e.target.value })} helperText="Optional. A square or 4:3 photo looks best." />
          {v.image_url && <Box component="img" src={v.image_url} alt="" sx={{ maxHeight: 160, objectFit: "cover", borderRadius: 1 }} />}
        </Stack>
      </DialogContent>
      <DialogActions><Button onClick={onClose}>Cancel</Button><Button variant="contained" onClick={save}>Save</Button></DialogActions>
    </Dialog>
  );
};

const today = () => new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD, this computer's date
const sameItems = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Weekly menu: pick the delivery on the left (past deliveries are hidden), then tick the dishes for that week -
 * the same tick list as Shop setup. Save buttons at the top and the bottom; leaving with unsaved changes asks first.
 */
const OnlineMenu = () => {
  document.title = `Weekly menu | ${CONFIG.title.name}`;
  const toast = useToast();
  const { can } = useUser();
  const canEdit = can("SUB_SETUP", true);
  const [weeks, setWeeks] = useState(null);
  const [nextDates, setNextDates] = useState([]);
  const [dishes, setDishes] = useState([]);
  const [cur, setCur] = useState(null); // { delivery_date, status, cutoff_at, note, items }
  const [saved, setSaved] = useState(null); // cur as last loaded / saved - to know what changed
  const [editDish, setEditDish] = useState(null);
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState("ALL");
  const [q, setQ] = useState("");

  const loadWeeks = useCallback(() => getSubWeeks().then((r) => { setWeeks(r.weeks); setNextDates(r.next_dates); }).catch((e) => toast.error(e.message)), [toast]);
  const loadDishes = useCallback(() => getSubDishes().then((r) => setDishes(r.dishes)).catch((e) => toast.error(e.message)), [toast]);
  useEffect(() => { loadWeeks(); loadDishes(); }, [loadWeeks, loadDishes]);

  const dirty = !!cur && !!saved && (!!cur.isNew || cur.cutoff_at !== saved.cutoff_at || (cur.note || "") !== (saved.note || "") || !sameItems(cur.items, saved.items));
  useUnsaved(dirty && canEdit);

  const show = (w) => { setCur(w); setSaved(w); setView("ALL"); setQ(""); };
  const open = async (date) => {
    try {
      const r = await getSubWeek(date);
      show({ ...r.week, items: r.items.map((i) => ({ product_id: i.product_id, chef_pick: i.chef_pick, max_qty: i.max_qty || "" })) });
    } catch (e) { toast.error(e.message); }
  };
  const pick = (date) => { if (cur?.delivery_date === date || okToLeave()) open(date); };
  const create = (nd) => { if (okToLeave()) show({ delivery_date: nd.delivery_date, cutoff_at: nd.cutoff_at, status: "D", note: "", items: [], isNew: true }); };
  const copyFrom = async (date) => {
    try { const r = await getSubWeek(date); setCur((c) => ({ ...c, items: r.items.map((i) => ({ product_id: i.product_id, chef_pick: i.chef_pick, max_qty: i.max_qty || "" })) })); }
    catch (e) { toast.error(e.message); }
  };
  const save = async (status) => {
    setBusy(true);
    try {
      const r = await saveSubWeek({ delivery_date: cur.delivery_date, cutoff_at: cur.cutoff_at, note: cur.note, status, items: cur.items });
      toast.success(r.message);
      await loadWeeks();
      await open(cur.delivery_date);
    } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };

  if (!weeks) return <Loader />;
  const upcoming = weeks.filter((w) => w.delivery_date >= today()); // past deliveries are not shown
  const dishOf = (id) => dishes.find((d) => d.product_id === id) || { product_id: id, product_name: id };
  const locked = cur && ["C", "K"].includes(cur.status);
  const existing = new Set(weeks.map((w) => w.delivery_date));
  const onMenu = (id) => cur.items.some((x) => x.product_id === id);
  const tick = (d, on) => setCur({ ...cur, items: on ? [...cur.items, { product_id: d.product_id, chef_pick: "N", max_qty: "" }] : cur.items.filter((x) => x.product_id !== d.product_id) });
  const setItem = (id, patch) => setCur({ ...cur, items: cur.items.map((x) => (x.product_id === id ? { ...x, ...patch } : x)) });
  const move = (id) => {
    const i = cur.items.findIndex((x) => x.product_id === id);
    if (i < 1) return;
    const it = [...cur.items]; [it[i - 1], it[i]] = [it[i], it[i - 1]]; setCur({ ...cur, items: it });
  };
  // every online dish, plus any dish already on this week that has since been switched off
  const pool = dishes.filter((d) => d.sub_enabled === "Y" || (cur && onMenu(d.product_id)));
  const rows = !cur ? [] : view === "ON"
    ? cur.items.map((x) => dishOf(x.product_id))
    : pool.filter((d) => view === "ALL" || !onMenu(d.product_id));
  const list = rows.filter((d) => !q || `${d.product_name} ${d.product_id}`.toLowerCase().includes(q.toLowerCase()));
  const editable = canEdit && cur && !locked;

  const SaveButtons = () => (editable ? (
    <Stack direction="row" spacing={1} justifyContent="flex-end" alignItems="center">
      {dirty && <Typography variant="body2" sx={{ color: "#8a5a00", fontWeight: 600 }}>Not saved yet</Typography>}
      {cur.status !== "P" && <Button disabled={busy} variant={dirty ? "outlined" : "text"} onClick={() => save("D")}>Save draft</Button>}
      <Button variant="contained" disabled={busy || !cur.items.length} onClick={() => save("P")}>{cur.status === "P" ? "Save changes" : "Publish menu"}</Button>
    </Stack>
  ) : null);

  return (
    <>
      <Box>
        <PageHeader title="Weekly menu" subtitle="Tick the dishes customers can choose for each delivery" />
        <Grid container spacing={2}>
          <Grid item xs={12} md={3}>
            <Card>
              <CardContent sx={{ pb: 0 }}><Typography fontWeight={700}>Deliveries</Typography></CardContent>
              <List dense>
                {upcoming.map((w) => (
                  <ListItemButton key={w.delivery_date} selected={cur?.delivery_date === w.delivery_date} onClick={() => pick(w.delivery_date)}>
                    <ListItemText primary={niceDate(w.delivery_date)} secondary={`${w.dishes} dishes · ${w.paid_orders} paid orders`} />
                    <Chip size="small" color={WEEK[w.status][1]} label={WEEK[w.status][0]} />
                  </ListItemButton>
                ))}
                {!upcoming.length && <Typography variant="body2" color="text.secondary" sx={{ px: 2, pb: 1 }}>No upcoming weeks yet.</Typography>}
              </List>
              {canEdit && (
                <CardContent>
                  <Typography variant="body2" fontWeight={600} sx={{ mb: 1 }}>New week</Typography>
                  <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                    {nextDates.filter((n) => !existing.has(n.delivery_date)).map((n) => (
                      <Button key={n.delivery_date} size="small" variant="outlined" onClick={() => create(n)}>{niceDate(n.delivery_date).split(",").slice(0, 2).join(",")}</Button>
                    ))}
                  </Stack>
                </CardContent>
              )}
            </Card>
          </Grid>
          <Grid item xs={12} md={9}>
            {!cur ? <Alert severity="info">Choose a delivery on the left, or create a new week.</Alert> : (
              <Card><CardContent>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ sm: "center" }} sx={{ mb: 2 }}>
                  <Typography variant="h6" fontWeight={700} sx={{ flexGrow: 1 }}>{niceDate(cur.delivery_date)}</Typography>
                  <Chip color={WEEK[cur.status][1]} label={cur.isNew ? "New" : WEEK[cur.status][0]} />
                  <SaveButtons />
                </Stack>
                {locked && <Alert severity="info" sx={{ mb: 2 }}>This week is cut off; the menu can no longer change.</Alert>}
                <Grid container spacing={2} sx={{ mb: 2 }}>
                  <Grid item xs={12} sm={5}>
                    <TextField fullWidth size="small" label="Order cutoff" type="datetime-local" InputLabelProps={{ shrink: true }} disabled={locked || !canEdit}
                      value={(cur.cutoff_at || "").replace(" ", "T")} onChange={(e) => setCur({ ...cur, cutoff_at: e.target.value.replace("T", " ") })}
                      helperText={cur.cutoff_at ? niceDateTime(cur.cutoff_at) : ""} />
                  </Grid>
                  <Grid item xs={12} sm={7}>
                    <TextField fullWidth size="small" label="Note (internal)" value={cur.note || ""} disabled={locked || !canEdit} onChange={(e) => setCur({ ...cur, note: e.target.value })} />
                  </Grid>
                </Grid>

                <Stack direction={{ xs: "column", md: "row" }} spacing={1.5} alignItems={{ md: "center" }} sx={{ mb: 1 }}>
                  <Tabs value={view} onChange={(e, v) => setView(v)} variant="scrollable" sx={{ flexGrow: 1 }}>
                    <Tab value="ALL" label={`All dishes (${pool.length})`} />
                    <Tab value="ON" label={`On this week's menu (${cur.items.length})`} />
                    <Tab value="OFF" label={`Not on the menu (${pool.filter((d) => !onMenu(d.product_id)).length})`} />
                  </Tabs>
                  <TextField size="small" placeholder="Search dish" value={q} onChange={(e) => setQ(e.target.value)} InputProps={{ startAdornment: <InputAdornment position="start">🔍</InputAdornment> }} />
                  {editable && !cur.items.length && weeks.some((w) => w.dishes) && (
                    <FormControl size="small" sx={{ minWidth: 200 }}>
                      <InputLabel>Copy dishes from</InputLabel>
                      <Select label="Copy dishes from" value="" onChange={(e) => copyFrom(e.target.value)}>
                        {weeks.filter((w) => w.dishes).map((w) => <MenuItem key={w.delivery_date} value={w.delivery_date}>{niceDate(w.delivery_date)}</MenuItem>)}
                      </Select>
                    </FormControl>
                  )}
                </Stack>
                {view === "ON" && cur.items.length > 1 && <Typography variant="caption" color="text.secondary">Customers see the dishes in this order - use ↑ to move a dish up.</Typography>}

                <Box sx={{ overflowX: "auto" }}>
                  <Table size="small">
                    <TableHead><TableRow>
                      {["On the menu", "Dish", "Price", "Chef's pick", ""].map((h, k) => <TableCell key={k} sx={{ fontWeight: 700, whiteSpace: "nowrap" }}>{h}</TableCell>)}
                    </TableRow></TableHead>
                    <TableBody>
                      {!list.length && <TableRow><TableCell colSpan={5} sx={{ color: "text.secondary" }}>
                        {view === "ON" ? "No dishes ticked yet." : 'Nothing here. Switch a dish Online in Shop setup → Dish prices (or tick "Available on the online weekly menu" in Product Master).'}
                      </TableCell></TableRow>}
                      {list.map((d) => {
                        const it = cur.items.find((x) => x.product_id === d.product_id);
                        const was = saved && saved.items.some((x) => x.product_id === d.product_id);
                        const changed = !!it !== !!was || (it && saved && !sameItems(it, saved.items.find((x) => x.product_id === d.product_id)));
                        return (
                          <TableRow key={d.product_id} hover sx={{ bgcolor: changed ? "#fffbea" : undefined }}>
                            <TableCell padding="checkbox" sx={{ textAlign: "center" }}>
                              <Checkbox checked={!!it} disabled={!editable} onChange={(e) => tick(d, e.target.checked)} inputProps={{ "aria-label": `On the menu ${d.product_name}` }} />
                            </TableCell>
                            <TableCell sx={{ minWidth: 240 }}>
                              <Stack direction="row" spacing={0.5} alignItems="center" flexWrap="wrap" useFlexGap>
                                <Typography fontWeight={600} sx={{ textTransform: "capitalize" }}>{String(d.product_name || "").toLowerCase()}</Typography>
                                {DIET[d.diet] && <Chip size="small" variant="outlined" color={DIET[d.diet].color} label={DIET[d.diet].label} />}
                                {!!d.combo && <Chip size="small" variant="outlined" color="secondary" label="COMBO" />}
                                {d.topup === "Y" && <Chip size="small" variant="outlined" color="warning" label="Top-up" />}
                                {d.costly === "Y" && <Chip size="small" color="secondary" label="Costly" />}
                              </Stack>
                              <Typography variant="caption" color={d.description && d.diet && d.price !== null ? "text.secondary" : "warning.dark"} display="block">
                                {!d.diet ? "Diet (Veg / Non-veg) not set – " : ""}{d.description || "No description yet – add one so customers know what it is"}
                              </Typography>
                            </TableCell>
                            <TableCell sx={{ whiteSpace: "nowrap", fontWeight: 700, color: d.price === null ? "error.main" : "text.primary" }}>{d.price === null ? "no price" : `$${Number(d.price).toFixed(2)}`}</TableCell>
                            <TableCell>
                              {it && d.topup !== "Y" && (
                                <Tooltip title="Used for customers who don't choose">
                                  <Switch size="small" checked={it.chef_pick === "Y"} disabled={!editable} onChange={(e) => setItem(d.product_id, { chef_pick: e.target.checked ? "Y" : "N" })} inputProps={{ "aria-label": `Chef's pick ${d.product_name}` }} />
                                </Tooltip>
                              )}
                            </TableCell>
                            <TableCell sx={{ whiteSpace: "nowrap" }}>
                              {canEdit && <IconButton size="small" aria-label="Edit dish details" onClick={() => setEditDish(d)}><EditIcon fontSize="small" /></IconButton>}
                              {editable && view === "ON" && <IconButton size="small" aria-label="Move up" disabled={cur.items[0]?.product_id === d.product_id} onClick={() => move(d.product_id)}><ArrowUpwardIcon fontSize="small" /></IconButton>}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </Box>
                <Box sx={{ mt: 2 }}><SaveButtons /></Box>
              </CardContent></Card>
            )}
          </Grid>
        </Grid>
      </Box>
      <DishDialog dish={editDish} onClose={() => setEditDish(null)} onSaved={() => { setEditDish(null); loadDishes(); }} />
    </>
  );
};

export default OnlineMenu;
