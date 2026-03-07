import { Text } from "@react-email/components";
import EmailLayout from "./components/EmailLayout";
import { emailTheme } from "./theme";

export interface WelcomeProps {
	name: string;
	siteUrl: string;
}

export default function Welcome({ name, siteUrl }: WelcomeProps) {
	return (
		<EmailLayout
			preview="Welcome to BuildMatch"
			title={name ? `Hi ${name},` : "Hi,"}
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
				Thank you for applying to join BuildMatch as a subcontractor. We're
				excited to have you.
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
				<strong>What happens next?</strong>
				<br />
				Our team will review your application within 1–2 business days. We'll
				send you an email once your application has been reviewed.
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
				In the meantime, make sure your profile information is complete and
				accurate to speed up the approval process.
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
				If you have any questions, don't hesitate to reach out to our support
				team.
			</Text>
		</EmailLayout>
	);
}
