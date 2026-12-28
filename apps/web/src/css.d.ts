import "react";

declare module "react" {
  interface CSSProperties {
    /** Position among siblings, which staggers `animate-rise`. */
    "--i"?: number;
  }
}
