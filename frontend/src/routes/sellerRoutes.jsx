import Seller from "../pages/Seller/Seller";
import MakePost from "../components/MakePost";
import PostDiscussion from "../components/community/PostDiscussion";
import CommunityProfile from "../components/community/CommunityProfile";
import Products from "../components/Products";
import InventoryPricing from "../pages/Seller/InventoryPricing";
import SellerPlaceholder from "../pages/Seller/SellerPlaceholder";
import Availability from "../pages/availability/Availability";
const sellerRoutes = [
  {
    path: "/seller",
    element: <Seller />,
    children: [
      { index: true, element: <InventoryPricing /> },
      { path: "inventory-pricing", element: <InventoryPricing /> },
      {
        path: "my-stores",
        element: (
          <SellerPlaceholder
            title="My Stores"
            description="Manage the shops registered under your seller account."
          />
        ),
      },
      {
        path: "register-store",
        element: (
          <SellerPlaceholder
            title="Register New Store"
            description="Add another shop to your seller account."
          />
        ),
      },
      { path: "posts/:postId", element: <PostDiscussion /> },
      { path: "profile", element: <CommunityProfile /> },
      { path: "price-trends", element: <MakePost /> },
      { path: "shops-bazaars", element: <MakePost /> },
      { path: "my-purchases", element: <MakePost /> },
      { path: "products", element: <Products /> },
      { path: "availability", element: <Availability management /> },
    ],
  },
];

export default sellerRoutes;
