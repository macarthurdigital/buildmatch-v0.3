import { Text } from "@react-email/components";
import EmailLayout from "./components/EmailLayout";
import { emailTheme } from "./theme";

export interface AdminApplicationSubmittedProps {
	applicantName: string;
	applicantEmail: string;
	role: "builder" | "subcontractor";
	siteUrl: string;
}

const roleLabel = {
	builder: "Builder",
	subcontractor: "Subcontractor",
} as const;

export default function AdminApplicationSubmitted({
	applicantName,
	applicantEmail,
	role,
	siteUrl,
}: AdminApplicationSubmittedProps) {
	const applicationsUrl = `${siteUrl.replace(/\/$/, "")}/admin?tab=applications`;
	return (
		<EmailLayout
			variant="default"
			preview="New sign-up application"
			title="New application submitted"
			ctaLabel="Review applications"
			ctaUrl={applicationsUrl}
		>
			<Text
				style={{
					color: emailTheme.text,
					fontSize: 16,
					lineHeight: 1.6,
					margin: 0,
					fontFamily: emailTheme.fontFamily,
				}}
			>
				A new {roleLabel[role]} sign-up application has been submitted and is
				awaiting review.
			</Text>
			<Text
				style={{
					color: emailTheme.text,
					fontSize: 16,
					lineHeight: 1.6,
					marginTop: 16,
					marginBottom: 0,
					fontFamily: emailTheme.fontFamily,
				}}
			>
				<strong>Applicant:</strong> {applicantName}
				<br />
				<strong>Email:</strong> {applicantEmail}
				<br />
				<strong>Role:</strong> {roleLabel[role]}
			</Text>
			<Text
				style={{
					color: emailTheme.muted,
					fontSize: 14,
					lineHeight: 1.5,
					marginTop: 20,
					marginBottom: 0,
					fontFamily: emailTheme.fontFamily,
				}}
			>
				Use the button above to open the admin dashboard and approve or reject
				the application.
			</Text>
		</EmailLayout>
	);
}
