"use client";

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

interface CreateSubCompanyCardProps {
	companyName: string;
	setCompanyName: (value: string) => void;
	onCreateCompany: (name: string) => void;
	creating?: boolean;
}

export function CreateSubCompanyCard({
	companyName,
	setCompanyName,
	onCreateCompany,
	creating = false,
}: CreateSubCompanyCardProps) {
	return (
		<Card className="min-w-0">
			<CardHeader>
				<CardTitle>Create your company</CardTitle>
				<CardDescription>
					Set up your team so you can invite foremen and assign jobs.
				</CardDescription>
			</CardHeader>
			<CardContent className="space-y-4">
				<div className="space-y-2">
					<Label htmlFor="sub-company-name">Company name</Label>
					<Input
						id="sub-company-name"
						value={companyName}
						onChange={(e) => setCompanyName(e.target.value)}
						placeholder="Your company name"
					/>
				</div>
				<Button
					onClick={() => onCreateCompany(companyName)}
					disabled={!companyName.trim() || creating}
				>
					{creating ? "Creating…" : "Create Company"}
				</Button>
			</CardContent>
		</Card>
	);
}
