import React, { useState } from "react";
import { Box, Button, Card, IconButton, Stack, Typography } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import RemoveIcon from "@mui/icons-material/Remove";
import { DishImage } from "./MealPicker";

const MAX = 20; // of each dish (the server allows the same)
const LANG_KEY = "shopLang";
const T = {
  en: {
    title: "Top up your order", sub: "Add extra dishes to this week at the regular price.", added: "Your top-ups", add: "Add",
    remove: "Remove one", more: "Add one", each: "each", none: "Nothing else to add this week.",
  },
  fr: {
    title: "Ajoutez à votre commande", sub: "Ajoutez des plats à votre semaine, au prix régulier.", added: "Vos ajouts", add: "Ajouter",
    remove: "Retirer un", more: "Ajouter un", each: "chacun", none: "Rien d’autre à ajouter cette semaine.",
  },
};
const startLang = () => {
  try { const v = localStorage.getItem(LANG_KEY); if (v === "en" || v === "fr") return v; } catch (e) {}
  return String(navigator.language || "").toLowerCase().startsWith("fr") ? "fr" : "en";
};
const money = (n, lang) => Number(n || 0).toLocaleString(lang === "fr" ? "fr-CA" : "en-CA", { style: "currency", currency: "CAD" });
const nice = (s) => String(s || "").toLowerCase();

/**
 * "Top up your order": small cards (photo, name, size, price, +) for this week's top-up dishes, in English or French.
 * Dishes already in the order (as meals or already added) are not offered again; added ones are listed with − / +.
 * value / onChange: { product_id: qty }. `inMeals`: { product_id: qty } of the plan's meals.
 */
const TopupStrip = ({ topups, inMeals, value, onChange, disabled, note }) => {
  const [lang, setLang] = useState(startLang);
  const t = T[lang];
  const list = topups || [];
  const added = list.filter((x) => (value?.[x.product_id] || 0) > 0);
  const offer = list.filter((x) => !(value?.[x.product_id] > 0) && !(inMeals?.[x.product_id] > 0));
  if (!added.length && !offer.length) return null;
  const name = (x) => (lang === "fr" && x.name_fr ? x.name_fr : nice(x.name));
  const size = (x) => (lang === "fr" && x.size_fr ? x.size_fr : x.size) || "";
  const set = (id, n) => onChange({ ...(value || {}), [id]: Math.max(0, Math.min(MAX, n)) });
  const pickLang = (l) => { setLang(l); try { localStorage.setItem(LANG_KEY, l); } catch (e) {} };
  return (
    <Box id="topups" sx={{ my: 2, p: 1.5, borderRadius: 3, bgcolor: "#fff7ea", border: 1, borderColor: "#f3d9a8", scrollMarginTop: 150 }} data-testid="topup-strip" lang={lang}>
      <Stack direction="row" alignItems="flex-start" spacing={1}>
        <Box sx={{ flexGrow: 1 }}>
          <Typography fontWeight={800}>{t.title}</Typography>
          <Typography variant="body2" color="text.secondary">{t.sub}</Typography>
        </Box>
        <Stack direction="row" spacing={0.25}>
          {["en", "fr"].map((l) => (
            <Button key={l} size="small" variant={lang === l ? "contained" : "text"} disableElevation onClick={() => pickLang(l)} sx={{ minWidth: 36, px: 1 }} aria-label={l === "fr" ? "Français" : "English"}>
              {l.toUpperCase()}
            </Button>
          ))}
        </Stack>
      </Stack>
      {note && <Typography variant="body2" sx={{ mt: 1, color: "#8a5a00" }}>{note}</Typography>}

      {added.length > 0 && (
        <Box sx={{ mt: 1.5 }}>
          <Typography variant="body2" fontWeight={700}>{t.added}</Typography>
          {added.map((x) => {
            const n = value[x.product_id];
            return (
              <Stack key={x.product_id} direction="row" alignItems="center" spacing={1} sx={{ py: 0.25 }}>
                <Typography sx={{ flexGrow: 1, textTransform: lang === "fr" && x.name_fr ? "none" : "capitalize" }}>
                  {name(x)}{size(x) ? <Typography component="span" variant="body2" color="text.secondary" sx={{ textTransform: "none" }}> · {size(x)}</Typography> : null}
                </Typography>
                <IconButton size="small" aria-label={`${t.remove}: ${name(x)}`} disabled={disabled} onClick={() => set(x.product_id, n - 1)}><RemoveIcon fontSize="small" /></IconButton>
                <Typography fontWeight={700} sx={{ minWidth: 20, textAlign: "center" }}>{n}</Typography>
                <IconButton size="small" color="primary" aria-label={`${t.more}: ${name(x)}`} disabled={disabled || n >= MAX} onClick={() => set(x.product_id, n + 1)}><AddIcon fontSize="small" /></IconButton>
                <Typography sx={{ minWidth: 72, textAlign: "right" }}>{money(n * x.price, lang)}</Typography>
              </Stack>
            );
          })}
        </Box>
      )}

      {offer.length > 0 && (
        <Box sx={{ display: "flex", gap: 1.5, overflowX: "auto", mt: 1.5, pb: 0.5, scrollSnapType: "x proximity" }}>
          {offer.map((x) => (
            <Card key={x.product_id} variant="outlined" sx={{ flex: "0 0 168px", scrollSnapAlign: "start", display: "flex", flexDirection: "column" }}>
              <DishImage m={x} height={96} />
              <Box sx={{ p: 1, flexGrow: 1 }}>
                <Typography variant="body2" fontWeight={700} sx={{ textTransform: lang === "fr" && x.name_fr ? "none" : "capitalize", lineHeight: 1.25 }}>{name(x)}</Typography>
                {size(x) && <Typography variant="caption" color="text.secondary">{size(x)}</Typography>}
              </Box>
              <Stack direction="row" alignItems="center" sx={{ px: 1, pb: 1 }}>
                <Typography fontWeight={800} sx={{ flexGrow: 1 }}>{money(x.price, lang)}</Typography>
                <IconButton color="primary" sx={{ bgcolor: "#fde7c2", "&:hover": { bgcolor: "#fbd99a" } }} aria-label={`${t.add}: ${name(x)}`} disabled={disabled} onClick={() => set(x.product_id, 1)}>
                  <AddIcon />
                </IconButton>
              </Stack>
            </Card>
          ))}
        </Box>
      )}
    </Box>
  );
};

export const jumpToTopups = () => { const el = document.getElementById("topups"); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); };

export default TopupStrip;
