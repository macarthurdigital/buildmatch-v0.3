"use client";
import {
	FolderOpen,
	GripVertical,
	Image as ImageIcon,
	Pencil,
	Plus,
	Trash2,
	Upload,
	X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";

interface PortfolioProject {
	id: string;
	title: string;
	description: string | null;
	images: string[];
	display_order: number;
	created_at: string;
}

export default function PortfolioProjectsManager() {
	const { user, profile } = useAuth();
	const [projects, setProjects] = useState<PortfolioProject[]>([]);
	const [loading, setLoading] = useState(true);
	const [dialogOpen, setDialogOpen] = useState(false);
	const [editingProject, setEditingProject] = useState<PortfolioProject | null>(
		null,
	);
	const [title, setTitle] = useState("");
	const [description, setDescription] = useState("");
	const [images, setImages] = useState<string[]>([]);
	const [uploading, setUploading] = useState(false);
	const [saving, setSaving] = useState(false);
	const fileInputRef = useRef<HTMLInputElement>(null);

	useEffect(() => {
		if (profile) fetchProjects();
	}, [profile]);

	const fetchProjects = async () => {
		if (!profile) return;
		try {
			const { data, error } = await supabase
				.from("portfolio_projects")
				.select("*")
				.eq("profile_id", profile.id)
				.order("display_order", { ascending: true });
			if (error) throw error;
			setProjects((data || []) as PortfolioProject[]);
		} catch (error) {
			logger.error("Error fetching portfolio projects:", error);
		} finally {
			setLoading(false);
		}
	};

	const openCreateDialog = () => {
		setEditingProject(null);
		setTitle("");
		setDescription("");
		setImages([]);
		setDialogOpen(true);
	};

	const openEditDialog = (project: PortfolioProject) => {
		setEditingProject(project);
		setTitle(project.title);
		setDescription(project.description || "");
		setImages(project.images || []);
		setDialogOpen(true);
	};

	const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
		const files = e.target.files;
		if (!files || !user) return;
		setUploading(true);
		try {
			const newUrls: string[] = [];
			for (const file of Array.from(files)) {
				if (file.size > 5 * 1024 * 1024) {
					toast({
						title: "File too large",
						description: `${file.name} exceeds 5MB`,
						variant: "destructive",
					});
					continue;
				}
				const ext = file.name.split(".").pop();
				const path = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
				const { error } = await supabase.storage
					.from("portfolio-projects")
					.upload(path, file);
				if (error) throw error;
				const { data: urlData } = supabase.storage
					.from("portfolio-projects")
					.getPublicUrl(path);
				newUrls.push(urlData.publicUrl);
			}
			setImages((prev) => [...prev, ...newUrls]);
		} catch (error: any) {
			toast({
				title: "Upload failed",
				description: error.message,
				variant: "destructive",
			});
		} finally {
			setUploading(false);
			if (fileInputRef.current) fileInputRef.current.value = "";
		}
	};

	const removeImage = (index: number) => {
		setImages((prev) => prev.filter((_, i) => i !== index));
	};

	const handleSave = async () => {
		if (!profile || !title.trim()) return;
		setSaving(true);
		try {
			if (editingProject) {
				const { error } = await supabase
					.from("portfolio_projects")
					.update({
						title: title.trim(),
						description: description.trim() || null,
						images,
					})
					.eq("id", editingProject.id);
				if (error) throw error;
			} else {
				const { error } = await supabase.from("portfolio_projects").insert({
					profile_id: profile.id,
					title: title.trim(),
					description: description.trim() || null,
					images,
					display_order: projects.length,
				});
				if (error) throw error;
			}
			toast({
				title: "Saved",
				description: editingProject
					? "Project updated"
					: "Project added to portfolio",
			});
			setDialogOpen(false);
			fetchProjects();
		} catch (error: any) {
			toast({
				title: "Error",
				description: error.message,
				variant: "destructive",
			});
		} finally {
			setSaving(false);
		}
	};

	const handleDelete = async (id: string) => {
		if (!confirm("Delete this portfolio project?")) return;
		try {
			const { error } = await supabase
				.from("portfolio_projects")
				.delete()
				.eq("id", id);
			if (error) throw error;
			setProjects((prev) => prev.filter((p) => p.id !== id));
			toast({ title: "Deleted", description: "Portfolio project removed" });
		} catch (error: any) {
			toast({
				title: "Error",
				description: error.message,
				variant: "destructive",
			});
		}
	};

	if (loading) {
		return (
			<Card className="lg:col-span-2">
				<CardContent className="pt-6">
					<div className="h-32 animate-pulse rounded-lg bg-muted" />
				</CardContent>
			</Card>
		);
	}

	return (
		<Card className="lg:col-span-2">
			<CardHeader>
				<div className="flex items-center justify-between">
					<div>
						<CardTitle className="flex items-center gap-2">
							<FolderOpen className="h-5 w-5" /> Past Projects Portfolio
						</CardTitle>
						<CardDescription>
							Showcase your best work organised by project. Visible on your
							public profile.
						</CardDescription>
					</div>
					<Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
						<DialogTrigger asChild>
							<Button size="sm" className="gap-2" onClick={openCreateDialog}>
								<Plus className="h-4 w-4" /> Add Project
							</Button>
						</DialogTrigger>
						<DialogContent className="max-w-lg">
							<DialogHeader>
								<DialogTitle>
									{editingProject ? "Edit Project" : "Add Portfolio Project"}
								</DialogTitle>
							</DialogHeader>
							<div className="space-y-4">
								<div className="space-y-2">
									<Label htmlFor="proj-title">Project Name *</Label>
									<Input
										id="proj-title"
										value={title}
										onChange={(e) => setTitle(e.target.value)}
										placeholder="e.g. Bondi Beach House Renovation"
									/>
								</div>
								<div className="space-y-2">
									<Label htmlFor="proj-desc">Description</Label>
									<Textarea
										id="proj-desc"
										value={description}
										onChange={(e) => setDescription(e.target.value)}
										placeholder="Describe the work you completed on this project..."
										rows={3}
									/>
								</div>
								<div className="space-y-2">
									<Label>Photos (up to 12)</Label>
									{images.length > 0 && (
										<div className="grid grid-cols-3 gap-2">
											{images.map((url, i) => (
												<div
													key={i}
													className="group relative aspect-square overflow-hidden rounded-lg border border-border"
												>
													<img
														src={url}
														alt=""
														className="h-full w-full object-cover"
													/>
													<button
														onClick={() => removeImage(i)}
														className="absolute top-1 right-1 rounded-full bg-destructive p-1 text-destructive-foreground opacity-0 transition-opacity group-hover:opacity-100"
													>
														<X className="h-3 w-3" />
													</button>
												</div>
											))}
										</div>
									)}
									{images.length < 12 && (
										<div>
											<input
												ref={fileInputRef}
												type="file"
												accept="image/*"
												multiple
												className="hidden"
												onChange={handleImageUpload}
											/>
											<Button
												type="button"
												variant="outline"
												size="sm"
												className="gap-2"
												onClick={() => fileInputRef.current?.click()}
												disabled={uploading}
											>
												<Upload className="h-4 w-4" />
												{uploading ? "Uploading..." : "Upload Photos"}
											</Button>
										</div>
									)}
								</div>
								<div className="flex justify-end gap-2 pt-2">
									<Button
										variant="outline"
										onClick={() => setDialogOpen(false)}
									>
										Cancel
									</Button>
									<Button
										onClick={handleSave}
										disabled={saving || !title.trim()}
									>
										{saving
											? "Saving..."
											: editingProject
												? "Update"
												: "Add Project"}
									</Button>
								</div>
							</div>
						</DialogContent>
					</Dialog>
				</div>
			</CardHeader>
			<CardContent>
				{projects.length === 0 ? (
					<div className="rounded-lg border border-border border-dashed py-8 text-center text-muted-foreground">
						<FolderOpen className="mx-auto mb-2 h-8 w-8 opacity-50" />
						<p className="text-sm">No portfolio projects yet</p>
						<p className="mt-1 text-xs">
							Add past projects to showcase your work to builders
						</p>
					</div>
				) : (
					<div className="space-y-4">
						{projects.map((project) => (
							<div key={project.id} className="space-y-3 rounded-lg border p-4">
								<div className="flex items-start justify-between">
									<div>
										<h4 className="font-semibold text-foreground">
											{project.title}
										</h4>
										{project.description && (
											<p className="mt-1 line-clamp-2 text-muted-foreground text-sm">
												{project.description}
											</p>
										)}
									</div>
									<div className="ml-3 flex shrink-0 items-center gap-1">
										<Button
											variant="ghost"
											size="icon"
											className="h-8 w-8"
											onClick={() => openEditDialog(project)}
										>
											<Pencil className="h-4 w-4" />
										</Button>
										<Button
											variant="ghost"
											size="icon"
											className="h-8 w-8 text-destructive"
											onClick={() => handleDelete(project.id)}
										>
											<Trash2 className="h-4 w-4" />
										</Button>
									</div>
								</div>
								{project.images.length > 0 && (
									<div className="flex gap-2 overflow-x-auto pb-1">
										{project.images.map((url, i) => (
											<img
												key={i}
												src={url}
												alt=""
												className="h-20 w-20 shrink-0 rounded-md border border-border object-cover"
											/>
										))}
									</div>
								)}
								{project.images.length === 0 && (
									<p className="flex items-center gap-1 text-muted-foreground text-xs italic">
										<ImageIcon className="h-3 w-3" /> No photos added
									</p>
								)}
							</div>
						))}
					</div>
				)}
			</CardContent>
		</Card>
	);
}
