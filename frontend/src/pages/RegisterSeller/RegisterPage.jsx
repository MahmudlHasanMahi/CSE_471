import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  FormHelperText,
  Link,
  MenuItem,
  TextField,
  Typography,
} from "@mui/material";
import { useRegister } from "../../api/auth.api";
import { useRedirectIfAuthenticated } from "../../api/session";
import AuthCard from "../../components/AuthCard";
import AuthLayout from "../../components/AuthLayout";
import EmailField from "../../components/EmailField";
import FieldLabel from "../../components/FieldLabel";
import PasswordField from "../../components/PasswordField";
import RouteLoader from "../../components/RouteLoader";

const SELLER_HOME = "/seller/";
const STEPS = ["Your account", "Your shop"];
const CATEGORIES = [
  "Grocery",
  "Fruits & vegetables",
  "Fish & meat",
  "Bakery",
  "Pharmacy",
  "Household goods",
  "Other",
];
const linkSx = { fontWeight: 500, textDecoration: "underline" };

function StepBar({ step }) {
  return (
    <Box
      component="ol"
      sx={{ display: "flex", gap: 1.5, p: 0, m: 0, mb: 3, listStyle: "none" }}
    >
      {STEPS.map((label, i) => (
        <Box
          component="li"
          key={label}
          aria-current={i === step ? "step" : undefined}
          sx={{
            flex: 1,
            pt: 1,
            borderTop: 4,
            borderColor: i <= step ? "primary.main" : "divider",
          }}
        >
          <Typography
            sx={{
              fontSize: 13,
              fontWeight: i === step ? 600 : 400,
              color: i === step ? "text.primary" : "text.secondary",
            }}
          >
            {i + 1}. {label}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}

function SellerRegisterCard() {
  const [step, setStep] = useState(0);
  const [show, setShow] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
    shopName: "",
    phone: "",
    category: "",
    address: "",
    agree: false,
  });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const register = useRegister();

  const validate = (current) => {
    const e = {};
    if (current === 0) {
      if (!form.name.trim()) e.name = "Please enter your full name";
      if (!/^\S+@\S+\.\S+$/.test(form.email.trim()))
        e.email = "Enter a valid email address";
      if (form.password.length < 8) e.password = "Use at least 8 characters";
      if (form.confirmPassword !== form.password)
        e.confirmPassword = "Passwords don't match";
    } else {
      if (!form.shopName.trim()) e.shopName = "Please enter your shop name";
      if (!/^\+?[\d\s-]{10,15}$/.test(form.phone.trim()))
        e.phone = "Enter a valid phone number";
      if (!form.category) e.category = "Choose a shop category";
      if (!form.address.trim()) e.address = "Please enter your shop address";
      if (!form.agree) e.agree = "You need to accept the terms to continue";
    }
    return e;
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
    setErrors((prev) => ({ ...prev, [name]: undefined }));
    setServerError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const found = validate(step);
    setErrors(found);
    setServerError("");
    if (Object.keys(found).length) return;

    if (step === 0) {
      setStep(1);
      return;
    }

    try {
      await register.mutateAsync({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        role: "seller",
        shop: {
          name: form.shopName.trim(),
          phone: form.phone.trim(),
          category: form.category,
          address: form.address.trim(),
        },
      });
      window.location.href = SELLER_HOME;
    } catch (err) {
      const msg = err?.message || "Something went wrong. Please try again.";
      if (/email/i.test(msg)) {
        setErrors({ email: msg });
        setStep(0); // the email field is on the first step
      } else setServerError(msg);
    }
  };

  // shared props for the plain text fields
  const field = (name) => ({
    id: name,
    name,
    value: form[name],
    onChange: handleChange,
    error: Boolean(errors[name]),
    helperText: errors[name],
    fullWidth: true,
    sx: { mb: 3 },
  });

  return (
    <AuthCard
      title="Open your shop"
      subtitle="Create a seller account on Bazaar &amp; Shop."
      onSubmit={handleSubmit}
    >
      <StepBar step={step} />

      {step === 0 ? (
        <Box key="account">
          <FieldLabel htmlFor="name">Owner's full name</FieldLabel>
          <TextField
            {...field("name")}
            autoComplete="name"
            placeholder="Your full name"
          />

          <EmailField
            value={form.email}
            onChange={handleChange}
            error={errors.email}
            helperText={errors.email}
          />

          <PasswordField
            id="password"
            name="password"
            label="Password"
            value={form.password}
            onChange={handleChange}
            error={errors.password}
            helperText={errors.password}
            autoComplete="new-password"
            placeholder="Create a password"
            show={show}
            onToggleShow={() => setShow(!show)}
            sx={{ mb: 3 }}
          />

          <PasswordField
            id="confirm-password"
            name="confirmPassword"
            label="Confirm password"
            value={form.confirmPassword}
            onChange={handleChange}
            error={errors.confirmPassword}
            helperText={errors.confirmPassword}
            autoComplete="new-password"
            placeholder="Re-enter your password"
            show={show}
            onToggleShow={() => setShow(!show)}
            sx={{ mb: 3 }}
          />
        </Box>
      ) : (
        <Box key="shop">
          <FieldLabel htmlFor="shopName">Shop name</FieldLabel>
          <TextField
            {...field("shopName")}
            autoComplete="organization"
            placeholder="Name on your signboard"
          />

          <FieldLabel htmlFor="phone">Shop phone number</FieldLabel>
          <TextField
            {...field("phone")}
            type="tel"
            autoComplete="tel"
            placeholder="Number customers can call"
          />

          <FieldLabel htmlFor="category">Shop category</FieldLabel>
          <TextField {...field("category")} select>
            {CATEGORIES.map((c) => (
              <MenuItem key={c} value={c}>
                {c}
              </MenuItem>
            ))}
          </TextField>

          <FieldLabel htmlFor="address">Shop address</FieldLabel>
          <TextField
            {...field("address")}
            multiline
            minRows={2}
            autoComplete="street-address"
            placeholder="Market, road and area"
          />

          <FormControlLabel
            sx={{ ml: -1, mr: 0, mb: errors.agree ? 0 : 2 }}
            control={
              <Checkbox
                name="agree"
                checked={form.agree}
                onChange={handleChange}
                size="small"
                sx={{ color: errors.agree ? "error.main" : "text.secondary" }}
              />
            }
            label={
              <Typography sx={{ fontSize: 14, color: "text.secondary" }}>
                I agree to the{" "}
                <Link href="#" sx={linkSx}>
                  Seller terms
                </Link>{" "}
                and{" "}
                <Link href="#" sx={linkSx}>
                  Privacy policy
                </Link>
                .
              </Typography>
            }
          />
          {errors.agree && (
            <FormHelperText error sx={{ ml: 0.5, mb: 2 }}>
              {errors.agree}
            </FormHelperText>
          )}
        </Box>
      )}

      {serverError && (
        <Alert severity="error" sx={{ mb: 2 }} role="alert">
          {serverError}
        </Alert>
      )}

      <Box sx={{ display: "flex", gap: 1.5 }}>
        {step === 1 && (
          <Button
            type="button"
            variant="outlined"
            onClick={() => setStep(0)}
            disabled={register.isPending}
            sx={{ height: 52, px: 3 }}
          >
            Back
          </Button>
        )}
        <Button
          type="submit"
          fullWidth
          variant="contained"
          disabled={register.isPending}
          sx={{ height: 52, fontSize: 16 }}
        >
          {step === 0
            ? "Continue to shop details"
            : register.isPending
              ? "Creating seller account..."
              : "Create seller account"}
        </Button>
      </Box>

      <Typography sx={{ textAlign: "center", mt: 3, color: "text.secondary" }}>
        Already selling with us?{" "}
        <Link href="/login/" sx={linkSx}>
          Sign in
        </Link>
      </Typography>
      <Typography
        sx={{
          textAlign: "center",
          mt: 1,
          fontSize: 14,
          color: "text.secondary",
        }}
      >
        Here to shop?{" "}
        <Link href="/register/" sx={linkSx}>
          Join as a community member
        </Link>
      </Typography>
    </AuthCard>
  );
}

export default function RegisterPage() {
  const { isLoading, isAuthenticated } = useRedirectIfAuthenticated();

  if (isLoading || isAuthenticated) {
    return <RouteLoader />;
  }

  return (
    <AuthLayout
      chip="FOR LOCAL SHOP OWNERS"
      title={
        <>
          Bring your shop
          <br />
          to the neighbourhood.
        </>
      }
      subtitle="List your products and prices so nearby shoppers can find you and see your latest deals."
    >
      <SellerRegisterCard />
    </AuthLayout>
  );
}
