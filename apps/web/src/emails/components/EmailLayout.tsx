import {
	Body,
	Button,
	Container,
	Head,
	Heading,
	Hr,
	Html,
	Link,
	Preview,
	Section,
	Text,
} from "@react-email/components";
import type { ReactNode } from "react";
import { emailTheme } from "../theme";

export interface EmailLayoutProps {
	preview?: string;
	title?: string;
	ctaLabel?: string;
	ctaUrl?: string;
	variant?: "default" | "success" | "warning";
	children: ReactNode;
}

const variantStyles = {
	default: { bg: emailTheme.primary, accent: emailTheme.accent },
	success: { bg: emailTheme.success, accent: emailTheme.accent },
	warning: { bg: emailTheme.warning, accent: emailTheme.accentWarning },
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
			<Head>
				<Link href={emailTheme.interFontUrl} rel="stylesheet" />
			</Head>
			{preview ? <Preview>{preview}</Preview> : null}
			<Body
				style={{
					fontFamily: emailTheme.fontFamily,
					backgroundColor: emailTheme.bodyBg,
					margin: 0,
					padding: 0,
				}}
			>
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
								fontFamily: emailTheme.fontFamily,
							}}
						>
							BuildMatch
						</Heading>
					</Section>
					<Section
						style={{
							backgroundColor: emailTheme.card,
							padding: "32px 32px",
							borderRadius: "0 0 8px 8px",
						}}
					>
						{title ? (
							<Heading
								style={{
									color: emailTheme.heading,
									fontSize: 20,
									fontWeight: 600,
									marginTop: 0,
									marginBottom: 16,
									fontFamily: emailTheme.fontFamily,
								}}
							>
								{title}
							</Heading>
						) : null}
						{children}
						{ctaLabel && ctaUrl ? (
							<Section
								style={{
									textAlign: "center" as const,
									marginTop: 28,
									marginBottom: 28,
								}}
							>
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
										fontFamily: emailTheme.fontFamily,
									}}
								>
									{ctaLabel}
								</Button>
							</Section>
						) : null}
						<Hr
							style={{
								borderColor: emailTheme.border,
								marginTop: 28,
								marginBottom: 20,
							}}
						/>
						<Text
							style={{
								color: emailTheme.muted,
								fontSize: 14,
								margin: 0,
								lineHeight: 1.5,
								fontFamily: emailTheme.fontFamily,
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
