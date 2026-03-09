import "server-only";

import type { NextRequest } from "next/server";

export function getRequestIp(req: NextRequest) {
	const forwardedFor = req.headers.get("x-forwarded-for");
	if (forwardedFor) {
		return forwardedFor.split(",")[0]?.trim() || null;
	}

	return req.headers.get("x-real-ip");
}
