import { Text } from "@react-email/components";
import EmailLayout from "./components/EmailLayout";
import { emailTheme } from "./theme";

export interface ConfirmEmailProps {
	name: string;
	confirmLink: string;
}

export default function ConfirmEmail({ name, confirmLink }: ConfirmEmailProps) {
	return (
		<EmailLayout
			preview="Confirm your BuildMatch email address"
			title={name ? `Hi ${name},` : "Hi,"}
			ctaLabel="Confirm Email"
			ctaUrl={confirmLink}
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
				Thanks for applying to BuildMatch! Please confirm your email address by
				clicking the button below.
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
				Once confirmed, our team will review your application and get back to
				you within 2–3 business days. This link will expire in 24 hours.
			</Text>
		</EmailLayout>
	);
}
