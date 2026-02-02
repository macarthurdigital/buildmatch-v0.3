'use client'
import { useSearchParams } from 'next/navigation';
import PortalLayout from '@/components/portal/PortalLayout';
import ChatWindow from '@/components/chat/ChatWindow';

export default function BuilderMessages() {
  const searchParams = useSearchParams();
  const conversationId = searchParams.get('conversation');

  return (
    <PortalLayout type="builder">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Messages</h1>
          <p className="text-muted-foreground">
            Chat directly with subcontractors about your jobs
          </p>
        </div>

        <ChatWindow initialConversationId={conversationId || undefined} />
      </div>
    </PortalLayout>
  );
}
