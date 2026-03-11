"use client";
import { useSearchParams } from "next/navigation";
import ChatWindow from "@/components/chat/ChatWindow";

export default function BuilderMessagesPage() {
	const searchParams = useSearchParams();
	const conversationId = searchParams.get("conversation");

	return (
		<div className="space-y-6">
			<div>
				<h1 className="font-bold text-2xl">Messages</h1>
				<p className="text-muted-foreground">
					Chat directly with subcontractors about your jobs
				</p>
			</div>
			<ChatWindow initialConversationId={conversationId || undefined} />
		</div>
	);
}
