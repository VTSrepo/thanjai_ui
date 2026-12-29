import React, { useEffect, useState } from "react";
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField, Typography } from "@mui/material";

/** Show from / Show until for top-ups. Empty dates = show straight away / until someone switches it off. */
const TopupDatesDialog = ({ open, title, from, until, onClose, onApply, applyLabel = "Apply" }) => {
  const [f, setF] = useState("");
  const [u, setU] = useState("");
  useEffect(() => { if (open) { setF(from || ""); setU(until || ""); } }, [open, from, until]);
  const bad = f && u && u < f;
  return (
    <Dialog open={!!open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>{title || "Top-up dates"}</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Leave both empty to show the top-up from today until someone switches it off.
        </Typography>
        <Stack spacing={2}>
          <TextField label="Show from" type="date" value={f} onChange={(e) => setF(e.target.value)} InputLabelProps={{ shrink: true }} helperText="Empty = straight away" />
          <TextField label="Show until" type="date" value={u} onChange={(e) => setU(e.target.value)} InputLabelProps={{ shrink: true }} helperText="Empty = until switched off" error={!!bad} />
          {bad && <Alert severity="error">"Show until" must be on or after "Show from".</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={() => { setF(""); setU(""); }}>Clear dates</Button>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={!!bad} onClick={() => onApply({ topup_from: f || null, topup_until: u || null })}>{applyLabel}</Button>
      </DialogActions>
    </Dialog>
  );
};

/** "3 Jan – 17 Jan", "from 3 Jan", "until 17 Jan" or "" */
export const datesText = (from, until) => {
  const d = (x) => new Date(`${x}T12:00:00`).toLocaleDateString("en-CA", { day: "numeric", month: "short" });
  if (from && until) return `${d(from)} – ${d(until)}`;
  if (from) return `from ${d(from)}`;
  if (until) return `until ${d(until)}`;
  return "";
};

export default TopupDatesDialog;
