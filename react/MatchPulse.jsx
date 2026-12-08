"use client";

/**
 * AnimateBox.dev — Match Pulse (React)
 * https://animatebox.dev
 *
 * Thin client wrapper around createMatchPulse. Children must include
 * elements marked with data-line.
 *
 * © AnimateBox.dev — free / licensed use per product terms.
 */

import { useEffect, useRef } from "react";
import { createMatchPulse } from "./match-pulse.js";
import "./MatchPulse.css";

/**
 * @param {{
 *   children?: import("react").ReactNode,
 *   small?: { size?: number; first?: number; last?: number },
 *   big?: { size?: number; first?: number; last?: number },
 *   scan?: number,
 *   hold?: number,
 *   autoplay?: boolean,
 *   replayOnClick?: boolean,
 *   color?: string | null,
 *   matchColor?: string | null,
 *   matchBg?: string | null,
 *   className?: string,
 *   as?: keyof HTMLElementTagNameMap,
 * }} props
 */
export function MatchPulse({
  children,
  small,
  big,
  scan = 0.004,
  hold = 0.06,
  autoplay = true,
  replayOnClick = true,
  color = null,
  matchColor = null,
  matchBg = null,
  className = "",
  as: Tag = "div",
}) {
  const rootRef = useRef(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;

    const instance = createMatchPulse(root, {
      small,
      big,
      scan,
      hold,
      autoplay,
      replayOnClick,
      color,
      matchColor,
      matchBg,
    });

    return () => instance.destroy();
  }, [
    small,
    big,
    scan,
    hold,
    autoplay,
    replayOnClick,
    color,
    matchColor,
    matchBg,
    children,
  ]);

  return (
    <Tag
      ref={rootRef}
      className={`ab-match-pulse ${className}`.trim()}
      data-animatebox="match-pulse"
      data-ab-brand="AnimateBox.dev"
    >
      {children}
    </Tag>
  );
}

export default MatchPulse;
