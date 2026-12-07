import { Box } from "@mui/material";
import NavigationBar from "../../components/NavigationBar";
import { Outlet } from "react-router-dom";

const Community = () => {
  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "background.default" }}>
      <NavigationBar />
      <Outlet />
    </Box>
  );
};

export default Community;
