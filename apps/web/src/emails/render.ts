/**
 * Server-only: render a React Email component to HTML.
 * Do not import from client code.
 */
import { render as reactEmailRender } from "@react-email/render";
import type { ReactElement } from "react";

export async function renderEmail(element: ReactElement): Promise<string> {
	return reactEmailRender(element);
}
