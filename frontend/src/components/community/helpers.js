import { useLocation } from "react-router-dom";
import { colors } from "../../../theme";
import { sectionRoot } from "../../utils";

// Tints from the Figma file that theme.js does not define
export const tints = {
  vote: "#F6F0F3",
  chip: "#F4F0E8",
  cream: "#F5EDD5",
  toggle: "#EEE8DE",
};

const FLAIR_COLORS = {
  "price find": "#F7EDC8",
  question: "#F2E9EF",
  "stock update": "#EAF0E6",
  "shopping tip": tints.cream,
};

export const FLAIR_SUGGESTIONS = [
  "Price find",
  "Question",
  "Stock update",
  "Shopping tip",
];

export const flairColor = (tag) => FLAIR_COLORS[tag.toLowerCase()] ?? tints.chip;

export const cardSx = {
  bgcolor: "background.paper",
  border: 1,
  borderColor: "divider",
  borderRadius: "10px",
  p: "20px",
};

// theme.js fixes inputs at 52px high; these fields need to be smaller or grow
export const fieldSx = {
  "& .MuiOutlinedInput-root": {
    height: "auto",
    minHeight: 42,
    fontSize: 13,
    borderRadius: "6px",
    bgcolor: "background.default",
  },
};

export const primaryButtonSx = { borderRadius: "6px", fontSize: 12, px: 2 };

export const softButtonSx = {
  ...primaryButtonSx,
  minWidth: 0,
  color: colors.plum,
  bgcolor: "background.default",
};

export function timeAgo(value) {
  const minutes = Math.floor((Date.now() - new Date(value).getTime()) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return days === 1 ? "1 day ago" : `${days} days ago`;
  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function initials(name) {
  const words = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  const last = words.length > 1 ? words[words.length - 1][0] : "";
  return (words[0][0] + last).toUpperCase();
}

export const plural = (count, word) => {
  if (count === 1 || count === -1) return `${count} ${word}`;
  return `${count} ${word === "reply" ? "replies" : `${word}s`}`;
};

export const useSectionRoot = () => sectionRoot(useLocation().pathname);

export const postPath = (postId, root = "/community") =>
  `${root}/posts/${postId}`;

// Flattens "load more" pages, dropping repeats caused by items added meanwhile
export function flattenPages(data, field) {
  const byId = new Map();
  data?.pages.forEach((page) =>
    page[field].forEach((item) => byId.set(item.id, item)),
  );
  return [...byId.values()];
}
