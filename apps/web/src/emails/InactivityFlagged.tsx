import { Text } from "@react-email/components";
import EmailLayout from "./components/EmailLayout";
import { emailTheme } from "./theme";

export interface InactivityFlaggedProps {
	name: string;
	jobTitle: string;
	jobLink: string;
}

export default function InactivityFlagged({
	name,
	jobTitle,
	jobLink,
}: InactivityFlaggedProps) {
	return (
		<EmailLayout
			variant="warning"
			preview="Action required: job flagged for inactivity"
			title={name ? `Hi ${name},` : "Hi,"}
			ctaLabel="View job"
			ctaUrl={jobLink}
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
				Your job <strong>"{jobTitle}"</strong> has been flagged for inactivity.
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
				Please reply in the job chat within <strong>72 hours</strong> to avoid
				the job being reopened.
			</Text>
			<Text
				style={{
					color: emailTheme.muted,
					fontSize: 14,
					lineHeight: 1.5,
					marginTop: 16,
					marginBottom: 0,
					fontFamily: emailTheme.fontFamily,
				}}
			>
				If you've already responded, you can ignore this email.
			</Text>
		</EmailLayout>
	);
}
