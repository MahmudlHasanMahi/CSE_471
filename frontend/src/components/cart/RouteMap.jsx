import { useEffect } from "react";
import { Box } from "@mui/material";
import {
  CircleMarker,
  MapContainer,
  Polyline,
  Popup,
  TileLayer,
  useMap,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";

const DHAKA_CENTER = [23.7806, 90.4070];

// Adjusts the viewport whenever a new route comes back without remounting the map
function FitRouteBounds({ bounds }) {
  const map = useMap();

  useEffect(() => {
    if (!bounds.length) return;
    if (bounds.length === 1) {
      map.setView(bounds[0], 14);
      return;
    }
    map.fitBounds(bounds, { padding: [32, 32] });
  }, [map, bounds]);

  return null;
}

export default function ShopRouteMap({ route, height = 360 }) {
  // Backend returns GeoJSON [longitude, latitude]; Leaflet expects [latitude, longitude]
  const points = (route?.geometry?.coordinates ?? []).map(([lng, lat]) => [
    Number(lat),
    Number(lng),
  ]);

  const validStops = (route?.stops ?? []).filter(
    (stop) =>
      stop.shop?.latitude != null &&
      stop.shop?.longitude != null &&
      Number.isFinite(Number(stop.shop.latitude)) &&
      Number.isFinite(Number(stop.shop.longitude)),
  );

  const startPoint =
    route?.start?.latitude != null && route?.start?.longitude != null
      ? [Number(route.start.latitude), Number(route.start.longitude)]
      : points[0] ?? DHAKA_CENTER;

  const bounds = [
    ...points,
    startPoint,
    ...validStops.map((stop) => [
      Number(stop.shop.latitude),
      Number(stop.shop.longitude),
    ]),
  ];

  return (
    <Box
      sx={{
        height,
        borderRadius: 2,
        overflow: "hidden",
        border: 1,
        borderColor: "divider",
      }}
    >
      <MapContainer
        center={startPoint}
        zoom={13}
        scrollWheelZoom
        style={{ height: "100%", width: "100%" }}
      >
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <FitRouteBounds bounds={bounds} />

        {points.length > 1 && (
          <Polyline
            positions={points}
            pathOptions={{ color: "#572C46", weight: 5 }}
          />
        )}

        <CircleMarker
          center={startPoint}
          radius={9}
          pathOptions={{
            color: "#2e7d32",
            fillColor: "#66bb6a",
            fillOpacity: 1,
          }}
        >
          <Popup>{route?.start?.address || "Starting location"}</Popup>
        </CircleMarker>

        {validStops.map((stop, index) => (
          <CircleMarker
            key={stop.shop?.id ?? index}
            center={[Number(stop.shop.latitude), Number(stop.shop.longitude)]}
            radius={8}
            pathOptions={{
              color: "#572C46",
              fillColor: "#F8D347",
              fillOpacity: 1,
            }}
          >
            <Popup>
              {index + 1}. {stop.shop?.name ?? "Selected shop"}
            </Popup>
          </CircleMarker>
        ))}
      </MapContainer>
    </Box>
  );
}
