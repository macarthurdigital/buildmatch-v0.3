import { Text } from "@react-email/components";
import EmailLayout from "./components/EmailLayout";

export interface ApplicationRejectedProps {
	name: string;
}

export default function ApplicationRejected({ name }: ApplicationRejectedProps) {
	return (
		<EmailLayout
			preview="Application update from BuildMatch"
			title={name ? `Hi ${name},` : "Hi,"}
		>
			<Text style={{ color: "#475569", fontSize: 16, lineHeight: 1.6, margin: 0 }}>
				Thank you for your interest in joining BuildMatch. After reviewing your application, we're unable to approve it at this time.
			</Text>
			<Text style={{ color: "#475569", fontSize: 16, lineHeight: 1.6, marginTop: 16, marginBottom: 0 }}>
				This could be due to incomplete information or documentation. If you believe this was in error, please contact our support team for more information.
			</Text>
		</EmailLayout>
	);
}
