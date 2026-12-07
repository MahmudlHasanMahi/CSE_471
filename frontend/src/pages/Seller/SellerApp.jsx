import { useRoutes } from "react-router-dom";
import sellerRoutes from "../../routes/sellerRoutes";

export default function SellerApp() {
  return useRoutes(sellerRoutes);
}
