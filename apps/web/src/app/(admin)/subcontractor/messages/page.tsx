"use client";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import ChatWindow from "@/components/chat/ChatWindow";
import PortalLayout from "@/components/portal/PortalLayout";

function MessagesContent() {
	const searchParams = useSearchParams();
	const conversationId = searchParams.get("conversation");

	return <ChatWindow initialConversationId={conversationId || undefined} />;
}

export default function SubcontractorMessages() {
	return (
		<PortalLayout type="subcontractor">
			<div className="flex h-[calc(100vh-8rem)] -m-6">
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
		</PortalLayout>
	);
}
