import {
	Body,
	Button,
	Container,
	Head,
	Heading,
	Hr,
	Html,
	Preview,
	Section,
	Text,
} from "@react-email/components";
import type { ReactNode } from "react";

export interface EmailLayoutProps {
	preview?: string;
	title?: string;
	ctaLabel?: string;
	ctaUrl?: string;
	variant?: "default" | "success" | "warning";
	children: ReactNode;
}

const variantStyles = {
	default: { bg: "#0f172a", accent: "#f97316" },
	success: { bg: "#14532d", accent: "#22c55e" },
	warning: { bg: "#713f12", accent: "#eab308" },
} as const;

export default function EmailLayout({
	preview,
	title,
	ctaLabel,
	ctaUrl,
	variant = "default",
	children,
}: EmailLayoutProps) {
	const style = variantStyles[variant];
	return (
		<Html>
			<Head />
			{preview ? <Preview>{preview}</Preview> : null}
			<Body style={{ fontFamily: "system-ui, -apple-system, sans-serif", backgroundColor: "#f1f5f9", margin: 0, padding: 0 }}>
				<Container style={{ maxWidth: 600, margin: "0 auto", padding: 0 }}>
					<Section
						style={{
							backgroundColor: style.bg,
							padding: "24px 32px",
							textAlign: "center" as const,
						}}
					>
						<Heading
							style={{
								color: "#ffffff",
								margin: 0,
								fontSize: 24,
								fontWeight: 700,
							}}
						>
							BuildMatch
						</Heading>
					</Section>
					<Section
						style={{
							backgroundColor: "#ffffff",
							padding: "32px 32px",
							borderRadius: "0 0 8px 8px",
						}}
					>
						{title ? (
							<Heading
								style={{
									color: "#1e293b",
									fontSize: 20,
									fontWeight: 600,
									marginTop: 0,
									marginBottom: 16,
								}}
							>
								{title}
							</Heading>
						) : null}
						{children}
						{ctaLabel && ctaUrl ? (
							<Section style={{ textAlign: "center" as const, marginTop: 28, marginBottom: 28 }}>
								<Button
									href={ctaUrl}
									style={{
										backgroundColor: style.accent,
										color: "#ffffff",
										padding: "14px 28px",
										textDecoration: "none",
										borderRadius: 8,
										fontWeight: 600,
										fontSize: 16,
									}}
								>
									{ctaLabel}
								</Button>
							</Section>
						) : null}
						<Hr style={{ borderColor: "#e2e8f0", marginTop: 28, marginBottom: 20 }} />
						<Text
							style={{
								color: "#64748b",
								fontSize: 14,
								margin: 0,
								lineHeight: 1.5,
							}}
						>
							You're receiving this because you use BuildMatch.
							<br />
							The BuildMatch Team
						</Text>
					</Section>
				</Container>
			</Body>
		</Html>
	);
}
