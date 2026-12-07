import { useState } from "react";
import {
  Avatar,
  Box,
  Button,
  Divider,
  IconButton,
  InputAdornment,
  MenuItem,
  Paper,
  TextField,
  Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import AddIcon from "@mui/icons-material/Add";
import RemoveIcon from "@mui/icons-material/Remove";
import CheckIcon from "@mui/icons-material/Check";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import ReceiptLongOutlinedIcon from "@mui/icons-material/ReceiptLongOutlined";
import ShopLocationStep from "./ShopLocation";
import ReviewStep from "./ReviewStep";
import { colors } from "../../theme";

const STEPS = ["Receipt & details", "Shop & location", "Review & submit"];
const CATEGORIES = [
  "Grocery",
  "Vegetables",
  "Fruits",
  "Meat & Fish",
  "Household",
];
const UNITS = ["kg", "g", "L", "ml", "pcs", "dozen", "pack"];
const CHECKLIST = [
  "Check product and price details",
  "Confirm the shop name",
  "Add the purchase location",
  "Review your receipt information",
];

const taka = (n) => `৳${n.toFixed(2)}`;

const trim = (v) => (v ?? "").toString().trim();

const validateStep = (step, form) => {
  const errors = {};
  if (step === 0) {
    if (!trim(form.name)) errors.name = "Product name is required";
    if (!trim(form.category)) errors.category = "Category is required";
    if (
      trim(form.qty) === "" ||
      Number.isNaN(Number(form.qty)) ||
      Number(form.qty) < 1
    )
      errors.qty = "Quantity is required";
    if (
      trim(form.price) === "" ||
      Number.isNaN(Number(form.price)) ||
      Number(form.price) < 0
    )
      errors.price = "Unit price is required";
    if (!trim(form.date)) errors.date = "Purchase date is required";
  } else if (step === 1) {
    if (!trim(form.shop)) errors.shop = "Shop name is required";
  }
  return errors;
};

// Local date as YYYY-MM-DD (what <input type="date"> expects)
const today = () => new Date().toLocaleDateString("en-CA");

// "2026-11-18" -> "18 Nov 2026" (for the summary card)
const formatDate = (iso) =>
  iso
    ? new Date(`${iso}T00:00:00`).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "—";

const getInitialForm = () => ({
  name: "Miniket rice",
  category: "Grocery",
  sizeValue: "1",
  sizeUnit: "kg",
  qty: "2",
  price: "72",
  date: today(),
  notes: "None",
  shop: "Karim General Store",
  location: "Mirpur 10, Dhaka",
});

/* ---------- small reusable pieces ---------- */

const Field = ({ label, children }) => (
  <Box>
    <Typography variant="body2" fontWeight={700} mb={0.75}>
      {label}
    </Typography>
    {children}
  </Box>
);

const CardHeader = ({ title, subtitle, tag }) => (
  <>
    <Box
      sx={{
        p: 3,
        display: "flex",
        justifyContent: "space-between",
        alignItems: "flex-start",
      }}
    >
      <Box>
        <Typography variant="h6" fontWeight={700}>
          {title}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {subtitle}
        </Typography>
      </Box>
      <Typography
        variant="caption"
        color="text.secondary"
        fontWeight={700}
        letterSpacing={1}
      >
        {tag}
      </Typography>
    </Box>
    <Divider />
  </>
);

// Number input with − / + buttons. `integer` blocks decimals; `min` is the lowest allowed value.
const NumberField = ({
  value,
  onChange,
  integer = false,
  min = 0,
  error = false,
  helperText = "",
}) => {
  const step = (d) => onChange(String(Math.max(min, (Number(value) || 0) + d)));
  const clean = (v) => v.replace(integer ? /\D/g : /[^\d.]/g, "");
  const btn = {
    width: 26,
    height: 26,
    ml: 0.75,
    border: `1px solid ${colors.border}`,
    borderRadius: 1.5,
    color: "primary.main",
  };
  return (
    <TextField
      fullWidth
      value={value}
      onChange={(e) => onChange(clean(e.target.value))}
      onBlur={() => {
        if (trim(value) !== "")
          onChange(String(Math.max(min, Number(value) || 0)));
      }}
      error={error}
      helperText={helperText}
      inputProps={{ inputMode: integer ? "numeric" : "decimal" }}
      InputProps={{
        endAdornment: (
          <InputAdornment position="end">
            <IconButton sx={btn} onClick={() => step(-1)}>
              <RemoveIcon sx={{ fontSize: 14 }} />
            </IconButton>
            <IconButton sx={btn} onClick={() => step(1)}>
              <AddIcon sx={{ fontSize: 14 }} />
            </IconButton>
          </InputAdornment>
        ),
      }}
    />
  );
};

// Package size = a number + a unit picked from a list (e.g. "500" + "g")
const UnitField = ({ value, unit, onValueChange, onUnitChange }) => (
  <Box sx={{ display: "grid", gridTemplateColumns: "1fr 120px", gap: 1 }}>
    <TextField
      value={value}
      onChange={(e) => onValueChange(e.target.value.replace(/[^\d.]/g, ""))}
      inputProps={{ inputMode: "decimal" }}
    />
    <TextField
      select
      value={unit}
      onChange={(e) => onUnitChange(e.target.value)}
    >
      {UNITS.map((u) => (
        <MenuItem key={u} value={u}>
          {u}
        </MenuItem>
      ))}
    </TextField>
  </Box>
);

/* ---------- page sections ---------- */

// Steps before `active` are "done": green circle with a check, and clickable to go back
const StepTabs = ({ active = 0, onSelect }) => (
  <Box
    sx={{
      display: "grid",
      gridTemplateColumns: { xs: "1fr", md: "repeat(3, 1fr)" },
      gap: 2,
      mb: 4,
    }}
  >
    {STEPS.map((label, i) => {
      const isActive = i === active;
      const isDone = i < active;
      return (
        <Paper
          key={label}
          variant="outlined"
          onClick={isDone ? () => onSelect(i) : undefined}
          sx={{
            px: 2,
            py: 1.5,
            display: "flex",
            alignItems: "center",
            gap: 1.5,
            cursor: isDone ? "pointer" : "default",
            bgcolor: isActive ? alpha(colors.plum, 0.05) : "background.paper",
            borderColor: isActive ? colors.plumSoft : "divider",
          }}
        >
          <Avatar
            sx={{
              width: 28,
              height: 28,
              fontSize: 13,
              fontWeight: 700,
              bgcolor: isDone
                ? "success.main"
                : isActive
                  ? "primary.main"
                  : colors.hairline,
              color: isDone || isActive ? "#fff" : "text.secondary",
            }}
          >
            {isDone ? <CheckIcon sx={{ fontSize: 16 }} /> : i + 1}
          </Avatar>
          <Typography
            variant="body2"
            fontWeight={600}
            color={isActive || isDone ? "text.primary" : "text.secondary"}
          >
            {label}
          </Typography>
        </Paper>
      );
    })}
  </Box>
);

const ReceiptCard = () => (
  <Paper variant="outlined">
    <CardHeader
      title="Purchase receipt"
      subtitle="Upload a receipt and let AI help fill in the details."
      tag="OPTIONAL"
    />
    <Box sx={{ p: 3 }}>
      <Box
        component="label"
        sx={{
          display: "block",
          py: 5,
          textAlign: "center",
          cursor: "pointer",
          border: `1.5px dashed ${colors.border}`,
          borderRadius: 1,
          bgcolor: alpha(colors.blush, 0.4),
        }}
      >
        <input hidden type="file" accept="image/jpeg,image/png,image/webp" />
        <ReceiptLongOutlinedIcon sx={{ fontSize: 36 }} />
        <Typography sx={{ fontWeight: 700 }} mt={1}>
          Drop your receipt image here
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: "10px" }}>
          or browse files from your device
        </Typography>
        <Typography variant="caption" color="text.secondary">
          JPG, PNG or WEBP · Maximum 10 MB
        </Typography>
      </Box>
      <Typography
        variant="caption"
        color="text.secondary"
        display="block"
        mt={2}
      >
        ✦ AI assisted entry. Receipt details can be extracted automatically.
        Please review the suggested values and correct anything that does not
        look right before submitting.
      </Typography>
    </Box>
  </Paper>
);

const SummaryCard = ({ form, total }) => {
  const rows = [
    ["Product", form.name],
    ["Quantity", `${form.qty} × ${form.sizeValue} ${form.sizeUnit}`],
    ["Shop", form.shop || "—"],
    ["Purchase date", formatDate(form.date)],
  ];
  return (
    <Paper variant="outlined" sx={{ p: 3 }}>
      <Typography fontWeight={700} fontSize={17} mb={1}>
        Purchase summary
      </Typography>
      {rows.map(([label, value]) => (
        <Box key={label}>
          <Box
            sx={{ display: "flex", justifyContent: "space-between", py: 1.5 }}
          >
            <Typography variant="body2" color="text.secondary">
              {label}
            </Typography>
            <Typography variant="body2" fontWeight={600}>
              {value}
            </Typography>
          </Box>
          <Divider />
        </Box>
      ))}
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          pt: 2,
        }}
      >
        <Typography variant="body2" fontWeight={700}>
          Purchase total
        </Typography>
        <Typography fontSize={26} fontWeight={800}>
          {taka(total)}
        </Typography>
      </Box>
    </Paper>
  );
};

const ChecklistCard = () => (
  <Paper variant="outlined" sx={{ p: 3 }}>
    <Typography fontWeight={700} fontSize={17} mb={1.5}>
      Before you submit
    </Typography>
    {CHECKLIST.map((item) => (
      <Box
        key={item}
        sx={{ display: "flex", alignItems: "center", gap: 1, py: 0.75 }}
      >
        <CheckIcon sx={{ fontSize: 16, color: "text.secondary" }} />
        <Typography variant="body2" color="text.secondary">
          {item}
        </Typography>
      </Box>
    ))}
  </Paper>
);

const HelpCard = () => (
  <Paper
    variant="outlined"
    sx={{
      p: 2.5,
      bgcolor: alpha(colors.yellow, 0.1),
      borderColor: alpha(colors.yellowDark, 0.7),
    }}
  >
    <Typography
      variant="body2"
      fontWeight={700}
      sx={{ color: "#6B4A00" }}
      mb={0.5}
    >
      ✦ Help improve local price data
    </Typography>
    <Typography variant="body2" color="text.secondary">
      Your purchase post helps nearby customers understand current prices.
      Receipt scanning is only a shortcut — you stay in control and can edit
      every field before submitting.
    </Typography>
  </Paper>
);

/* ---------- page ---------- */

export default function MakePost() {
  const [step, setStep] = useState(0); // 0 = details, 1 = shop & location, 2 = review
  const [form, setForm] = useState(getInitialForm);
  const [submitted, setSubmitted] = useState(false);
  const [errors, setErrors] = useState({});
  const set = (key) => (value) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };
  const onText = (key) => (e) => set(key)(e.target.value);

  const total = (Number(form.qty) || 0) * (Number(form.price) || 0);

  const goNext = (fromStep) => {
    const stepErrors = validateStep(fromStep, form);
    setErrors(stepErrors);
    if (Object.keys(stepErrors).length === 0) setStep(fromStep + 1);
  };

  const goToStep = (target) => {
    setErrors({});
    setStep(target);
  };

  // Data shown on the review step; `step` is the step the Edit button goes back to
  const reviewSections = [
    {
      title: "Purchase details",
      step: 0,
      rows: [
        ["Product", form.name],
        ["Category", form.category],
        ["Package size", `${form.sizeValue} ${form.sizeUnit}`],
        ["Quantity", form.qty],
        ["Unit price", taka(Number(form.price) || 0)],
        ["Total amount", taka(total)],
        ["Purchase date", formatDate(form.date)],
        ["Notes", form.notes || "—"],
      ],
    },
    {
      title: "Shop & location",
      step: 1,
      rows: [
        ["Shop", form.shop || "—"],
        ["Location", form.location || "—"],
      ],
    },
  ];

  const handleSubmit = () => {
    const allErrors = { ...validateStep(0, form), ...validateStep(1, form) };
    if (Object.keys(allErrors).length > 0) {
      setErrors(allErrors);
      return;
    }
    // TODO: send `form` to your API here
    setSubmitted(true);
  };

  const startNewPost = () => {
    setForm(getInitialForm());
    setStep(0);
    setSubmitted(false);
    setErrors({});
  };

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "background.default", pb: 6 }}>


      <Box sx={{ maxWidth: 1240, mx: "auto", px: 3, pt: 5 }}>
        {/* Page title */}
        <Box
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
          }}
        >
          <Box>
            <Typography
              sx={{
                fontSize: 12,
                fontWeight: 800,
                letterSpacing: "0.02em",
                lineHeight: 1.5,
                color: "text.secondary",
                mb: 1.5,
              }}
            >
              COMMUNITY CONTRIBUTIONS
            </Typography>
            <Typography
              component="h1"
              sx={{
                fontSize: 35,
                fontWeight: 800,
                letterSpacing: "-0.02em",
                lineHeight: 1.2,
              }}
            >
              Create a Purchase Post
            </Typography>
            <Typography
              sx={{
                fontSize: 17,
                lineHeight: 1.5,
                color: "text.secondary",
                mt: 1.5,
                mb: 3,
              }}
            >
              Share what you bought, where you bought it, and help others
              compare local prices.
            </Typography>
          </Box>
          <Typography
            variant="caption"
            color="text.secondary"
            fontWeight={600}
            sx={{ mt: 3.5 }}
          >
            Example post · Not submitted
          </Typography>
        </Box>

        <StepTabs
          active={submitted ? STEPS.length : step}
          onSelect={(i) => !submitted && goToStep(i)}
        />

        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", md: "1fr 400px" },
            gap: 3,
            alignItems: "start",
          }}
        >
          {/* Left column: changes with the step */}
          <Box sx={{ display: "grid", gap: 3 }}>
            {step === 0 && (
              <>
                <ReceiptCard />

                <Paper variant="outlined">
                  <CardHeader
                    title="Purchase information"
                    subtitle="Enter or edit the details of your purchase."
                    tag="* REQUIRED"
                  />
                  <Box sx={{ p: 3, display: "grid", gap: 2.5 }}>
                    <Typography fontWeight={700} fontSize={17}>
                      1&nbsp;&nbsp;What did you purchase?
                    </Typography>

                    <Field label="Product name *">
                      <TextField
                        fullWidth
                        value={form.name}
                        onChange={onText("name")}
                        error={!!errors.name}
                        helperText={errors.name || ""}
                      />
                    </Field>

                    <Box
                      sx={{
                        display: "grid",
                        gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
                        gap: 2.5,
                      }}
                    >
                      <Field label="Category *">
                        <TextField
                          select
                          fullWidth
                          value={form.category}
                          onChange={onText("category")}
                          error={!!errors.category}
                          helperText={errors.category || ""}
                        >
                          {CATEGORIES.map((c) => (
                            <MenuItem key={c} value={c}>
                              {c}
                            </MenuItem>
                          ))}
                        </TextField>
                      </Field>
                      <Field label="Unit / package size">
                        <UnitField
                          value={form.sizeValue}
                          unit={form.sizeUnit}
                          onValueChange={set("sizeValue")}
                          onUnitChange={set("sizeUnit")}
                        />
                      </Field>

                      <Field label="Quantity *">
                        <NumberField
                          integer
                          min={1}
                          value={form.qty}
                          onChange={set("qty")}
                          error={!!errors.qty}
                          helperText={errors.qty || ""}
                        />
                      </Field>
                      <Field label="Unit price (৳) *">
                        <NumberField
                          value={form.price}
                          onChange={set("price")}
                          error={!!errors.price}
                          helperText={errors.price || ""}
                        />
                      </Field>

                      <Field label="Total amount (৳)">
                        <TextField
                          fullWidth
                          value={taka(total)}
                          InputProps={{ readOnly: true }}
                        />
                      </Field>
                      <Field label="Purchase date *">
                        <TextField
                          fullWidth
                          type="date"
                          value={form.date}
                          onChange={onText("date")}
                          inputProps={{ max: today() }}
                          error={!!errors.date}
                          helperText={errors.date || ""}
                        />
                      </Field>
                    </Box>

                    <Typography
                      variant="caption"
                      color="text.secondary"
                      mt={-1.5}
                    >
                      Calculated from quantity × unit price.
                    </Typography>

                    <Field label="Additional notes (optional)">
                      <TextField
                        fullWidth
                        multiline
                        rows={3}
                        value={form.notes}
                        onChange={onText("notes")}
                        sx={{ "& .MuiOutlinedInput-root": { height: "auto" } }}
                      />
                    </Field>
                  </Box>
                </Paper>

                {/* Actions */}
                <Box
                  sx={{ display: "flex", justifyContent: "flex-end", gap: 1.5 }}
                >
                  <Button
                    variant="outlined"
                    onClick={() => {
                      setForm(getInitialForm());
                      setErrors({});
                    }}
                    sx={{
                      height: 44,
                      color: "primary.main",
                      borderColor: "divider",
                      bgcolor: "background.paper",
                    }}
                  >
                    Reset example
                  </Button>
                  <Button
                    variant="contained"
                    endIcon={<ArrowForwardIcon />}
                    onClick={() => goNext(0)}
                    sx={{ height: 44 }}
                  >
                    Continue to shop & location
                  </Button>
                </Box>
              </>
            )}

            {step === 1 && (
              <ShopLocationStep
                form={form}
                onChange={(key, value) => set(key)(value)}
                onBack={() => goToStep(0)}
                onNext={() => goNext(1)}
                shopError={errors.shop}
              />
            )}

            {step === 2 && !submitted && (
              <ReviewStep
                sections={reviewSections}
                onEdit={goToStep}
                onBack={() => goToStep(1)}
                onSubmit={handleSubmit}
              />
            )}

            {submitted && (
              <Paper variant="outlined" sx={{ p: 5, textAlign: "center" }}>
                <Avatar
                  sx={{
                    width: 48,
                    height: 48,
                    mx: "auto",
                    mb: 2,
                    bgcolor: "success.main",
                  }}
                >
                  <CheckIcon />
                </Avatar>
                <Typography fontWeight={700} fontSize={20}>
                  Purchase post submitted
                </Typography>
                <Typography color="text.secondary" mt={1} mb={3}>
                  Thanks for helping the community compare local prices.
                </Typography>
                <Button variant="contained" onClick={startNewPost}>
                  Post another purchase
                </Button>
              </Paper>
            )}
          </Box>

          {/* Right column */}
          <Box sx={{ display: "grid", gap: 3 }}>
            <SummaryCard form={form} total={total} />
            <ChecklistCard />
            <HelpCard />
          </Box>

          <Typography
            color="text.secondary"
            display="block"
            sx={{ textAlign: "center", fontSize: "0.8em" }}
            mt={2}
          >
            By submitting, you confirm that the purchase information is accurate
            to the best of your knowledge.
          </Typography>
        </Box>
      </Box>
    </Box>
  );
}
