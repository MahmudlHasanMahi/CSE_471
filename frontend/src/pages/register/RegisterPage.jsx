import { useState } from "react";
import {
  Alert,
  Button,
  Checkbox,
  Divider,
  FormControlLabel,
  FormHelperText,
  Link,
  TextField,
  Typography,
} from "@mui/material";
import { useRegister } from "../../api/auth.api";
import { useRedirectIfAuthenticated } from "../../api/session";
import AuthCard from "../../components/AuthCard";
import AuthLayout from "../../components/AuthLayout";
import EmailField from "../../components/EmailField";
import FieldLabel from "../../components/FieldLabel";
import GoogleButton from "../../components/GoogleButton";
import PasswordField from "../../components/PasswordField";
import RouteLoader from "../../components/RouteLoader";

function RegisterCard() {
  const [show, setShow] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
    agree: false,
  });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const register = useRegister();

  const validate = () => {
    const e = {};
    if (!form.name.trim()) e.name = "Please enter your full name";
    if (!/^\S+@\S+\.\S+$/.test(form.email))
      e.email = "Enter a valid email address";
    if (form.password.length < 8) e.password = "Use at least 8 characters";
    if (form.confirmPassword !== form.password)
      e.confirmPassword = "Passwords don't match";
    if (!form.agree) e.agree = "You need to accept the terms to continue";
    return e;
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
    // clear this field's error as the user fixes it
    setErrors((prev) => ({ ...prev, [name]: undefined }));
    setServerError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const found = validate();
    setErrors(found);
    setServerError("");
    if (Object.keys(found).length) return;

    try {
      await register.mutateAsync({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
      });
      window.location.href = "/home/";
    } catch (err) {
      const msg = err?.message || "Something went wrong. Please try again.";
      if (/email/i.test(msg)) setErrors({ email: msg });
      else setServerError(msg);
    }
  };

  return (
    <AuthCard
      title="Create your account"
      subtitle="Join Bazaar &amp; Shop and start saving today."
      onSubmit={handleSubmit}
    >
      <FieldLabel htmlFor="name">Full name</FieldLabel>
      <TextField
        id="name"
        name="name"
        value={form.name}
        onChange={handleChange}
        error={Boolean(errors.name)}
        helperText={errors.name}
        fullWidth
        autoComplete="name"
        placeholder="Your full name"
        sx={{ mb: 3 }}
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
        sx={{ mb: 2 }}
      />

      <FormControlLabel
        sx={{ ml: -1, mr: 0, mb: errors.agree ? 0 : 2 }}
        control={
          <Checkbox
            name="agree"
            checked={form.agree}
            onChange={handleChange}
            size="small"
            sx={{
              color: errors.agree ? "error.main" : "text.secondary",
            }}
          />
        }
        label={
          <Typography sx={{ fontSize: 14, color: "text.secondary" }}>
            I agree to the{" "}
            <Link
              href="#"
              sx={{ fontWeight: 500, textDecoration: "underline" }}
            >
              Terms of use
            </Link>{" "}
            and{" "}
            <Link
              href="#"
              sx={{ fontWeight: 500, textDecoration: "underline" }}
            >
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

      {serverError && (
        <Alert severity="error" sx={{ mb: 2 }} role="alert">
          {serverError}
        </Alert>
      )}

      <Button
        type="submit"
        fullWidth
        variant="contained"
        disabled={register.isPending}
        sx={{ height: 52, fontSize: 16 }}
      >
        {register.isPending ? "Creating account..." : "Create account"}
      </Button>

      <Divider sx={{ my: 3, color: "text.secondary", fontSize: 14 }}>
        or sign up with
      </Divider>

      <GoogleButton>Continue with Google</GoogleButton>

      <Typography sx={{ textAlign: "center", mt: 3, color: "text.secondary" }}>
        Already have an account?{" "}
        <Link
          href="/login/"
          sx={{
            fontWeight: 500,
            textDecoration: "underline",
            textUnderlineOffset: 3,
          }}
        >
          Sign in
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
      chip="JOIN YOUR LOCAL MARKET"
      title={
        <>
          Start saving in
          <br />
          every basket.
        </>
      }
      subtitle="Create a free account to compare prices, discover nearby shops, and never miss a local deal."
    >
      <RegisterCard />
    </AuthLayout>
  );
}
