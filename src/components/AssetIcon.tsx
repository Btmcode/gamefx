const PATHS: Record<string, string> = {
  gb: "M12 2l2.4 4.8L20 8l-4 4 1 5.6L12 20l-5-2.4L8 12 4 8l5.6-1.2L12 2z",
  kc: "M12 2l7 8-7 12L5 10l7-8zM12 2v20M5 10h14",
  bow: "M20 3c-5 1-9 5-10.2 9.8L3 19a2 2 0 103 3l6.2-6.8C17 14 21 10 22 5l-2-2z",
  hammer: "M14 3l7 7-3 3-7-7 3-3zM11 9l4 4-8 8H3v-4l8-8z",
  axe: "M13 2c4 1 7 4 8 8-3-1-5-.5-7 1l-2 3-4-2 5-10zM9 12L3 21l-1-1 7-9 2 2-2-1z",
  sword: "M4 20l2-2 11-11 3-3 1 1-3 3L7 19l-3 1zM14 4l6-2-2 6-4-4z",
  staff: "M15 2l7 7-9 9H6l-2-2 9-11 2-3zM6 16l2 2-5 3 3-5z",
  shield: "M12 2l8 3v6c0 5-3.5 9.3-8 11-4.5-1.7-8-6-8-11V5l8-3z",
  ring: "M12 3a7 7 0 100 14 7 7 0 000-14zm0 3a4 4 0 110 8 4 4 0 010-8z",
  belt: "M3 8h18v6H3zM9 8h6v6H9z",
  earring: "M12 2a3 3 0 013 3c0 2-3 8-3 8s-3-6-3-8a3 3 0 013-3zm0 13l7 7H5l7-7z",
  pet: "M12 3c1 2 5 1 6 4 1 3-1 6-2 8l-4 6-4-6c-1-2-3-5-2-8 1-3 5-2 6-4z",
  item: "M12 2l9 5v10l-9 5-9-5V7l9-5z",
};

export default function AssetIcon({
  icon,
  size = 40,
  color = "#22d3a7",
}: {
  icon: string;
  size?: number;
  color?: string;
}) {
  const d = PATHS[icon] || PATHS.item;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d={d} fill={color} opacity="0.9" />
    </svg>
  );
}
