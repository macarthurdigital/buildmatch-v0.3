"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

export default function SubcontractorCompanyJoinPage() {
	const searchParams = useSearchParams();
	const router = useRouter();
	const { toast } = useToast();
	const initialCode = useMemo(
		() => searchParams.get("code") ?? "",
		[searchParams],
	);
	const [code, setCode] = useState(initialCode);
	const [submitting, setSubmitting] = useState(false);

	const handleJoin = async () => {
		if (!code.trim()) {
			toast({
				title: "Invite code required",
				variant: "destructive",
			});
			return;
		}
		setSubmitting(true);
		try {
			const { data, error } = await supabase.rpc("accept_sub_company_invite", {
				p_invite_code: code.trim(),
			});
			if (error) throw error;
			const result = data as { success?: boolean; error?: string } | null;
			if (result?.success === false) {
				throw new Error(result?.error ?? "Unable to join");
			}

			toast({
				title: "Request sent",
				description: "A company admin must approve you before you get access.",
			});
			router.push("/subcontractor/company");
		} catch (e: unknown) {
			toast({
				title: "Error",
				description: e instanceof Error ? e.message : "Unknown error",
				variant: "destructive",
			});
		} finally {
			setSubmitting(false);
		}
	};

	return (
		<div className="max-w-xl">
			<Card>
				<CardHeader>
					<CardTitle>Join a company</CardTitle>
					<CardDescription>
						Enter the invite code from your company admin.
					</CardDescription>
				</CardHeader>
				<CardContent className="space-y-4">
					<div className="space-y-2">
						<Label htmlFor="code">Invite code</Label>
						<Input
							id="code"
							value={code}
							onChange={(e) => setCode(e.target.value)}
							placeholder="e.g. 8F3A1B2C"
							autoCapitalize="characters"
						/>
					</div>
					<div className="flex gap-2">
						<Button onClick={handleJoin} disabled={submitting}>
							{submitting ? "Joining…" : "Join Company"}
						</Button>
						<Button
							variant="outline"
							onClick={() => router.push("/subcontractor/company")}
						>
							Back
						</Button>
					</div>
				</CardContent>
			</Card>
		</div>
	);
}
