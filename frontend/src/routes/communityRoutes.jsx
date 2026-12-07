import Community from "../pages/community/Community";
import MakePost from "../components/MakePost";
import CommunityFeed from "../components/CommunityFeed";
import Products from "../components/products";
const communityRoutes = [
  {
    path: "/community",
    element: <Community />,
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

export default communityRoutes;
