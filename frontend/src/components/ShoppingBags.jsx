import { colors as C } from "../../theme";

export default function ShoppingBags() {
  return (
    <svg
      width="190"
      height="150"
      viewBox="0 0 210 170"
      aria-hidden
      style={{ display: "block" }}
    >
      <g stroke={C.plum} strokeWidth="5" fill="none" strokeLinecap="round">
        <path d="M95 38c0-26 40-30 40 0" />
        <path d="M58 52c0-22 34-26 34 0" />
      </g>
      <path d="M92 40h66l8 112h-60z" fill="#7A2F64" />
      <path
        d="M50 52h82l-6 100H62z"
        fill="#F4E3CF"
        transform="rotate(-6 90 100)"
      />
      <g
        stroke={C.plum}
        strokeWidth="5"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        transform="rotate(-6 90 100)"
      >
        <path d="M72 104l6 24h26l6-24z" />
        <path d="M80 104c0-12 20-12 20 0" />
      </g>
      <g stroke={C.plum} strokeWidth="4" strokeLinecap="round">
        <path d="M20 62l16 4M12 84l18-2M30 40l8 14" />
      </g>
      <ellipse cx="100" cy="158" rx="70" ry="6" fill="#000" opacity=".06" />
    </svg>
  );
}
