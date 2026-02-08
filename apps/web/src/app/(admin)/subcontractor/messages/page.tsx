"use client";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import ChatWindow from "@/components/chat/ChatWindow";

function MessagesContent() {
	const searchParams = useSearchParams();
	const conversationId = searchParams.get("conversation");

	return <ChatWindow initialConversationId={conversationId || undefined} />;
}

export default function SubcontractorMessages() {
	return (
		<div className="flex h-[calc(100vh-8rem)] -mx-3 -mt-2 sm:-m-6">
			<Suspense
				fallback={
					<div className="flex w-full items-center justify-center">
						<div className="animate-pulse text-muted-foreground">
							Loading messages...
						</div>
					</div>
				}
			>
				<MessagesContent />
			</Suspense>
		</div>
	);
}
