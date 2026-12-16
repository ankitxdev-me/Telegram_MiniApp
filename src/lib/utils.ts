import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function fmtU(v: number | string | undefined | null): string {
  const num = Number(v) || 0;
  const s = (Math.floor(num * 1e4 + 1e-6) / 1e4).toFixed(4);
  return s.replace(/0{1,2}$/, "");
}

export function isBep20(addr: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(addr.trim());
}

export function fmtDate(iso: string): string {
  if (!iso) return "";
  let dateStr = iso;
  if (!dateStr.includes("Z") && !dateStr.includes("+")) {
    dateStr = dateStr.replace(" ", "T") + "Z";
  }
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return "";
  return (
    d.toLocaleDateString(undefined, {
      day: "numeric",
      month: "short",
      year: "numeric",
    }) +
    ", " +
    d.toLocaleTimeString(undefined, {
      hour: "2-digit",
      minute: "2-digit",
    })
  );
}

export function fmtReset(s: number): string {
  if (s < 60) return `${Math.max(1, Math.ceil(s))}s`;
  const m = Math.max(1, Math.ceil(s / 60));
  const h = Math.floor(m / 60);
  return h > 0 ? `${h}h ${m % 60}m` : `${m}m`;
}

export function copyText(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard) {
    return navigator.clipboard
      .writeText(text)
      .then(() => true)
      .catch(() => fallbackCopy(text));
  }
  return Promise.resolve(fallbackCopy(text));
}

function fallbackCopy(text: string): boolean {
  if (typeof document === "undefined") return false;
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  try {
    document.execCommand("copy");
    textarea.remove();
    return true;
  } catch {
    textarea.remove();
    return false;
  }
}

