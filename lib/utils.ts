import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** Joins Tailwind class names and removes conflicts. Used by KokonutUI components. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
