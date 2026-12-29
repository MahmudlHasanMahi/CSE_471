import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  List,
  ListItemButton,
  ListItemText,
  TextField,
  Typography,
} from "@mui/material";
import { useAddToCart, useCreateCart, useListCarts } from "../../api/cart.api";

export default function AddToCart({ product, onClose }) {
  const [name, setName] = useState("");
  const { data: carts = [], isLoading, isError, error } = useListCarts();
  const createCart = useCreateCart();
  const addToCart = useAddToCart();

  const handleSelect = (cartId) => {
    // close the pop up only after the product is added
    addToCart.mutate({ cartId, productId: product.id }, { onSuccess: onClose });
  };

  const handleCreate = (event) => {
    event.preventDefault(); // stops the form from reloading the page
    if (!name.trim()) return;
    createCart.mutate({ name }, { onSuccess: () => setName("") });
  };

  // whichever of the three requests failed, if any
  const failed = error ?? createCart.error ?? addToCart.error;

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>Add {product.name} to a cart</DialogTitle>

      <DialogContent>
        {failed && <Alert severity="error">{failed.message}</Alert>}
        {isLoading && <Typography>Loading your carts…</Typography>}
        {!isLoading && !isError && carts.length === 0 && (
          <Typography>No carts yet. Create one below.</Typography>
        )}

        <List>
          {carts.map((cart) => {
            const alreadyAdded = cart.products.some((p) => p.id === product.id);

            return (
              <ListItemButton
                key={cart.id}
                disabled={alreadyAdded || addToCart.isPending}
                onClick={() => handleSelect(cart.id)}
              >
                <ListItemText
                  primary={cart.name}
                  secondary={alreadyAdded ? "Already in this cart" : `${cart.products.length} products`}
                />
              </ListItemButton>
            );
          })}
        </List>

        <Box component="form" onSubmit={handleCreate} sx={{ display: "flex", gap: 1, pt: 1 }}>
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
            sx={{ flexShrink: 0 }}
          >
            Create cart
          </Button>
        </Box>
      </DialogContent>

      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
      </DialogActions>
    </Dialog>
  );
}
