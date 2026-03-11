"use client";
import { FileText, Image as ImageIcon, Paperclip, Send, X } from "lucide-react";
import { type KeyboardEvent, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

interface MessageInputProps {
	onSend: (content: string, attachments?: File[]) => void;
	disabled?: boolean;
}

export default function MessageInput({ onSend, disabled }: MessageInputProps) {
	const [message, setMessage] = useState("");
	const [attachments, setAttachments] = useState<File[]>([]);
	const fileInputRef = useRef<HTMLInputElement>(null);

	const handleSend = () => {
		if ((message.trim() || attachments.length > 0) && !disabled) {
			onSend(message, attachments.length > 0 ? attachments : undefined);
			setMessage("");
			setAttachments([]);
		}
	};

	const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
		if (e.key === "Enter" && !e.shiftKey) {
			e.preventDefault();
			handleSend();
		}
	};

	const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
		const files = Array.from(e.target.files || []);
		setAttachments((prev) => [...prev, ...files].slice(0, 5)); // Max 5 attachments
		e.target.value = "";
	};

	const removeAttachment = (index: number) => {
		setAttachments((prev) => prev.filter((_, i) => i !== index));
	};

	return (
		<div className="border-t bg-background p-4">
			{attachments.length > 0 && (
				<div className="mb-3 flex flex-wrap gap-2">
					{attachments.map((file, index) => (
						<div
							key={index}
							className="flex items-center gap-2 rounded-lg bg-muted px-3 py-1.5 text-sm"
						>
							{file.type.startsWith("image/") ? (
								<ImageIcon className="h-4 w-4 text-muted-foreground" />
							) : (
								<FileText className="h-4 w-4 text-muted-foreground" />
							)}
							<span className="max-w-[120px] truncate">{file.name}</span>
							<button
								onClick={() => removeAttachment(index)}
								className="text-muted-foreground hover:text-foreground"
							>
								<X className="h-3 w-3" />
							</button>
						</div>
					))}
				</div>
			)}
			<div className="flex gap-2">
				<input
					ref={fileInputRef}
					type="file"
					multiple
					accept="image/*,.pdf,.doc,.docx"
					className="hidden"
					onChange={handleFileSelect}
				/>
				<Button
					type="button"
					variant="ghost"
					size="icon"
					className="h-11 w-11 shrink-0"
					onClick={() => fileInputRef.current?.click()}
					disabled={disabled}
				>
					<Paperclip className="h-4 w-4" />
				</Button>
				<Textarea
					value={message}
					onChange={(e) => setMessage(e.target.value)}
					onKeyDown={handleKeyDown}
					placeholder="Type a message..."
					className="max-h-32 min-h-[44px] resize-none"
					disabled={disabled}
					rows={1}
				/>
				<Button
					onClick={handleSend}
					disabled={(!message.trim() && attachments.length === 0) || disabled}
					size="icon"
					className="h-11 w-11 shrink-0"
				>
					<Send className="h-4 w-4" />
				</Button>
			</div>
			<p className="mt-2 text-muted-foreground text-xs">
				Press Enter to send, Shift+Enter for new line
			</p>
		</div>
	);
}
