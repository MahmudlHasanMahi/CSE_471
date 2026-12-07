import { useRoutes } from "react-router-dom";
import communityRoutes from "../../routes/communityRoutes";

export default function CommunityApp() {
  return useRoutes(communityRoutes);
}
