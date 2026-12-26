import Seller from "../pages/Seller/Seller";
import MakePost from "../components/MakePost";
import CommunityFeed from "../components/community/CommunityFeed";
import Products from "../components/Products";
const sellerRoutes = [
  {
    path: "/seller",
    element: <Seller />,
    children: [
      { index: true, element: <CommunityFeed /> },
      { path: "price-trends", element: <MakePost /> },
      { path: "make-post", element: <MakePost /> },
      { path: "shops-bazaars", element: <MakePost /> },
      { path: "my-purchases", element: <MakePost /> },
      { path: "products", element: <Products /> },
    ],
  },
];

export default sellerRoutes;
