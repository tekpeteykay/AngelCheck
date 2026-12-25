import { Fragment, type ReactNode } from "react";

/**
 * Puts links or bold words inside a translated sentence. They are marked with [square brackets] in the text,
 * so each language can have them where they belong: withParts(t("See our [privacy notice]."), (words) => <a …>{words}</a>)
 */
export function withParts(text: string, ...wrap: ((words: string) => ReactNode)[]): ReactNode {
  return text.split(/\[([^\]]+)\]/).map((words, i) => <Fragment key={i}>{i % 2 ? (wrap[(i - 1) / 2]?.(words) ?? words) : words}</Fragment>);
}
