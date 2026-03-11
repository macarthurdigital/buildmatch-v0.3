import type { Session, User } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import {
	createContext,
	type ReactNode,
	useContext,
	useEffect,
	useState,
} from "react";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";
import {
	fetchSubcontractorSubscription,
	subcontractorSubscriptionQueryKey,
} from "@/lib/subscriptions/subcontractor-subscription";
import { syncSessionToCookies } from "@/lib/supabase/sync-session";

interface Profile {
	avatar_url?: string | null;
	/** Profile/company logo URL; used as avatar when set */
	company_logo_url?: string | null;
	id: string;
	user_id: string;
	role: "builder" | "subcontractor";
	full_name: string;
	email: string;
	phone: string | null;
	company_name: string | null;
	abn: string | null;
	builder_license_number?: string | null;
	bio?: string | null;
	next_commission_discount_multiplier?: number | null;
	next_commission_discount_reason?: string | null;
	created_at: string;
	updated_at: string;
	/** Builder/subcontractor application status (from profiles or synced). */
	application_status?: string | null;
	/** Stripe customer ID for builders (used for payment methods) */
	stripe_customer_id?: string | null;
	/** Default payment method ID (Stripe payment method ID) */
	default_payment_method_id?: string | null;
}

interface AuthContextType {
	user: User | null;
	session: Session | null;
	profile: Profile | null;
	loading: boolean;
	hasDualAccess: boolean;
	/** True if user has admin role in user_roles table */
	isAdmin: boolean;
	signOut: () => Promise<void>;
	refreshProfile: () => Promise<Profile | null>;
}

const AUTH_PROFILE_STALE_MS = 2 * 60 * 1000; // 2 min

/** React Query throws CancelledError when a query is removed while in-flight; ignore in auth flow. */
function isCancelledError(err: unknown): boolean {
	if (!err || typeof err !== "object") return false;
	const msg =
		typeof (err as Error).message === "string"
			? (err as Error).message.toLowerCase()
			: "";
	const name = (err as Error).name?.toLowerCase() ?? "";
	return (
		name === "cancellederror" ||
		msg === "cancellederror" ||
		msg.includes("cancel") ||
		msg.includes("abort")
	);
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
	const queryClient = useQueryClient();
	const [user, setUser] = useState<User | null>(null);
	const [session, setSession] = useState<Session | null>(null);
	const [profile, setProfile] = useState<Profile | null>(null);
	const [loading, setLoading] = useState(true);
	const [hasDualAccess, setHasDualAccess] = useState(false);
	const [isAdmin, setIsAdmin] = useState(false);
	const [initializedRef] = useState({ current: false });
	const [fetchingRef] = useState({ current: false });

	const fetchProfileAndDualAccess = async (
		userId: string,
	): Promise<Profile | null> => {
		if (fetchingRef.current) return null;
		fetchingRef.current = true;

		try {
			const cacheKey = ["auth", "profile", userId] as const;
			const result = await queryClient.fetchQuery({
				queryKey: cacheKey,
				queryFn: async () => {
					const { data: profileData, error: profileError } = await supabase
						.from("profiles")
						.select("*")
						.eq("user_id", userId)
						.maybeSingle();

					if (profileError) {
						logger.error("Error fetching profile:", profileError);
						return {
							profile: null,
							hasDualAccess: false,
							isAdmin: false,
						};
					}

					const profileValue = profileData as Profile | null;
					let hasDualAccessValue = false;
					if (profileData) {
						const { data: dualData } = await supabase
							.from("dual_access_users")
							.select("id")
							.eq("profile_id", profileData.id)
							.maybeSingle();
						hasDualAccessValue = !!dualData;
					}

					const { data: adminRole } = await supabase
						.from("user_roles")
						.select("role")
						.eq("user_id", userId)
						.eq("role", "admin")
						.maybeSingle();
					const isAdminValue = !!adminRole;

					return {
						profile: profileValue,
						hasDualAccess: hasDualAccessValue,
						isAdmin: isAdminValue,
					};
				},
				staleTime: AUTH_PROFILE_STALE_MS,
			});

			setProfile(result.profile);
			setHasDualAccess(result.hasDualAccess);
			setIsAdmin(result.isAdmin);
			if (result.profile?.role === "subcontractor" && result.profile?.id) {
				queryClient.prefetchQuery({
					queryKey: [...subcontractorSubscriptionQueryKey, result.profile.id],
					queryFn: () => fetchSubcontractorSubscription(result.profile!.id),
					staleTime: AUTH_PROFILE_STALE_MS,
				});
			}
			return result.profile;
		} finally {
			fetchingRef.current = false;
		}
	};

	const refreshProfile = async (): Promise<Profile | null> => {
		if (user) {
			fetchingRef.current = false; // Allow refresh
			return await fetchProfileAndDualAccess(user.id);
		}
		return null;
	};

	useEffect(() => {
		// Get initial session once
		supabase.auth.getSession().then(({ data: { session } }) => {
			if (initializedRef.current) return;
			initializedRef.current = true;

			setSession(session);
			setUser(session?.user ?? null);

			if (session?.user) {
				syncSessionToCookies(session);
				fetchProfileAndDualAccess(session.user.id)
					.catch((err) => {
						if (isCancelledError(err)) return;
						logger.error("Error fetching initial profile:", err);
					})
					.finally(() => setLoading(false));
			} else {
				setLoading(false);
			}
		});

		// Listen for auth changes - only respond to actual auth events, not tab visibility
		const {
			data: { subscription },
		} = supabase.auth.onAuthStateChange((event, newSession) => {
			// Skip initial session event if we already handled it
			if (event === "INITIAL_SESSION" && initializedRef.current) return;

			// Only respond to actual auth changes, not visibility-triggered events
			const isRealAuthChange = [
				"SIGNED_IN",
				"SIGNED_OUT",
				"TOKEN_REFRESHED",
				"USER_UPDATED",
				"PASSWORD_RECOVERY",
			].includes(event);

			if (!isRealAuthChange) return;

			setSession(newSession);
			setUser(newSession?.user ?? null);

			syncSessionToCookies(newSession ?? null);

			if (newSession?.user) {
				fetchProfileAndDualAccess(newSession.user.id).catch((err) => {
					if (isCancelledError(err)) return;
					logger.error("Error fetching profile after auth change:", err);
				});
			} else {
				setProfile(null);
				setHasDualAccess(false);
				setIsAdmin(false);
				// Defer so in-flight fetch rejection is handled by our .catch() before we cancel
				setTimeout(() => {
					queryClient.removeQueries({ queryKey: ["auth", "profile"] });
				}, 0);
			}

			setLoading(false);
		});

		return () => subscription.unsubscribe();
	}, []);

	const signOut = async () => {
		await supabase.auth.signOut();
		syncSessionToCookies(null);
		setProfile(null);
		setHasDualAccess(false);
		setIsAdmin(false);
		setTimeout(() => {
			queryClient.removeQueries({ queryKey: ["auth", "profile"] });
		}, 0);
	};

	return (
		<AuthContext.Provider
			value={{
				user,
				session,
				profile,
				loading,
				hasDualAccess,
				isAdmin,
				signOut,
				refreshProfile,
			}}
		>
			{children}
		</AuthContext.Provider>
	);
}

export function useAuth() {
	const context = useContext(AuthContext);
	if (context === undefined) {
		throw new Error("useAuth must be used within an AuthProvider");
	}
	return context;
}
