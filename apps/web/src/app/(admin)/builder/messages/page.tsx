'use client'
import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import PortalLayout from '@/components/portal/PortalLayout';
import ChatWindow from '@/components/chat/ChatWindow';

function MessagesContent() {
  const searchParams = useSearchParams();
  const conversationId = searchParams.get('conversation');

  return (
    <ChatWindow initialConversationId={conversationId || undefined} />
  );
}

export default function BuilderMessages() {
  return (
    <PortalLayout type="builder">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Messages</h1>
          <p className="text-muted-foreground">
            Chat directly with subcontractors about your jobs
          </p>
        </div>

        <Suspense fallback={
          <div className="flex items-center justify-center py-12">
            <div className="animate-pulse text-muted-foreground">Loading messages...</div>
          </div>
        }>
          <MessagesContent />
        </Suspense>
      </div>
    </PortalLayout>
  );
}
