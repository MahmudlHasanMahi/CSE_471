import { Box } from "@mui/material";
import NavigationBar from "../../components/NavigationBar";
import { Outlet } from "react-router-dom";

const Seller = () => {
  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "background.default" }}>
      seller
      <NavigationBar />
      <Outlet />
    </Box>
  );
};

export default Seller;
