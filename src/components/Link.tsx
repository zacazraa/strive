import type { AnchorHTMLAttributes, ReactNode } from "react";
import { linkHandler } from "../router";

interface Props extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> {
  to: string;
  children: ReactNode;
}

/** An ordinary link that changes screens without reloading the page. */
export function Link({ to, children, onClick, ...rest }: Props) {
  const handle = linkHandler(to);
  return <a {...rest} href={to} onClick={(event) => { onClick?.(event); if (!event.defaultPrevented) handle(event); }}>{children}</a>;
}
