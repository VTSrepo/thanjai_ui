import React from "react";
import { Box, Divider, Typography } from "@mui/material";
import { cad } from "../../utilities/shopApi";

/**
 * The week's bill with every discount on its own line, so customers see what they save:
 *   Meals at regular price, Plan discount, Discount code, Top-ups, Delivery, GST, QST, Total (+ "You save").
 * Takes a checkout quote (priceFor) or a saved order from the server.
 */
export const billOf = (p) => {
  const subtotal = Number(p.subtotal || 0);
  const regular = Math.max(Number(p.regular_amount ?? p.regular ?? subtotal), subtotal);
  return {
    regular, subtotal, planDiscount: Math.round((regular - subtotal) * 100) / 100,
    promoCode: p.promo_code || null, promo: Number(p.promo_discount ?? p.promo ?? 0),
    fee: Number(p.delivery_fee ?? p.fee ?? 0), gst: Number(p.gst_amount ?? p.gst ?? 0), qst: Number(p.qst_amount ?? p.qst ?? 0),
    topups: Number(p.topup_amount ?? p.topups ?? 0),
    total: Number(p.total || 0),
  };
};

const Line = ({ label, value, color, bold, small }) => (
  <Box sx={{ display: "flex", justifyContent: "space-between", py: 0.25, color }}>
    <Typography variant={small ? "body2" : "body1"} fontWeight={bold ? 800 : undefined} color="inherit">{label}</Typography>
    <Typography variant={small ? "body2" : "body1"} fontWeight={bold ? 800 : undefined} color="inherit" sx={{ whiteSpace: "nowrap" }}>{value}</Typography>
  </Box>
);

const BillLines = ({ p, planLabel = "Plan discount", totalLabel = "Total this week", small, feeCovered }) => {
  const b = billOf(p);
  const saved = Math.round((b.planDiscount + b.promo) * 100) / 100;
  const green = "#2e7d32";
  return (
    <Box>
      <Line small={small} label="Meals at regular price" value={cad(b.regular)} />
      {b.planDiscount > 0 && <Line small={small} label={planLabel} value={`− ${cad(b.planDiscount)}`} color={green} />}
      {b.promo > 0 && <Line small={small} label={`Discount code ${b.promoCode || ""}`.trim()} value={`− ${cad(b.promo)}`} color={green} />}
      {(b.planDiscount > 0 || b.promo > 0) && <Line small={small} label="Meals after discounts" value={cad(b.subtotal - b.promo)} />}
      {b.topups > 0 && <Line small={small} label="Top-ups" value={cad(b.topups)} />}
      <Line small={small} label="Delivery" value={b.fee ? cad(b.fee) : feeCovered ? "On your other plan" : "Free"} />
      {b.gst > 0 && <Line small={small} label="GST" value={cad(b.gst)} />}
      {b.qst > 0 && <Line small={small} label="QST" value={cad(b.qst)} />}
      <Divider sx={{ my: 0.5 }} />
      <Line small={small} label={totalLabel} value={cad(b.total)} bold />
      {saved > 0 && <Typography variant="body2" sx={{ color: green, fontWeight: 700, textAlign: "right" }}>You save {cad(saved)}</Typography>}
    </Box>
  );
};

export default BillLines;
