import Link from "next/link";
import type { ComponentProps } from "react";

const VARIANTS = {
  primary: "bg-primary text-on-primary hover:bg-primary-deep",
  secondary: "bg-sunken hover:bg-line",
  quiet: "text-primary hover:bg-primary-wash",
  danger: "text-danger hover:bg-danger-wash",
};
const SIZES = { medium: "min-h-10 px-4", small: "min-h-9 px-3" };

interface Look {
  variant?: keyof typeof VARIANTS;
  size?: keyof typeof SIZES;
  className?: string;
}

const classes = ({ variant = "primary", size = "medium", className = "" }: Look) =>
  `inline-flex items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-55 ${SIZES[size]} ${VARIANTS[variant]} ${className}`;

export function Button({ variant, size, className, type = "button", ...props }: ComponentProps<"button"> & Look) {
  return <button type={type} className={classes({ variant, size, className })} {...props} />;
}

export function ButtonLink({ variant, size, className, ...props }: ComponentProps<typeof Link> & Look) {
  return <Link className={classes({ variant, size, className })} {...props} />;
}
