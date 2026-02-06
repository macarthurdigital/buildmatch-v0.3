/**
 * Server-side Stripe client initialization
 * Use this for API routes and server-side operations
 */

import Stripe from "stripe";
import { STRIPE_CONFIG } from "./config";

const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY;

if (!STRIPE_SECRET_KEY) {
	throw new Error(
		"STRIPE_SECRET_KEY is not set. Please add it to your environment variables.",
	);
}

/**
 * Stripe client instance for server-side operations
 * Singleton pattern to avoid creating multiple instances
 */
export const stripe = new Stripe(STRIPE_SECRET_KEY, {
	apiVersion: "2024-12-18.acacia",
	typescript: true,
});

export { STRIPE_CONFIG };
