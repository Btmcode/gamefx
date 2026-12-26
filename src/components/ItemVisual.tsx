"use client";

import { useState } from "react";
import AssetIcon from "@/components/AssetIcon";
import type { ItemVisual as ItemVisualT } from "@/lib/itemVisuals";

/* Item görseli: gerçek oyun görseli varsa onu, yoksa oyun renkli ikon fallback'ini çizer. */
export default function ItemVisual({
  visual,
  icon,
  color,
  imgClassName = "",
  iconSize = 46,
}: {
  visual: ItemVisualT;
  icon: string;
  color: string;
  imgClassName?: string;
  iconSize?: number;
}) {
  const [failed, setFailed] = useState(false);
  if (!visual.image || failed) {
    return <AssetIcon icon={icon} size={iconSize} color={color} />;
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={visual.image}
      alt=""
      loading="lazy"
      onError={() => setFailed(true)}
      className={imgClassName}
      style={visual.pixelated ? { imageRendering: "pixelated" } : undefined}
      draggable={false}
    />
  );
}
