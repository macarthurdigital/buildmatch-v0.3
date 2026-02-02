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
			<div className="space-y-6">
				<div>
					<h1 className="font-bold text-2xl">Messages</h1>
					<p className="text-muted-foreground">
						Chat directly with builders about jobs
					</p>
				</div>

				<Suspense
					fallback={
						<div className="flex items-center justify-center py-12">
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
