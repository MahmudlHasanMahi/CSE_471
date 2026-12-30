import coreApi from "./api";
import { errorMessage } from "../utils";
import {
  useQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";

// API Functions for calling the backend

async function request(fn, fallbackMessage) {
  try {
    const { data } = await fn();
    return data;
  } catch (err) {
    throw new Error(errorMessage(err, fallbackMessage), { cause: err });
  }
}

async function fetchCarts() {
  return request(
    () => coreApi.get("/carts"),
    "Unable to fetch User Carts.",
  );
}

async function createCart(payload) {
  return request(
    () => coreApi.post("/carts", payload),
    "Unable to create cart.",
  );
}

async function renameCart({ cartId, name }) {
  return request(
    () => coreApi.patch(`/carts/${cartId}`, {name}),
    "Unable to rename Cart.",
  );
}

async function deleteCart(cartId) {
  return request(
    () => coreApi.delete(`/carts/${cartId}`),
    "Unable to delete Cart.",
  );
}

async function addProduct({ cartId, productId }) {
  return request(
    () => coreApi.post(`/carts/${cartId}/products/${productId}`),
    "Unable to add product to Cart.",
  );
}

async function deleteProduct({ cartId, productId }) {
  return request(
    () => coreApi.delete(`/carts/${cartId}/products/${productId}`),
    "Unable to remove product from Cart.",
  );
}

async function updateProductQuantity({ cartId, productId, quantity }) {
  return request(
    () => coreApi.patch(`/carts/${cartId}/products/${productId}`, { quantity }),
    "Unable to update product quantity.",
  );
}

// Hooks (call these from frontend)

export function useListCarts() {
  return useQuery({
    queryKey: ["carts"], // will call this query again if key is invalidated
    queryFn: fetchCarts,
  });
}

// Shared by all the changes: run the request, then refresh the carts list
function useCartMutation(mutationFn) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["carts"] }); // invalidating the queryKey refreshes the cart list
    },
  });
}

export function useCreateCart() {
  return useCartMutation(createCart);
}

export function useRenameCart() {
  return useCartMutation(renameCart);
}

export function useDeleteCart() {
  return useCartMutation(deleteCart);
}

export function useAddToCart() {
  return useCartMutation(addProduct);
}

export function useRemoveFromCart() {
  return useCartMutation(deleteProduct);
}

export function useUpdateQuantity() {
  return useCartMutation(updateProductQuantity);
}
