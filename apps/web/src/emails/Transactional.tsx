import { Section, Text } from "@react-email/components";
import EmailLayout from "./components/EmailLayout";

export interface TransactionalProps {
	name: string;
	message: string;
	ctaUrl: string;
	ctaLabel?: string;
}

export default function Transactional({
	name,
	message,
	ctaUrl,
	ctaLabel = "View in BuildMatch",
}: TransactionalProps) {
	const greeting = name ? `Hi ${name},` : "Hi,";
	const safeMessage = message.replace(/\n/g, "<br />");
	return (
		<EmailLayout ctaLabel={ctaLabel} ctaUrl={ctaUrl}>
			<Text
				style={{
					color: "#1e293b",
					fontSize: 18,
					fontWeight: 600,
					marginTop: 0,
					marginBottom: 16,
				}}
			>
				{greeting}
			</Text>
			<Section style={{ marginBottom: 0 }}>
				<Text
					style={{
						color: "#475569",
						fontSize: 16,
						lineHeight: 1.6,
						margin: 0,
					}}
					// eslint-disable-next-line react/no-danger
					dangerouslySetInnerHTML={{ __html: safeMessage }}
				/>
			</Section>
		</EmailLayout>
	);
}
