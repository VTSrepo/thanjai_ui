import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert, Box, Button, Card, CardContent, Checkbox, Chip, Dialog, DialogActions, DialogContent, DialogTitle, InputAdornment,
  Stack, Tab, Table, TableBody, TableCell, TableHead, TableRow, Tabs, TextField, Typography,
} from "@mui/material";
import PageHeader from "../../components/PageHeader";
import Loader from "../../components/Loader";
import { useToast } from "../../components/ToastProvider";
import { useUser } from "../../utilities/UserContext";
import { getSubTopups, saveSubTopups } from "../../utilities/service";
import { DIET, cad, niceDate, niceDateTime } from "../../utilities/shopApi";
import TopupDatesDialog, { datesText } from "../../components/mealsAdmin/TopupDatesDialog";
import { useUnsaved } from "../../components/mealsAdmin/unsaved";

const FIELDS = ["topup", "topup_from", "topup_until", "size", "size_fr", "name_fr"];
const same = (a, b) => String(a ?? "") === String(b ?? "");

/** Why a ticked dish is or is not shown to customers today (worked out by the server for the saved values). */
const STATE = {
  showing: ["Showing now", "success"],
  not_on_menu: ["Not on this week's menu", "default"],
  no_week: ["No menu open for orders", "default"],
  not_started: ["Starts later", "info"],
  ended: ["Dates ended", "default"],
  no_price: ["No price - set it in Dish prices", "warning"],
  not_online: ["Online is off - Dish prices", "warning"],
};

const FrenchDialog = ({ row, onClose, onApply }) => {
  const [v, setV] = useState({ name_fr: "", size_fr: "" });
  useEffect(() => { if (row) setV({ name_fr: row.name_fr || "", size_fr: row.size_fr || "" }); }, [row]);
  if (!row) return null;
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle sx={{ textTransform: "capitalize" }}>French - {row.name.toLowerCase()}</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>Shown to customers whose browser is in French. Empty = the English name / size.</Typography>
        <Stack spacing={2}>
          <TextField label="Name in French" value={v.name_fr} onChange={(e) => setV({ ...v, name_fr: e.target.value })} inputProps={{ maxLength: 150 }} placeholder={row.name} />
          <TextField label="Size in French" value={v.size_fr} onChange={(e) => setV({ ...v, size_fr: e.target.value })} inputProps={{ maxLength: 40 }} placeholder={row.size || "e.g. 16 oz"} />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={() => onApply(v)}>Apply</Button>
      </DialogActions>
    </Dialog>
  );
};

/**
 * Meals admin → Top-ups: tick the dishes customers may add to their week ("Top up your order"), with optional dates.
 * Changes are kept on the screen until "Save" - one save for all, each change logged with the staff member's name.
 */
const OnlineTopups = () => {
  document.title = "Top-ups | Weekly Meals admin";
  const toast = useToast();
  const { can } = useUser();
  const canEdit = can("SUB_SETUP", true);
  const [data, setData] = useState(null);
  const [edits, setEdits] = useState({}); // product_id -> changed fields
  const [view, setView] = useState("ALL");
  const [q, setQ] = useState("");
  const [bulk, setBulk] = useState(false);
  const [french, setFrench] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => getSubTopups().then((r) => { setData(r); setEdits({}); }).catch((e) => toast.error(e.message)), [toast]);
  useEffect(() => { load(); }, [load]);

  const rowOf = useCallback((it) => ({ ...it, ...(edits[it.product_id] || {}) }), [edits]);
  const changed = useMemo(() => (data?.items || []).filter((it) => {
    const e = edits[it.product_id];
    return e && FIELDS.some((k) => k in e && !same(e[k], it[k]));
  }), [data, edits]);
  const dirty = changed.length > 0;
  useUnsaved(dirty && canEdit); // warns before leaving with changes not saved

  if (!data) return <Loader />;
  if (!data.ready) return (
    <>
      <PageHeader title="Top-ups" subtitle="Extra dishes customers can add to their week" />
      <Alert severity="info">Top-ups are switched off until the database update (migration 020) has been run on this server. Please ask IT to run it - nothing else is needed.</Alert>
    </>
  );

  const set = (id, change) => setEdits((e) => ({ ...e, [id]: { ...(e[id] || {}), ...change } }));
  const rows = data.items.map(rowOf);
  const ticked = rows.filter((r) => r.topup === "Y");
  const list = rows.filter((r) => (view === "ALL" || (view === "TICKED" ? r.topup === "Y" : view === "MENU" ? r.on_menu : r.state === "showing" && r.topup === "Y" && !edits[r.product_id]))
    && (!q || `${r.name} ${r.product_id}`.toLowerCase().includes(q.toLowerCase())));
  const showing = data.items.filter((r) => r.state === "showing").length;

  const save = async () => {
    setBusy(true);
    try {
      const changes = changed.map((it) => {
        const e = edits[it.product_id];
        const c = { product_id: it.product_id };
        FIELDS.forEach((k) => { if (k in e && !same(e[k], it[k])) c[k] = e[k] ?? null; });
        return c;
      });
      const r = await saveSubTopups(changes);
      toast.success(r.message);
      await load();
    } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };

  return (
    <Box sx={{ pb: dirty ? 10 : 0 }}>
      <PageHeader title="Top-ups" subtitle='Extra dishes customers can add to their week from the "Top up your order" strip, at the normal price' />
      <Card sx={{ mb: 2 }}><CardContent>
        <Typography variant="body2">
          Tick <b>Eligible for Top-up</b> for the dishes to offer. A ticked dish shows to customers only when it is on that week's menu, switched <b>Online</b> and priced in Dish prices,
          and today is within its dates. No dates = it shows until someone unticks it. Then press <b>Save</b>.
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          {data.week ? <>Menu open for orders: delivery <b>{niceDate(data.week.delivery_date)}</b> (order by {niceDateTime(data.week.cutoff_at)}). </> : "No weekly menu is open for orders right now. "}
          Customers see <b>{showing}</b> top-up{showing === 1 ? "" : "s"} today.
        </Typography>
      </CardContent></Card>

      <Stack direction={{ xs: "column", md: "row" }} spacing={1.5} alignItems={{ md: "center" }} sx={{ mb: 1 }}>
        <Tabs value={view} onChange={(e, v) => setView(v)} variant="scrollable" sx={{ flexGrow: 1 }}>
          <Tab value="ALL" label={`All dishes (${rows.length})`} />
          <Tab value="TICKED" label={`Ticked (${ticked.length})`} />
          <Tab value="MENU" label={`On this week's menu (${rows.filter((r) => r.on_menu).length})`} />
          <Tab value="SHOWING" label={`Showing now (${showing})`} />
        </Tabs>
        <TextField size="small" placeholder="Search dish" value={q} onChange={(e) => setQ(e.target.value)} InputProps={{ startAdornment: <InputAdornment position="start">🔍</InputAdornment> }} />
        {canEdit && <Button variant="outlined" disabled={!ticked.length} onClick={() => setBulk(true)}>Set dates for ticked…</Button>}
        {canEdit && <Button variant="contained" disabled={busy || !dirty} onClick={save}>{dirty ? `Save (${changed.length})` : "Save"}</Button>}
      </Stack>

      <Card sx={{ overflowX: "auto" }}>
        <Table size="small">
          <TableHead><TableRow>
            {["Eligible for Top-up", "Dish", "Price", "This week's menu", "Show from", "Show until", "Size", "", "Customers see it?"].map((h, i) => (
              <TableCell key={i} sx={{ fontWeight: 700, whiteSpace: "nowrap" }}>{h}</TableCell>
            ))}
          </TableRow></TableHead>
          <TableBody>
            {!list.length && <TableRow><TableCell colSpan={9} sx={{ color: "text.secondary" }}>Nothing here.</TableCell></TableRow>}
            {list.map((r) => {
              const isDirty = changed.some((c) => c.product_id === r.product_id);
              const [label, color] = r.topup !== "Y" ? ["-", "default"] : isDirty ? ["Not saved yet", "warning"] : STATE[r.state] || [r.state, "default"];
              const bad = r.topup_from && r.topup_until && r.topup_until < r.topup_from;
              return (
                <TableRow key={r.product_id} hover sx={{ bgcolor: isDirty ? "#fffbea" : undefined }}>
                  <TableCell padding="checkbox" sx={{ textAlign: "center" }}>
                    <Checkbox checked={r.topup === "Y"} disabled={!canEdit} onChange={(e) => set(r.product_id, { topup: e.target.checked ? "Y" : "N" })}
                      inputProps={{ "aria-label": `Eligible for Top-up ${r.name}` }} />
                  </TableCell>
                  <TableCell sx={{ minWidth: 190 }}>
                    <Typography fontWeight={600} sx={{ textTransform: "capitalize" }}>{r.name.toLowerCase()}</Typography>
                    <Typography variant="caption" color="text.secondary">{r.product_id}{DIET[r.diet] ? ` · ${DIET[r.diet].label}` : ""}{r.name_fr ? ` · FR: ${r.name_fr}` : ""}</Typography>
                  </TableCell>
                  <TableCell>{r.price ? cad(r.price) : <Typography variant="caption" color="error">no price</Typography>}</TableCell>
                  <TableCell>{r.on_menu ? <Chip size="small" color="success" variant="outlined" label="On the menu" /> : <Typography variant="caption" color="text.secondary">not on it</Typography>}</TableCell>
                  <TableCell sx={{ minWidth: 150 }}>
                    <TextField size="small" variant="standard" type="date" value={r.topup_from || ""} disabled={!canEdit} error={!!bad}
                      onChange={(e) => set(r.product_id, { topup_from: e.target.value || null })} inputProps={{ "aria-label": `Show from ${r.name}` }} />
                  </TableCell>
                  <TableCell sx={{ minWidth: 150 }}>
                    <TextField size="small" variant="standard" type="date" value={r.topup_until || ""} disabled={!canEdit} error={!!bad}
                      onChange={(e) => set(r.product_id, { topup_until: e.target.value || null })} inputProps={{ "aria-label": `Show until ${r.name}` }} />
                  </TableCell>
                  <TableCell sx={{ width: 110 }}>
                    <TextField size="small" variant="standard" value={r.size || ""} disabled={!canEdit} placeholder="e.g. 16 oz"
                      onChange={(e) => set(r.product_id, { size: e.target.value })} inputProps={{ maxLength: 40, "aria-label": `Size ${r.name}` }} />
                  </TableCell>
                  <TableCell>{canEdit && <Button size="small" onClick={() => setFrench(r)}>French</Button>}</TableCell>
                  <TableCell sx={{ whiteSpace: "nowrap" }}>
                    <Chip size="small" color={color} variant={r.topup === "Y" ? "filled" : "outlined"} label={label} />
                    {r.topup === "Y" && !isDirty && r.state === "not_started" && <Typography variant="caption" display="block" color="text.secondary">{datesText(r.topup_from, r.topup_until)}</Typography>}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Card>

      <Card sx={{ mt: 3 }}><CardContent>
        <Typography fontWeight={700} sx={{ mb: 1 }}>Recent changes</Typography>
        {!data.log.length && <Typography variant="body2" color="text.secondary">No changes yet.</Typography>}
        {data.log.slice(0, 30).map((l, i) => (
          <Typography key={i} variant="body2" sx={{ py: 0.25 }}>
            <Typography component="span" variant="body2" color="text.secondary">{l.changed_date}</Typography> · <b style={{ textTransform: "capitalize" }}>{String(l.product_name || "").toLowerCase()}</b>: {l.change_text.replace(/^Top-up /, "")} · <i>{l.changed_by_name || l.changed_by}</i>
          </Typography>
        ))}
      </CardContent></Card>

      {canEdit && dirty && (
        <Card sx={{ position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 10, borderRadius: 0, boxShadow: 8, bgcolor: "#fffbea" }}>
          <Stack direction="row" spacing={1.5} alignItems="center" justifyContent="flex-end" sx={{ px: 3, py: 1.5 }}>
            <Typography sx={{ flexGrow: 1 }}><b>{changed.length}</b> dish{changed.length === 1 ? "" : "es"} changed - not saved yet</Typography>
            <Button disabled={busy} onClick={() => setEdits({})}>Undo changes</Button>
            <Button variant="contained" size="large" disabled={busy} onClick={save}>Save</Button>
          </Stack>
        </Card>
      )}

      <TopupDatesDialog open={bulk} title={`Dates for the ${ticked.length} ticked dish${ticked.length === 1 ? "" : "es"}`} applyLabel="Set dates"
        onClose={() => setBulk(false)}
        onApply={(d) => { ticked.forEach((r) => set(r.product_id, d)); setBulk(false); toast.success('Dates set - press "Save" to keep them'); }} />
      <FrenchDialog row={french} onClose={() => setFrench(null)} onApply={(v) => { set(french.product_id, v); setFrench(null); }} />
    </Box>
  );
};

export default OnlineTopups;
