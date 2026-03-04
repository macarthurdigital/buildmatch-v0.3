import { Text } from "@react-email/components";
import EmailLayout from "./components/EmailLayout";

export interface CompanyInviteProps {
	inviteLink: string;
	companyName: string;
	inviterName?: string;
}

export default function CompanyInvite({
	inviteLink,
	companyName,
	inviterName,
}: CompanyInviteProps) {
	const greeting = inviterName
		? `${inviterName} has invited you to join ${companyName} on BuildMatch.`
		: `You've been invited to join ${companyName} on BuildMatch.`;
	return (
		<EmailLayout
			preview="You're invited to join a company on BuildMatch"
			title="Join your team on BuildMatch"
			ctaLabel="Accept invite"
			ctaUrl={inviteLink}
		>
			<Text style={{ color: "#475569", fontSize: 16, lineHeight: 1.6, margin: 0 }}>
				{greeting}
			</Text>
			<Text style={{ color: "#475569", fontSize: 16, lineHeight: 1.6, marginTop: 16, marginBottom: 0 }}>
				Create your account or log in using the link below to get started.
			</Text>
		</EmailLayout>
	);
}
