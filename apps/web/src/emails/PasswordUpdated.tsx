import { Text } from "@react-email/components";
import EmailLayout from "./components/EmailLayout";
import { emailTheme } from "./theme";

export interface PasswordUpdatedProps {
	name: string;
	siteUrl: string;
}

export default function PasswordUpdated({
	name,
	siteUrl,
}: PasswordUpdatedProps) {
	const loginUrl = `${siteUrl.replace(/\/$/, "")}/login`;
	return (
		<EmailLayout
			preview="Your BuildMatch password was updated"
			title={name ? `Hi ${name},` : "Hi,"}
			ctaLabel="Log in"
			ctaUrl={loginUrl}
			variant="success"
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
				Your BuildMatch password was updated successfully. If you made this
				change, no further action is needed.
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
				If you didn't change your password, please contact our support team
				right away.
			</Text>
		</EmailLayout>
	);
}
