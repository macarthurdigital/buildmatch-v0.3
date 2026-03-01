"use client";
import { Mail, MapPin, Phone, Send } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export default function Contact() {
	const [isSubmitting, setIsSubmitting] = useState(false);

	const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		setIsSubmitting(true);

		const form = e.target as HTMLFormElement;
		const formData = new FormData(form);
		const payload = {
			type: "contact" as const,
			firstName: formData.get("firstName") as string,
			lastName: formData.get("lastName") as string,
			email: formData.get("email") as string,
			userType: formData.get("userType") as string,
			message: formData.get("message") as string,
		};

		try {
			const res = await fetch("/api/contact", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(payload),
			});
			const data = await res.json().catch(() => ({}));
			if (!res.ok) {
				toast.error(data?.error ?? "Failed to send message");
				return;
			}
			toast.success("Message sent!", {
				description: "We'll get back to you within 24 hours.",
			});
			form.reset();
		} catch {
			toast.error("Failed to send message");
		} finally {
			setIsSubmitting(false);
		}
	};

	return (
		<main className="min-h-screen bg-background">
			{/* Hero */}
			<section className="relative bg-gradient-hero pt-32 pb-20">
				<div className="container relative z-10 mx-auto px-4">
					<div className="mx-auto max-w-3xl text-center">
						<span className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary-foreground/20 bg-primary-foreground/10 px-4 py-2 font-medium text-primary-foreground dark:text-primary text-sm">
							Get In Touch
						</span>
						<h1 className="mb-6 font-extrabold text-4xl text-primary-foreground dark:text-primary md:text-5xl lg:text-6xl">
							Let's <span className="text-gradient">Talk</span>
						</h1>
						<p className="mx-auto max-w-2xl text-lg text-primary-foreground/80 dark:text-primary/80">
							Have questions? Our team is here to help. Reach out and we'll
							respond within 24 hours.
						</p>
					</div>
				</div>
			</section>

			{/* Contact Section */}
			<section className="py-24">
				<div className="container mx-auto px-4">
					<div className="mx-auto grid max-w-6xl gap-16 lg:grid-cols-2">
						{/* Contact Info */}
						<div>
							<h2 className="mb-6 font-bold text-2xl text-foreground">
								Contact Information
							</h2>
							<p className="mb-8 text-muted-foreground">
								Whether you're a builder looking to streamline your hiring or a
								subcontractor wanting to grow your business, we're here to help.
							</p>

							<div className="space-y-6">
								<div className="flex items-start gap-4">
									<div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-accent/10">
										<Mail className="h-6 w-6 text-accent" />
									</div>
									<div>
										<h4 className="mb-1 font-semibold text-foreground">
											Email
										</h4>
										<a
											href="mailto:contact@buildmatch.au"
											className="text-muted-foreground transition-colors hover:text-accent"
										>
											contact@buildmatch.au
										</a>
									</div>
								</div>

								<div className="flex items-start gap-4">
									<div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-accent/10">
										<Phone className="h-6 w-6 text-accent" />
									</div>
									<div>
										<h4 className="mb-1 font-semibold text-foreground">
											Phone
										</h4>
										<a
											href="tel:1300123456"
											className="text-muted-foreground transition-colors hover:text-accent"
										>
											+61 408 803 079
										</a>
									</div>
								</div>

								<div className="flex items-start gap-4">
									<div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-accent/10">
										<MapPin className="h-6 w-6 text-accent" />
									</div>
									<div>
										<h4 className="mb-1 font-semibold text-foreground">
											Office
										</h4>
										<p className="text-muted-foreground">
											306/8 Point Street
											<br />
											Pyrmont, NSW 2009
										</p>
									</div>
								</div>
							</div>
						</div>

						{/* Contact Form */}
						<div className="rounded-2xl border border-border bg-card p-8 shadow-soft">
							<h2 className="mb-6 font-bold text-2xl text-foreground">
								Send us a message
							</h2>
							<form onSubmit={handleSubmit} className="space-y-6">
								<div className="grid gap-4 sm:grid-cols-2">
									<div>
										<label
											htmlFor="firstName"
											className="mb-2 block font-medium text-foreground text-sm"
										>
											First Name
										</label>
										<Input
											id="firstName"
											name="firstName"
											required
											placeholder="John"
										/>
									</div>
									<div>
										<label
											htmlFor="lastName"
											className="mb-2 block font-medium text-foreground text-sm"
										>
											Last Name
										</label>
										<Input
											id="lastName"
											name="lastName"
											required
											placeholder="Smith"
										/>
									</div>
								</div>

								<div>
									<label
										htmlFor="email"
										className="mb-2 block font-medium text-foreground text-sm"
									>
										Email
									</label>
									<Input
										id="email"
										name="email"
										type="email"
										required
										placeholder="john@example.com"
									/>
								</div>

								<div>
									<label
										htmlFor="userType"
										className="mb-2 block font-medium text-foreground text-sm"
									>
										I am a...
									</label>
									<select
										id="userType"
										name="userType"
										className="h-11 w-full rounded-lg border border-input bg-background px-3 text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
										required
									>
										<option value="">Select an option</option>
										<option value="builder">
											Builder / General Contractor
										</option>
										<option value="subcontractor">Subcontractor</option>
										<option value="other">Other</option>
									</select>
								</div>

								<div>
									<label
										htmlFor="message"
										className="mb-2 block font-medium text-foreground text-sm"
									>
										Message
									</label>
									<Textarea
										id="message"
										name="message"
										required
										placeholder="How can we help you?"
										rows={4}
									/>
								</div>

								<Button
									type="submit"
									variant="accent"
									size="lg"
									className="w-full"
									disabled={isSubmitting}
								>
									{isSubmitting ? "Sending..." : "Send Message"}
									<Send className="h-4 w-4" />
								</Button>
							</form>
						</div>
					</div>
				</div>
			</section>
		</main>
	);
}
