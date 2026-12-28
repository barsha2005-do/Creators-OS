import type { SessionDto } from "@postroom/shared";

/** Brands and collaborators who are on no team only use the inbox. */
export const homeFor = ({ workspace }: Pick<SessionDto, "workspace">) => (workspace ? "/dashboard" : "/inbox");
