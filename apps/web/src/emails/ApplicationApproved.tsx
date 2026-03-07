import { Text } from "@react-email/components";
import EmailLayout from "./components/EmailLayout";
import { emailTheme } from "./theme";

export interface ApplicationApprovedProps {
	name: string;
	siteUrl: string;
}

export default function ApplicationApproved({
	name,
	siteUrl,
}: ApplicationApprovedProps) {
	return (
		<EmailLayout
			variant="success"
			preview="Your application is approved"
			title={name ? `Congratulations ${name}!` : "Congratulations!"}
			ctaLabel="Start Finding Jobs"
			ctaUrl={`${siteUrl}/login`}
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
				Great news! Your application to join BuildMatch has been approved. You
				now have full access to our platform.
			</Text>
			<Text
				style={{
					color: emailTheme.text,
					fontSize: 16,
					lineHeight: 1.6,
					marginTop: 16,
					marginBottom: 8,
					fontFamily: emailTheme.fontFamily,
				}}
			>
				<strong>What you can do now:</strong>
			</Text>
			<Text
				style={{
					color: emailTheme.text,
					fontSize: 16,
					lineHeight: 1.8,
					margin: 0,
					fontFamily: emailTheme.fontFamily,
				}}
			>
				• Browse available jobs in your area
				<br />
				• Submit bids on projects that match your skills
				<br />
				• Connect with builders looking for quality tradespeople
				<br />• Build your reputation through reviews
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
				Welcome to the BuildMatch community!
			</Text>
		</EmailLayout>
	);
}
