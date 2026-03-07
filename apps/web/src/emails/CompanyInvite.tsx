import { Text } from "@react-email/components";
import EmailLayout from "./components/EmailLayout";
import { emailTheme } from "./theme";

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
			<Text
				style={{
					color: emailTheme.text,
					fontSize: 16,
					lineHeight: 1.6,
					margin: 0,
					fontFamily: emailTheme.fontFamily,
				}}
			>
				{greeting}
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
				Create your account or log in using the link below to get started.
			</Text>
		</EmailLayout>
	);
}
