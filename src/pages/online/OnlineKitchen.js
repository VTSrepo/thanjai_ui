import React, { useEffect, useMemo, useState } from "react";
import {
  Alert, Box, Button, Card, CardContent, Chip, FormControl, Grid, InputLabel, MenuItem, Select, Stack,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography,
} from "@mui/material";
import PrintIcon from "@mui/icons-material/Print";
import { useSearchParams } from "react-router-dom";
import PageHeader from "../../components/PageHeader";
import Loader from "../../components/Loader";
import { useToast } from "../../components/ToastProvider";
import { getSubKitchenList, getSubWeeks } from "../../utilities/service";
import { niceDate } from "../../utilities/shopApi";

const WEEK = { D: "Draft", P: "Open for orders", C: "Cut off", K: "Sent to kitchen" };
const STATUS = { C: ["Paid", "success"], K: ["In kitchen", "primary"], D: ["Delivered", "default"] };
const title = (s) => String(s || "").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

// Kitchen labels: one A6 page per order - order number, customer name, dishes and quantities (no prices or addresses)
const printLabels = async (week, orders, totals, shopName) => {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  doc.setFontSize(15); doc.setFont(undefined, "bold"); doc.text(`Kitchen list – ${niceDate(week.delivery_date)}`, 12, 16);
  doc.setFontSize(10); doc.setFont(undefined, "normal"); doc.text(`${shopName} · ${orders.length} orders · ${totals.reduce((n, t) => n + t.qty, 0)} meals`, 12, 23);
  let y = 34;
  doc.setFont(undefined, "bold"); doc.text("Dish", 12, y); doc.text("Qty", 180, y, { align: "right" }); doc.setFont(undefined, "normal");
  totals.forEach((t) => { y += 7; doc.text(title(t.name), 12, y); doc.text(String(t.qty), 180, y, { align: "right" }); });
  doc.addPage("a6", "portrait");
  orders.forEach((o, i) => {
    if (i) doc.addPage("a6", "portrait");
    doc.setFontSize(9); doc.setFont(undefined, "normal"); doc.text(`${shopName} · ${niceDate(week.delivery_date)}`, 8, 10);
    doc.setFontSize(16); doc.setFont(undefined, "bold"); doc.text(o.order_id, 8, 20);
    doc.setFontSize(13); doc.text(doc.splitTextToSize(o.customer_name || "", 88), 8, 28);
    doc.setFontSize(10); doc.setFont(undefined, "normal"); doc.text(`${o.meals} meals${o.picked_by === "A" ? " (chef's picks)" : ""}`, 8, 36);
    let yy = 44;
    o.items.forEach((it) => { doc.rect(8, yy - 3.5, 4, 4); doc.text(`${it.qty} × ${title(it.name)}${it.topup ? " (top-up)" : ""}`.slice(0, 48), 15, yy); yy += 7; });
  });
  if (!orders.length) { doc.text("No paid orders.", 8, 20); }
  doc.save(`kitchen-${week.delivery_date}.pdf`);
};

/** Meals kitchen list: what to cook and pack per order. No prices, totals, addresses, phones or e-mails. */
const OnlineKitchen = () => {
  document.title = "Kitchen list | Weekly Meals admin";
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [weeks, setWeeks] = useState(null);
  const [date, setDate] = useState("");
  const [data, setData] = useState(null);
  const [q, setQ] = useState("");

  useEffect(() => {
    getSubWeeks().then((r) => {
      setWeeks(r.weeks);
      const asked = params.get("date") && r.weeks.find((w) => w.delivery_date === params.get("date"));
      // the next week already cut off / in the kitchen, else the latest
      const today = new Date().toISOString().slice(0, 10);
      const next = [...r.weeks].reverse().find((w) => ["C", "K"].includes(w.status) && w.delivery_date >= today);
      const pick = asked || next || r.weeks[0];
      if (pick) setDate(pick.delivery_date);
    }).catch((e) => toast.error(e.message));
  }, [toast]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!date) return;
    setData(null);
    getSubKitchenList(date).then(setData).catch((e) => toast.error(e.message));
  }, [date, toast]);

  const orders = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (data?.orders || []).filter((o) => !t || o.order_id.toLowerCase().includes(t) || (o.customer_name || "").toLowerCase().includes(t));
  }, [data, q]);
  if (!weeks) return <Loader />;
  const w = data?.week;

  return (
    <Box>
      <PageHeader title="Kitchen list" subtitle="Paid orders: dishes and quantities to cook and pack" />
      {!weeks.length ? <Alert severity="info">No menu weeks yet.</Alert> : (
        <>
          <Stack direction={{ xs: "column", md: "row" }} spacing={1.5} alignItems={{ md: "center" }} sx={{ mb: 2 }}>
            <FormControl size="small" sx={{ minWidth: 280 }}>
              <InputLabel>Delivery</InputLabel>
              <Select label="Delivery" value={date} onChange={(e) => { setDate(e.target.value); setParams({ date: e.target.value }, { replace: true }); }}>
                {weeks.map((x) => <MenuItem key={x.delivery_date} value={x.delivery_date}>{niceDate(x.delivery_date)} – {WEEK[x.status]}</MenuItem>)}
              </Select>
            </FormControl>
            <TextField size="small" label="Find order or customer" value={q} onChange={(e) => setQ(e.target.value)} sx={{ flexGrow: 1, maxWidth: 360 }} />
            <Box sx={{ flexGrow: 1 }} />
            {w && <Button variant="contained" startIcon={<PrintIcon />} disabled={!data} onClick={() => printLabels(w, data.orders, data.totals, data.shop_name || "Weekly Meals")}>Print kitchen list & labels</Button>}
          </Stack>
          {w && w.status === "P" && <Alert severity="info" sx={{ mb: 2 }}>Customers can still change their meals until the cutoff. Final quantities are ready once the week is cut off.</Alert>}
          {!data ? <Loader inline /> : (
            <Grid container spacing={2}>
              <Grid item xs={12} md={4}>
                <Card><CardContent>
                  <Typography fontWeight={700}>To cook</Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{data.summary.orders} orders · {data.summary.meals} meals{data.indent_numbers ? ` · indents ${data.indent_numbers}` : ""}</Typography>
                  {!data.totals.length && <Typography variant="body2" color="text.secondary">No paid meals yet.</Typography>}
                  {data.totals.map((t) => (
                    <Stack key={t.product_id} direction="row" justifyContent="space-between" sx={{ py: 0.5, borderBottom: 1, borderColor: "divider" }}>
                      <Typography>{title(t.name)}{t.topup_qty ? <Typography component="span" variant="caption" color="text.secondary"> (incl. {t.topup_qty} top-up)</Typography> : null}</Typography><Typography fontWeight={800}>{t.qty}</Typography>
                    </Stack>
                  ))}
                </CardContent></Card>
              </Grid>
              <Grid item xs={12} md={8}>
                <TableContainer component={Card}>
                  <Table size="small">
                    <TableHead><TableRow>{["Order", "Customer", "Dishes", "Meals", "Status"].map((h) => <TableCell key={h} sx={{ fontWeight: 700 }}>{h}</TableCell>)}</TableRow></TableHead>
                    <TableBody>
                      {!orders.length && <TableRow><TableCell colSpan={5} sx={{ color: "text.secondary" }}>No paid orders.</TableCell></TableRow>}
                      {orders.map((o) => (
                        <TableRow key={o.order_id} hover sx={{ verticalAlign: "top" }}>
                          <TableCell sx={{ fontWeight: 700, whiteSpace: "nowrap" }}>{o.order_id}</TableCell>
                          <TableCell>{o.customer_name}</TableCell>
                          <TableCell>{o.items.map((i) => <div key={`${i.product_id}${i.topup ? "T" : ""}`}><b>{i.qty}</b> × {title(i.name)}{i.topup ? " (top-up)" : ""}</div>)}</TableCell>
                          <TableCell>{o.meals}{o.picked_by === "A" ? " (chef)" : ""}</TableCell>
                          <TableCell><Chip size="small" color={STATUS[o.status]?.[1]} label={STATUS[o.status]?.[0] || o.status_label} /></TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Grid>
            </Grid>
          )}
        </>
      )}
    </Box>
  );
};

export default OnlineKitchen;
