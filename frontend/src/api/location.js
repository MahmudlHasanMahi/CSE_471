import axios from "axios";
import { useMutation } from "@tanstack/react-query";
import { errorMessage } from "../utils";

const nominatim = axios.create({
  baseURL: "https://nominatim.openstreetmap.org",
  timeout: 15000,
});

function formatAddress(data) {
  const address = data?.address ?? {};

  const parts = [address.neighbourhood, address.quarter, address.city];
  let text = parts.filter(Boolean).join(", ");

  if (!text) {
    text = [
      address.suburb,
      address.city_district,
      address.town || address.village,
    ]
      .filter(Boolean)
      .join(", ");
  }

  return text || data?.display_name || "";
}

// ---------- requests ----------
async function reverseGeocodeRequest({ lat, lon }) {
  try {
    const { data } = await nominatim.get("/reverse", {
      params: {
        lat,
        lon,
        format: "jsonv2",
        "accept-language": "en",
      },
    });

    const text = formatAddress(data);
    if (!text) throw new Error("No address found for this location.");
    return text;
  } catch (err) {
    throw new Error(
      errorMessage(err, "Could not look up your address. Please try again."),
      { cause: err },
    );
  }
}

// ---------- hooks ----------
export function useReverseGeocode() {
  return useMutation({ mutationFn: reverseGeocodeRequest });
}
