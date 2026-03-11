"use client";

import { Building2, CheckCircle, Mail, Phone, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

export default function ContactSalesPage() {
	const [submitted, setSubmitted] = useState(false);
	const [loading, setLoading] = useState(false);
	const [teamSize, setTeamSize] = useState<string>("");

	const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		setLoading(true);

		const form = e.target as HTMLFormElement;
		const formData = new FormData(form);
		const payload = {
			type: "contact-sales" as const,
			firstName: formData.get("firstName") as string,
			lastName: formData.get("lastName") as string,
			email: formData.get("email") as string,
			company: formData.get("company") as string,
			teamSize: teamSize || undefined,
			message: (formData.get("message") as string) || undefined,
		};
		if (
			!payload.firstName?.trim() ||
			!payload.lastName?.trim() ||
			!payload.email?.trim() ||
			!payload.company?.trim() ||
			!teamSize
		) {
			toast.error("Please fill all required fields including team size.");
			setLoading(false);
			return;
		}

		try {
			const res = await fetch("/api/contact", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(payload),
			});
			const data = await res.json().catch(() => ({}));
			if (!res.ok) {
				toast.error(data?.error ?? "Failed to submit request");
				return;
			}
			setSubmitted(true);
			toast.success("Request Submitted", {
				description: "Our sales team will contact you within 24 hours.",
			});
		} catch {
			toast.error("Failed to submit request");
		} finally {
			setLoading(false);
		}
	};

	if (submitted) {
		return (
			<main className="min-h-screen bg-background">
				<section className="pt-32 pb-20">
					<div className="container mx-auto px-4">
						<div className="mx-auto max-w-lg text-center">
							<div className="mx-auto mb-6 flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-primary/10">
								<CheckCircle className="h-10 w-10 text-primary" />
							</div>
							<h1 className="mb-4 font-bold text-3xl text-foreground">
								Thank You!
							</h1>
							<p className="mb-8 text-muted-foreground">
								Your request has been submitted. Our sales team will reach out
								to you within 24 business hours to discuss how BuildMatch can
								help your business.
							</p>
							<Button asChild>
								<Link href="/">Return to Home</Link>
							</Button>
						</div>
					</div>
				</section>
			</main>
		);
	}

	return (
		<main className="min-h-screen bg-background">
			{/* Hero */}
			<section className="relative bg-gradient-hero pt-32 pb-20">
				<div className="container relative z-10 mx-auto px-4">
					<div className="mx-auto max-w-3xl text-center">
						<h1 className="mb-6 font-extrabold text-4xl text-primary-foreground md:text-5xl lg:text-6xl dark:text-primary">
							Contact Our <span className="text-gradient">Sales Team</span>
						</h1>
						<p className="mx-auto max-w-2xl text-lg text-primary-foreground/80 dark:text-primary/80">
							Let&apos;s discuss how BuildMatch Business can transform your
							organization&apos;s project management.
						</p>
					</div>
				</div>
			</section>

			{/* Form section */}
			<section className="-mt-10 py-24">
				<div className="container mx-auto px-4">
					<div className="mx-auto grid max-w-5xl gap-12 lg:grid-cols-2">
						<div className="space-y-8">
							<Card>
								<CardHeader>
									<CardTitle>Business Plan Benefits</CardTitle>
									<CardDescription>
										Everything your team needs to succeed
									</CardDescription>
								</CardHeader>
								<CardContent className="space-y-4">
									{[
										{
											icon: Users,
											title: "Team Collaboration",
											desc: "Up to 10 team members with role-based access",
										},
										{
											icon: Building2,
											title: "Custom Branding",
											desc: "White-label options for your business",
										},
										{
											icon: Phone,
											title: "Dedicated Support",
											desc: "Personal account manager for your team",
										},
										{
											icon: Mail,
											title: "API Access",
											desc: "Integrate with your existing tools",
										},
									].map((item) => (
										<div
											key={item.title}
											className="flex shrink-0 items-start gap-4"
										>
											<div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
												<item.icon className="h-5 w-5 text-primary" />
											</div>
											<div>
												<h4 className="font-medium text-foreground">
													{item.title}
												</h4>
												<p className="text-muted-foreground text-sm">
													{item.desc}
												</p>
											</div>
										</div>
									))}
								</CardContent>
							</Card>
						</div>

						<Card>
							<CardHeader>
								<CardTitle>Get in Touch</CardTitle>
								<CardDescription>
									Fill out the form and we&apos;ll be in touch shortly
								</CardDescription>
							</CardHeader>
							<CardContent>
								<form onSubmit={handleSubmit} className="space-y-4">
									<div className="grid gap-4 sm:grid-cols-2">
										<div className="space-y-2">
											<Label htmlFor="firstName">First Name</Label>
											<Input
												id="firstName"
												name="firstName"
												required
												placeholder="John"
											/>
										</div>
										<div className="space-y-2">
											<Label htmlFor="lastName">Last Name</Label>
											<Input
												id="lastName"
												name="lastName"
												required
												placeholder="Smith"
											/>
										</div>
									</div>

									<div className="space-y-2">
										<Label htmlFor="email">Work Email</Label>
										<Input
											id="email"
											name="email"
											type="email"
											required
											placeholder="john@company.com"
										/>
									</div>

									<div className="space-y-2">
										<Label htmlFor="company">Company Name</Label>
										<Input
											id="company"
											name="company"
											required
											placeholder="Acme Construction"
										/>
									</div>

									<div className="space-y-2">
										<Label htmlFor="teamSize">Team Size</Label>
										<Select
											name="teamSize"
											required
											value={teamSize}
											onValueChange={setTeamSize}
										>
											<SelectTrigger>
												<SelectValue placeholder="Select team size" />
											</SelectTrigger>
											<SelectContent>
												<SelectItem value="1-10">1-10 employees</SelectItem>
												<SelectItem value="11-50">11-50 employees</SelectItem>
												<SelectItem value="51-200">51-200 employees</SelectItem>
												<SelectItem value="200+">200+ employees</SelectItem>
											</SelectContent>
										</Select>
									</div>

									<div className="space-y-2">
										<Label htmlFor="message">How can we help?</Label>
										<Textarea
											id="message"
											name="message"
											placeholder="Tell us about your needs..."
											className="min-h-[100px]"
										/>
									</div>

									<Button
										type="submit"
										className="w-full"
										size="lg"
										disabled={loading}
									>
										{loading ? "Submitting..." : "Submit Request"}
									</Button>
								</form>
							</CardContent>
						</Card>
					</div>
				</div>
			</section>
		</main>
	);
}
