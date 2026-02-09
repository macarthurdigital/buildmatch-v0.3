import { Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface AdminAccessDeniedProps {
	onReturnHome: () => void;
}

export function AdminAccessDenied({ onReturnHome }: AdminAccessDeniedProps) {
	return (
		<div className="flex min-h-screen items-center justify-center bg-background">
			<Card className="mx-4 w-full max-w-md">
				<CardContent className="pt-6 text-center">
					<Shield className="mx-auto mb-4 h-12 w-12 text-destructive" />
					<h2 className="mb-2 font-bold text-xl">Access Denied</h2>
					<p className="mb-4 text-muted-foreground">
						You don't have permission to access the admin dashboard.
					</p>
					<Button onClick={onReturnHome}>Return Home</Button>
				</CardContent>
			</Card>
		</div>
	);
}
