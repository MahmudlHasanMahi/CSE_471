import { useState } from "react";
import { Alert, Box, Button, Skeleton, TextField, Typography } from "@mui/material";
import { useCreateCart, useListCarts } from "../../api/cart.api";
import CartCard from "./cartCard";

export default function CartList() {
  const [name, setName] = useState("");
  const { data: carts = [], isLoading, isError, error } = useListCarts();
  const createCart = useCreateCart();

  const handleCreate = (event) => {
    event.preventDefault(); // stops the form from reloading the page
    if (!name.trim()) return;

    // empty the field only after the cart is created
    createCart.mutate({ name }, { onSuccess: () => setName("") });
  };

  return (
    <Box sx={{ maxWidth: 800, mx: "auto", px: 2, py: 4 }}>
      <Typography component="h1" sx={{ fontSize: 30, fontWeight: 600, mb: 3 }}>
        Your carts
      </Typography>

      <Box component="form" onSubmit={handleCreate} sx={{ display: "flex", gap: 2, mb: 3 }}>
        <TextField
          fullWidth
          label="New cart name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <Button
          type="submit"
          variant="contained"
          disabled={!name.trim() || createCart.isPending}
          sx={{ flexShrink: 0, px: 3 }}
        >
          Create cart
        </Button>
      </Box>

      {createCart.isError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {createCart.error.message}
        </Alert>
      )}

      {isError && <Alert severity="error">{error.message}</Alert>}
      {isLoading && <Skeleton variant="rounded" height={180} />}
      {!isLoading && !isError && carts.length === 0 && (
        <Typography sx={{ color: "text.secondary" }}>
          No carts yet. Create your first one above.
        </Typography>
      )}

      <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        {carts.map((cart) => (
          <CartCard key={cart.id} cart={cart} />
        ))}
      </Box>
    </Box>
  );
}
