import { useSearchParams } from "react-router-dom";
import { useGetMyShops } from "../../api/shop.api";

export function useSellerShop() {
  const { data, isLoading, isError, error } = useGetMyShops();
  const [searchParams] = useSearchParams();
  const shops = data ?? [];
  const requestedId = searchParams.get("storeId");

  const selectedShop =
    shops.find((shop) => shop.id === requestedId) ??
    shops.find((shop) => shop.isVerified) ??
    shops[0] ??
    null;

  return { shops, selectedShop, isLoading, isError, error };
}
