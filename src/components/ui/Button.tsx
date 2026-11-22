import React from "react";
import { cn } from "@/lib/utils";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "dark" | "sm";
  loading?: boolean;
}

export function Button({
  variant = "primary",
  loading = false,
  className,
  children,
  disabled,
  ...props
}: ButtonProps) {
  let baseClass = "btn-primary";
  if (variant === "dark") {
    baseClass = "btn-primary btn-dark";
  } else if (variant === "sm") {
    baseClass = "btn-sm-primary";
  }

  return (
    <button
      className={cn(baseClass, loading && "loading-sheen", className)}
      disabled={disabled || loading}
      {...props}
    >
      {children}
    </button>
  );
}

