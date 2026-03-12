"use client";

import Link, { LinkProps } from "next/link";
import { usePathname } from "next/navigation";
import { forwardRef, ReactNode } from "react";
import { cn } from "@/lib/utils";

interface NavLinkCompatProps extends Omit<LinkProps, "href"> {
  href?: string;
  to?: string;
  className?: string | ((props: { isActive: boolean; isPending: boolean }) => string);
  activeClassName?: string;
  pendingClassName?: string;
  children?: ReactNode;
  end?: boolean;
}

const NavLink = forwardRef<HTMLAnchorElement, NavLinkCompatProps>(
  ({ className, activeClassName, pendingClassName, href, to, children, end, ...props }, ref) => {
    const pathname = usePathname();
    const destination = (href || to || "").toString();
    const isActive = end ? pathname === destination : pathname.startsWith(destination);

    const resolvedClassName = typeof className === "function" 
      ? className({ isActive, isPending: false }) 
      : cn(className, isActive && activeClassName);

    return (
      <Link
        ref={ref}
        href={destination}
        className={resolvedClassName}
        {...props}
      >
        {children}
      </Link>
    );
  },
);

NavLink.displayName = "NavLink";

export { NavLink };
