export const formatPrice = (value) => `৳${Number(value).toLocaleString("en-US")}`;

// The API currently returns a single `price`. A range is shown once it
// also returns `minPrice` and `maxPrice`.
export function priceLabel({ price, minPrice, maxPrice }, separator = " – ") {
  if (minPrice != null && maxPrice != null && minPrice !== maxPrice) {
    return `${formatPrice(minPrice)}${separator}${formatPrice(maxPrice)}`;
  }
  return formatPrice(minPrice ?? price);
}

// Colours in the design that theme.js does not define.
export const designColors = {
  inStockBg: "#ECF2E9",
  inStockText: "#3F694E",
  outBg: "#F5E8E7",
  outText: "#985147",
  buttonTint: "#F1E9ED",
  mapTint: "#F4EED8",
};
