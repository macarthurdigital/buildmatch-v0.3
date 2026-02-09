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

interface CreateCompanyCardProps {
	companyName: string;
	setCompanyName: (value: string) => void;
	onCreateCompany: () => void;
}

export function CreateCompanyCard({
	companyName,
	setCompanyName,
	onCreateCompany,
}: CreateCompanyCardProps) {
	return (
		<Card className="min-w-0">
			<CardHeader>
				<CardTitle>Create your company</CardTitle>
				<CardDescription>
					Step 1: set up a company admin account. You can invite site
					managers after this.
				</CardDescription>
			</CardHeader>
			<CardContent className="space-y-4">
				<div className="space-y-2">
					<Label htmlFor="companyName">Company name</Label>
					<Input
						id="companyName"
						value={companyName}
						onChange={(e) => setCompanyName(e.target.value)}
					/>
				</div>
				<Button onClick={onCreateCompany}>Create Company</Button>
			</CardContent>
		</Card>
	);
}
