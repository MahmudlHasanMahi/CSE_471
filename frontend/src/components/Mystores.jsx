import { useNavigate } from "react-router-dom";
import { Box, Button, CircularProgress, Typography } from "@mui/material";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import HourglassEmptyRoundedIcon from "@mui/icons-material/HourglassEmptyRounded";
import CategoryOutlinedIcon from "@mui/icons-material/CategoryOutlined";
import LocationOnOutlinedIcon from "@mui/icons-material/LocationOnOutlined";
import PhoneOutlinedIcon from "@mui/icons-material/PhoneOutlined";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import { colors } from "../../theme";
import { designColors } from "./products/format";
import { useGetMyShops } from "../api/shop.api";

const INVENTORY_PATH = "/seller/inventory-pricing";

const STORE_STATUS = {
  verified: {
    label: "Verified Active",
    Icon: CheckRoundedIcon,
    bg: designColors.inStockBg,
    color: designColors.inStockText,
  },
  pending: {
    label: "Pending",
    Icon: HourglassEmptyRoundedIcon,
    bg: "#FBF0CC",
    color: "#7A5B0A",
  },
  closed: {
    label: "Closed",
    Icon: HourglassEmptyRoundedIcon,
    bg: designColors.outBg,
    color: designColors.outText,
  },
  hidden: {
    label: "Hidden",
    Icon: HourglassEmptyRoundedIcon,
    bg: "#F1ECE2",
    color: "#6B6257",
  },
};

// Closed and hidden come first, so a verified store that is closed doesn't read as active.
function storeStatus(shop) {
  if (shop.status === "closed" || shop.status === "hidden") return shop.status;
  return shop.isVerified ? "verified" : "pending";
}

function toStoreCard(shop) {
  return {
    id: shop.id,
    name: shop.name,
    address: shop.address || shop.location || "No address provided",
    phone: shop.phone || "No phone number",
    category: shop.category || "Uncategorized",
    status: storeStatus(shop),
    isVerified: Boolean(shop.isVerified),
  };
}

const noMotion = "@media (prefers-reduced-motion: reduce)";

function Detail({ Icon, children }) {
  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "flex-start",
        gap: "8px",
        color: "text.secondary",
      }}
    >
      <Icon sx={{ fontSize: 17, mt: "1px" }} />
      <Typography sx={{ fontSize: 13, lineHeight: "19px" }}>
        {children}
      </Typography>
    </Box>
  );
}

function StoreCard({ store, onManage }) {
  const status = STORE_STATUS[store.status] ?? STORE_STATUS.pending;
  const disabled = !store.isVerified;

  return (
    <Box
      component="article"
      sx={{
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-start",
        p: "21px",
        bgcolor: "background.paper",
        border: 1,
        borderColor: "divider",
        borderRadius: "10px",
        transition:
          "transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease",
        ...(!disabled && {
          "&:hover": {
            borderColor: colors.plumSoft,
            transform: "translateY(-3px)",
            boxShadow: "0 8px 20px rgba(80, 40, 70, 0.10)",
          },
        }),
        [noMotion]: { transition: "none", "&:hover": { transform: "none" } },
      }}
    >
      <Box
        sx={{
          flex: 1,
          width: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-start",
          opacity: disabled ? 0.6 : 1,
        }}
      >
        <Box
          sx={{
            display: "inline-flex",
            alignItems: "center",
            gap: "5px",
            px: "10px",
            py: "4px",
            borderRadius: "20px",
            bgcolor: status.bg,
            color: status.color,
          }}
        >
          <status.Icon sx={{ fontSize: 13 }} />
          <Typography
            component="span"
            sx={{ fontSize: 11, fontWeight: 600, lineHeight: "16px" }}
          >
            {status.label}
          </Typography>
        </Box>

        <Typography
          component="h2"
          sx={{ mt: "14px", fontSize: 18, fontWeight: 700, lineHeight: "26px" }}
        >
          {store.name}
        </Typography>

        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            gap: "9px",
            mt: "16px",
            mb: "30px",
          }}
        >
          <Detail Icon={LocationOnOutlinedIcon}>{store.address}</Detail>
          <Detail Icon={PhoneOutlinedIcon}>{store.phone}</Detail>
          <Detail Icon={CategoryOutlinedIcon}>{store.category}</Detail>
        </Box>

        <Button
          fullWidth
          variant="outlined"
          disabled={disabled}
          aria-label={`Manage inventory for ${store.name}`}
          onClick={() => onManage(store.id)}
          sx={{
            mt: "auto",
            height: 42,
            borderRadius: "7px",
            borderColor: "divider",
            color: "primary.main",
            fontSize: 13,
            fontWeight: 600,
            textTransform: "none",
            "&:hover": {
              borderColor: "primary.main",
              bgcolor: designColors.buttonTint,
            },
          }}
        >
          Manage Inventory
        </Button>
      </Box>

      {disabled && (
        <Box
          sx={{
            display: "flex",
            gap: "8px",
            width: "100%",
            mt: "12px",
            p: "10px 12px",
            borderRadius: "8px",
            bgcolor: "#FEF9EC",
            border: 1,
            borderColor: colors.yellowDark,
            color: "#7A5B0A",
          }}
        >
          <WarningAmberRoundedIcon sx={{ fontSize: 16, mt: "1px" }} />
          <Typography sx={{ fontSize: 12, lineHeight: "17px" }}>
            This store is not verified yet. Please contact the admin to enable
            inventory management.
          </Typography>
        </Box>
      )}
    </Box>
  );
}

export default function MyStores() {
  const navigate = useNavigate();
  const { data: stores, isLoading, isError, error } = useGetMyShops();
  const cardStores = (stores ?? []).map(toStoreCard);
  const openInventory = (storeId) =>
    navigate(`${INVENTORY_PATH}?storeId=${encodeURIComponent(storeId)}`);

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "background.default" }}>
      <Box
        sx={{
          maxWidth: 1280,
          mx: "auto",
          px: { xs: 2, md: "40px" },
          pt: "36px",
          pb: "40px",
        }}
      >
        <Typography
          component="h1"
          sx={{
            fontSize: 32,
            fontWeight: 700,
            lineHeight: "45px",
            color: "primary.main",
          }}
        >
          My Stores
        </Typography>
        <Typography sx={{ mt: "6px", fontSize: 14, color: "text.secondary" }}>
          Manage your registered physical locations.
        </Typography>

        {isLoading ? (
          <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
            <CircularProgress size={28} aria-label="Loading stores" />
          </Box>
        ) : isError ? (
          <Typography
            role="alert"
            sx={{ py: 8, textAlign: "center", color: "error.main" }}
          >
            {error?.message || "Could not load your stores."}
          </Typography>
        ) : cardStores.length > 0 ? (
          <Box
            sx={{
              display: "grid",
              gap: "24px",
              mt: "24px",
              gridTemplateColumns: {
                xs: "minmax(0, 1fr)",
                md: "repeat(2, minmax(0, 1fr))",
              },
            }}
          >
            {cardStores.map((store) => (
              <StoreCard
                key={store.id}
                store={store}
                onManage={openInventory}
              />
            ))}
          </Box>
        ) : (
          <Typography
            sx={{ py: 8, textAlign: "center", color: "text.secondary" }}
          >
            You haven’t registered a store yet.
          </Typography>
        )}
      </Box>
    </Box>
  );
}
