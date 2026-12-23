"use client";

import type { AnchorHTMLAttributes, MouseEvent } from "react";

/**
 * Link that zooms the landing page through before opening the workspace.
 * Modified clicks, reduced-motion users and no-JS users get a normal link.
 */
export function ZoomLink({
  href,
  className = "",
  children,
  ...rest
}: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const root = document.querySelector<HTMLElement>(".landing");
    if (!root) return;
    event.preventDefault();
    root.classList.add("landing-zooming");
    window.setTimeout(() => {
      root.classList.remove("landing-zooming");
      window.location.href = href;
    }, 420);
  }

  return (
    <a href={href} onClick={handleClick} className={className} {...rest}>
      {children}
    </a>
  );
}
