import { Text } from "@react-email/components";
import EmailLayout from "./components/EmailLayout";

export interface InactivityFlaggedProps {
	name: string;
	jobTitle: string;
	jobLink: string;
}

export default function InactivityFlagged({ name, jobTitle, jobLink }: InactivityFlaggedProps) {
	return (
		<EmailLayout
			variant="warning"
			preview="Action required: job flagged for inactivity"
			title={name ? `Hi ${name},` : "Hi,"}
			ctaLabel="View job"
			ctaUrl={jobLink}
		>
			<Text style={{ color: "#475569", fontSize: 16, lineHeight: 1.6, margin: 0 }}>
				Your job <strong>"{jobTitle}"</strong> has been flagged for inactivity.
			</Text>
			<Text style={{ color: "#475569", fontSize: 16, lineHeight: 1.6, marginTop: 16, marginBottom: 0 }}>
				Please reply in the job chat within <strong>72 hours</strong> to avoid the job being reopened.
			</Text>
			<Text style={{ color: "#64748b", fontSize: 14, lineHeight: 1.5, marginTop: 16, marginBottom: 0 }}>
				If you've already responded, you can ignore this email.
			</Text>
		</EmailLayout>
	);
}
