"use client";

import NextLink from "next/link";
import type { ComponentProps } from "react";
import { localePath } from "@/lib/i18n/config";
import { useLang } from "./Language";

/** next/link that keeps visitors in the language they chose. Use it for every link on the public site. */
export default function Link({ href, ...rest }: Omit<ComponentProps<typeof NextLink>, "href"> & { href: string }) {
  return <NextLink href={localePath(href, useLang())} {...rest} />;
}
