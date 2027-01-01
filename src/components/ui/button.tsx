import type { ButtonHTMLAttributes } from "react";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "outline" | "ghost";
};

const variants = {
  primary:
    "bg-accent text-accent-foreground hover:bg-accent-hover focus-visible:outline-accent",
  outline:
    "border border-border bg-surface text-foreground hover:bg-surface-raised focus-visible:outline-accent",
  ghost: "text-foreground hover:bg-surface-raised focus-visible:outline-accent",
} as const;

export function Button({
  children,
  className = "",
  type = "button",
  variant = "primary",
  ...props
}: ButtonProps) {
  return (
    <button
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-50 ${variants[variant]} ${className}`}
      type={type}
      {...props}
    >
      {children}
    </button>
  );
}
