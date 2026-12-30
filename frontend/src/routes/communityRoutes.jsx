import Community from "../pages/community/Community";
import MakePost from "../components/MakePost";
import Products from "../components/Products";
import ProductPage from "../components/products/ProductPage";
import Availability from "../pages/availability/Availability";
import UnitPrices from "../pages/community/UnitPrices";
import RoutePlanner from "../pages/community/RoutePlanner";
import CommunityFeed from "../components/community/CommunityFeed";
import PostDiscussion from "../components/community/PostDiscussion";
import CommunityProfile from "../components/community/CommunityProfile";
import CartList from "../components/cart/cartList";
import CartPage from "../components/cart/CartPage";
import PriceTrends from "../components/PriceTrends";
import MyPurchase from "../components/MyPurchase";
import WatchPage from "../components/watch/WatchPage";

const communityRoutes = [
  {
    path: "/community",
    element: <Community />,
    children: [
      { index: true, element: <CommunityFeed /> },
      { path: "posts/:postId", element: <PostDiscussion /> },
      { path: "profile", element: <CommunityProfile /> },
      { path: "price-trends", element: <PriceTrends /> },
      { path: "make-post", element: <MakePost /> },
      { path: "shops-bazaars", element: <MakePost /> },
      { path: "my-purchases", element: <MyPurchase /> },
      { path: "products", element: <Products /> },
      { path: "products/:productId", element: <ProductPage /> },
      { path: "availability", element: <Availability /> },
      { path: "unit-prices", element: <UnitPrices /> },
      { path: "route-planner", element: <RoutePlanner /> },
      { path: "cart", element: <CartList /> },
      { path: "carts/:cartId", element: <CartPage /> },
      { path: "watch", element: <WatchPage /> },
    ],
  },
];

export default communityRoutes;
