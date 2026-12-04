import { useState } from "react";
import {
  Alert,
  Button,
  Checkbox,
  Divider,
  FormControlLabel,
  Link,
  Stack,
  Typography,
} from "@mui/material";
import { useLogin } from "../../api/auth.api";
import { useRedirectIfAuthenticated } from "../../api/session";
import AuthCard from "../../components/AuthCard";
import AuthLayout from "../../components/AuthLayout";
import EmailField from "../../components/EmailField";
import GoogleButton from "../../components/GoogleButton";
import PasswordField from "../../components/PasswordField";
import RouteLoader from "../../components/RouteLoader";

function LoginCard() {
  const [show, setShow] = useState(false);
  const [form, setForm] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const login = useLogin();

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
    setServerError("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const nextErrors = {};
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) {
      nextErrors.email = "Enter a valid email address";
    }
    if (!form.password) {
      nextErrors.password = "Enter your password";
    }

    setErrors(nextErrors);
    setServerError("");
    if (Object.keys(nextErrors).length > 0) return;

    try {
      await login.mutateAsync({
        email: form.email.trim(),
        password: form.password,
      });
      window.location.replace("/home/");
    } catch (error) {
      setServerError(
        error?.message || "Something went wrong. Please try again.",
      );
    }
  };

  return (
    <AuthCard
      title="Welcome back"
      subtitle="Sign in to your Bazaar &amp; Shop account."
      onSubmit={handleSubmit}
    >
      {serverError && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {serverError}
        </Alert>
      )}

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
        autoComplete="current-password"
        placeholder="Enter your password"
        show={show}
        onToggleShow={() => setShow(!show)}
      />

      <Stack
        direction="row"
        sx={{ justifyContent: "space-between", alignItems: "center", my: 2 }}
      >
        <FormControlLabel
          sx={{ ml: -1, mr: 0 }}
          control={<Checkbox size="small" sx={{ color: "text.secondary" }} />}
          label={
            <Typography sx={{ fontSize: 14, color: "text.secondary" }}>
              Remember me
            </Typography>
          }
        />
        <Link href="#" sx={{ fontWeight: 700, fontSize: 14 }}>
          Forgot password?
        </Link>
      </Stack>

      <Button
        type="submit"
        fullWidth
        variant="contained"
        disabled={login.isPending}
        sx={{ height: 52, fontSize: 16 }}
      >
        {login.isPending ? "Signing in..." : "Sign in"}
      </Button>

      <Divider sx={{ my: 3, color: "text.secondary", fontSize: 14 }}>
        or continue with
      </Divider>

      <GoogleButton>Continue with Google</GoogleButton>

      <Typography sx={{ textAlign: "center", mt: 3, color: "text.secondary" }}>
        New to Bazaar &amp; Shop?{" "}
        <Link
          href="/register/"
          sx={{
            fontWeight: 500,
            textDecoration: "underline",
            textUnderlineOffset: 3,
          }}
        >
          Create an account
        </Link>
      </Typography>
    </AuthCard>
  );
}

export default function LoginPage() {
  const { isLoading, isAuthenticated } = useRedirectIfAuthenticated();

  if (isLoading || isAuthenticated) {
    return <RouteLoader />;
  }

  return (
    <AuthLayout
      chip="YOUR LOCAL PRICE ADVANTAGE"
      title={
        <>
          More value in
          <br />
          every basket.
        </>
      }
      subtitle="Your nearby shops, everyday essentials, and community price finds — all in one place."
    >
      <LoginCard />
    </AuthLayout>
  );
}
