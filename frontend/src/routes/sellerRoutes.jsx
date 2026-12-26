import Seller from "../pages/Seller/Seller";
import MakePost from "../components/MakePost";
import CommunityFeed from "../components/community/CommunityFeed";
import PostDiscussion from "../components/community/PostDiscussion";
import CommunityProfile from "../components/community/CommunityProfile";
import Products from "../components/Products";
import Availability from "../pages/availability/Availability";
const sellerRoutes = [
  {
    path: "/seller",
    element: <Seller />,
    children: [
      { index: true, element: <CommunityFeed /> },
      { path: "posts/:postId", element: <PostDiscussion /> },
      { path: "profile", element: <CommunityProfile /> },
      { path: "price-trends", element: <MakePost /> },
      { path: "make-post", element: <MakePost /> },
      { path: "shops-bazaars", element: <MakePost /> },
      { path: "my-purchases", element: <MakePost /> },
      { path: "products", element: <Products /> },
      { path: "availability", element: <Availability management /> },
    ],
  },
];

export default sellerRoutes;
