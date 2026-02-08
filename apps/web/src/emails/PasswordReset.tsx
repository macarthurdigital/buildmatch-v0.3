import { Text } from "@react-email/components";
import EmailLayout from "./components/EmailLayout";

export interface PasswordResetProps {
	name: string;
	resetLink: string;
}

export default function PasswordReset({ name, resetLink }: PasswordResetProps) {
	return (
		<EmailLayout
			preview="Reset your BuildMatch password"
			title={name ? `Hi ${name},` : "Hi,"}
			ctaLabel="Reset Password"
			ctaUrl={resetLink}
		>
			<Text style={{ color: "#475569", fontSize: 16, lineHeight: 1.6, margin: 0 }}>
				We received a request to reset your password. Click the button below to create a new password.
			</Text>
			<Text style={{ color: "#475569", fontSize: 16, lineHeight: 1.6, marginTop: 16, marginBottom: 0 }}>
				This link will expire in 1 hour. If you didn't request a password reset, you can safely ignore this email.
			</Text>
		</EmailLayout>
	);
}
