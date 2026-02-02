import { useState, useEffect } from 'react';
import { ArrowLeft, MessageSquare } from 'lucide-react';
import { useConversations, useMessages, Conversation } from '@/hooks/useChat';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import ConversationList from './ConversationList';
import MessageList from './MessageList';
import MessageInput from './MessageInput';
import { cn } from '@/lib/utils';

interface ChatWindowProps {
  initialConversationId?: string;
}

export default function ChatWindow({ initialConversationId }: ChatWindowProps) {
  const { profile } = useAuth();
  const { conversations, loading: convoLoading, refetch } = useConversations();
  const [selectedId, setSelectedId] = useState<string | null>(
    initialConversationId || null
  );
  const { messages, loading: msgLoading, sendMessage } = useMessages(selectedId);
  const [showList, setShowList] = useState(true);

  const selectedConversation = conversations.find((c) => c.id === selectedId);

  // On mobile, show list or messages but not both
  const isMobileView = typeof window !== 'undefined' && window.innerWidth < 768;

  useEffect(() => {
    if (initialConversationId) {
      setSelectedId(initialConversationId);
      setShowList(false);
    }
  }, [initialConversationId]);

  // Refetch conversations when messages change
  useEffect(() => {
    if (messages.length > 0) {
      refetch();
    }
  }, [messages.length, refetch]);

  const handleSelectConversation = (id: string) => {
    setSelectedId(id);
    setShowList(false);
  };

  const handleBack = () => {
    setShowList(true);
    setSelectedId(null);
  };

  return (
    <Card className="h-[600px] flex overflow-hidden">
      {/* Conversation List */}
      <div
        className={cn(
          'w-full md:w-80 border-r flex flex-col',
          !showList && 'hidden md:flex'
        )}
      >
        <div className="p-4 border-b">
          <h2 className="font-semibold flex items-center gap-2">
            <MessageSquare className="h-5 w-5" />
            Messages
          </h2>
        </div>
        <div className="flex-1 overflow-hidden">
          <ConversationList
            conversations={conversations}
            selectedId={selectedId}
            onSelect={handleSelectConversation}
            loading={convoLoading}
          />
        </div>
      </div>

      {/* Message Area */}
      <div
        className={cn(
          'flex-1 flex flex-col',
          showList && 'hidden md:flex'
        )}
      >
        {selectedConversation ? (
          <>
            {/* Header */}
            <div className="p-4 border-b flex items-center gap-3">
              <Button
                variant="ghost"
                size="icon"
                className="md:hidden"
                onClick={handleBack}
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <div>
                <h3 className="font-medium">
                  {selectedConversation.other_user?.full_name || 'Unknown User'}
                </h3>
                {selectedConversation.other_user?.company_name && (
                  <p className="text-sm text-muted-foreground">
                    {selectedConversation.other_user.company_name}
                  </p>
                )}
                {selectedConversation.job && (
                  <p className="text-xs text-primary">
                    Re: {selectedConversation.job.title}
                  </p>
                )}
              </div>
            </div>

            {/* Messages */}
            <MessageList
              messages={messages}
              currentUserId={profile?.id || ''}
              loading={msgLoading}
            />

            {/* Input */}
            <MessageInput onSend={sendMessage} />
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-center p-4">
            <div>
              <MessageSquare className="h-12 w-12 text-muted-foreground/50 mx-auto mb-3" />
              <p className="text-muted-foreground">Select a conversation</p>
              <p className="text-sm text-muted-foreground/70 mt-1">
                Choose a conversation from the list to start messaging
              </p>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}
