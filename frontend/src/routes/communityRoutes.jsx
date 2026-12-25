import Community from "../pages/community/Community";
import MakePost from "../components/MakePost";
import CommunityFeed from "../components/CommunityFeed";
import Products from "../components/Products";
import Availability from "../pages/availability/Availability";
import UnitPrices from "../pages/community/UnitPrices";
import RoutePlanner from "../pages/community/RoutePlanner";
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
      { path: "availability", element: <Availability /> },
      { path: "unit-prices", element: <UnitPrices /> },
      { path: "route-planner", element: <RoutePlanner /> },
    ],
  },
];

export default communityRoutes;
