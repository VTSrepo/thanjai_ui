import React, { useCallback, useEffect, useState } from "react";
import {
  Alert, Box, Button, Card, Chip, Dialog, DialogActions, DialogContent, DialogTitle, FormControl, FormControlLabel, Grid, InputAdornment,
  InputLabel, MenuItem, Select, Switch, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography,
} from "@mui/material";
import PageHeader from "../../components/PageHeader";
import Loader from "../../components/Loader";
import { useToast } from "../../components/ToastProvider";
import { useUser } from "../../utilities/UserContext";
import { getSubPromos, saveSubPromo } from "../../utilities/service";
import { cad } from "../../utilities/shopApi";

const empty = { isNew: true, promo_code: "", description: "", discount_type: "P", discount_value: "", min_subtotal: "", valid_from: "", valid_to: "", max_uses: "", max_per_customer: "1", new_customers_only: "N", status: "A" };
const offText = (p) => (p.discount_type === "A" ? `${cad(p.discount_value)} off` : `${p.discount_value}% off`);
const today = () => new Date().toISOString().slice(0, 10);
const state = (p) => {
  if (p.status !== "A") return ["Inactive", "default"];
  if (p.valid_to && p.valid_to < today()) return ["Expired", "default"];
  if (p.valid_from && p.valid_from > today()) return ["Starts later", "info"];
  if (p.max_uses !== null && p.used >= p.max_uses) return ["Used up", "warning"];
  return ["Active", "success"];
};

const PromoDialog = ({ value, onClose, onSave, busy }) => {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  if (!value || !v) return null;
  const set = (k) => (e) => setV({ ...v, [k]: e.target.value });
  const n = (x) => (x === null || x === undefined ? "" : String(x));
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{v.isNew ? "New discount code" : `Edit ${v.promo_code}`}</DialogTitle>
      <DialogContent>
        <Grid container spacing={2} sx={{ pt: 1 }}>
          <Grid item xs={12} sm={6}>
            <TextField fullWidth label="Code" value={v.promo_code} disabled={!v.isNew} helperText="What customers type, e.g. WELCOME10"
              onChange={(e) => setV({ ...v, promo_code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, "") })} />
          </Grid>
          <Grid item xs={12} sm={6}>
            <TextField fullWidth label="Description (customers see it)" value={v.description || ""} onChange={set("description")} />
          </Grid>
          <Grid item xs={6} sm={4}>
            <FormControl fullWidth><InputLabel>Discount</InputLabel>
              <Select label="Discount" value={v.discount_type} onChange={set("discount_type")}>
                <MenuItem value="P">Percent off meals</MenuItem><MenuItem value="A">Amount off meals</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={6} sm={4}>
            <TextField fullWidth type="number" label={v.discount_type === "A" ? "Amount" : "Percent"} value={n(v.discount_value)} onChange={set("discount_value")}
              InputProps={v.discount_type === "A" ? { startAdornment: <InputAdornment position="start">$</InputAdornment> } : { endAdornment: <InputAdornment position="end">%</InputAdornment> }} />
          </Grid>
          <Grid item xs={12} sm={4}>
            <TextField fullWidth type="number" label="Min. meals amount" value={n(v.min_subtotal)} onChange={set("min_subtotal")} helperText="Empty = any"
              InputProps={{ startAdornment: <InputAdornment position="start">$</InputAdornment> }} />
          </Grid>
          <Grid item xs={6}><TextField fullWidth type="date" label="Valid from" InputLabelProps={{ shrink: true }} value={v.valid_from || ""} onChange={set("valid_from")} helperText="Empty = from today" /></Grid>
          <Grid item xs={6}><TextField fullWidth type="date" label="Valid to" InputLabelProps={{ shrink: true }} value={v.valid_to || ""} onChange={set("valid_to")} helperText="Empty = no end" /></Grid>
          <Grid item xs={6}><TextField fullWidth type="number" label="Total uses allowed" value={n(v.max_uses)} onChange={set("max_uses")} helperText="Weeks, all customers. Empty = no limit" /></Grid>
          <Grid item xs={6}><TextField fullWidth type="number" label="Uses per customer" value={n(v.max_per_customer)} onChange={set("max_per_customer")} helperText="Empty = no limit" /></Grid>
          <Grid item xs={12} sm={7}>
            <FormControlLabel control={<Switch checked={v.new_customers_only === "Y"} onChange={(e) => setV({ ...v, new_customers_only: e.target.checked ? "Y" : "N" })} />} label="New customers only (first paid order)" />
          </Grid>
          <Grid item xs={12} sm={5}>
            <FormControlLabel control={<Switch checked={v.status === "A"} onChange={(e) => setV({ ...v, status: e.target.checked ? "A" : "I" })} />} label="Active" />
          </Grid>
        </Grid>
        <Alert severity="info" sx={{ mt: 2 }}>
          A code takes money off one week's meals (after the plan discount), before delivery and tax. Customers enter it at checkout, or in My account for a week they have not paid yet.
        </Alert>
      </DialogContent>
      <DialogActions><Button onClick={onClose}>Cancel</Button><Button variant="contained" disabled={busy} onClick={() => onSave(v)}>Save</Button></DialogActions>
    </Dialog>
  );
};

const OnlinePromos = () => {
  document.title = "Discount codes | Weekly Meals admin";
  const toast = useToast();
  const { can } = useUser();
  const canEdit = can("SUB_SETUP", true);
  const [rows, setRows] = useState(null);
  const [edit, setEdit] = useState(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => getSubPromos().then((r) => setRows(r.promos)).catch((e) => toast.error(e.message)), [toast]);
  useEffect(() => { load(); }, [load]);
  const save = async (v) => {
    setBusy(true);
    try { const r = await saveSubPromo(v); toast.success(r.message); setEdit(null); load(); } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  };
  if (!rows) return <Loader />;
  return (
    <Box>
      <PageHeader title="Discount codes" subtitle="Promotion codes customers can apply to a week's meals"
        action={canEdit && <Button variant="contained" onClick={() => setEdit({ ...empty })}>New code</Button>} />
      <Card sx={{ overflowX: "auto" }}>
        <Table size="small">
          <TableHead><TableRow>{["Code", "Discount", "Rules", "Valid", "Used (paid)", "Given", "Status", ""].map((h) => <TableCell key={h} sx={{ fontWeight: 700, whiteSpace: "nowrap" }}>{h}</TableCell>)}</TableRow></TableHead>
          <TableBody>
            {!rows.length && <TableRow><TableCell colSpan={8} sx={{ color: "text.secondary" }}>No discount codes yet. Create one with New code.</TableCell></TableRow>}
            {rows.map((p) => {
              const [label, color] = state(p);
              const rules = [p.min_subtotal !== null ? `meals ${cad(p.min_subtotal)}+` : null, p.max_per_customer !== null ? `${p.max_per_customer}× per customer` : null,
                p.max_uses !== null ? `${p.max_uses} uses in all` : null, p.new_customers_only === "Y" ? "new customers" : null].filter(Boolean).join(" · ");
              return (
                <TableRow key={p.promo_code} hover>
                  <TableCell><Typography fontWeight={800} sx={{ fontFamily: "monospace" }}>{p.promo_code}</Typography><Typography variant="caption" color="text.secondary">{p.description}</Typography></TableCell>
                  <TableCell sx={{ whiteSpace: "nowrap" }}>{offText(p)}</TableCell>
                  <TableCell>{rules || "-"}</TableCell>
                  <TableCell sx={{ whiteSpace: "nowrap" }}>{p.valid_from || p.valid_to ? `${p.valid_from || "now"} → ${p.valid_to || "no end"}` : "Always"}</TableCell>
                  <TableCell>{p.used} ({p.paid})</TableCell>
                  <TableCell>{cad(p.given)}</TableCell>
                  <TableCell><Chip size="small" color={color} label={label} /></TableCell>
                  <TableCell>{canEdit && <Button size="small" onClick={() => setEdit({ ...p, isNew: false })}>Edit</Button>}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Card>
      <PromoDialog value={edit} busy={busy} onClose={() => setEdit(null)} onSave={save} />
    </Box>
  );
};

export default OnlinePromos;
