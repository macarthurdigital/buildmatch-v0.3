import { useState, useRef, useEffect } from 'react';
import { MessageCircleQuestion, X, Send, Minimize2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { useSupportTickets, useSupportMessages } from '@/hooks/useSupportChat';
import { useAuth } from '@/hooks/useAuth';
import { format } from 'date-fns';

export function SupportChatWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [newMessage, setNewMessage] = useState('');
  const [newTicketSubject, setNewTicketSubject] = useState('');
  const [showNewTicketForm, setShowNewTicketForm] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { profile } = useAuth();
  
  const { tickets, loading: ticketsLoading, createTicket, getActiveTicket } = useSupportTickets();
  const activeTicket = getActiveTicket();
  const { messages, loading: messagesLoading, sendMessage } = useSupportMessages(activeTicket?.id || null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen && !isMinimized) {
      scrollToBottom();
    }
  }, [messages, isOpen, isMinimized]);

  const handleSendMessage = async () => {
    if (!newMessage.trim()) return;
    await sendMessage(newMessage);
    setNewMessage('');
  };

  const handleCreateTicket = async () => {
    if (!newTicketSubject.trim() || !newMessage.trim()) return;
    const ticketId = await createTicket(newTicketSubject, newMessage);
    if (ticketId) {
      setNewTicketSubject('');
      setNewMessage('');
      setShowNewTicketForm(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (activeTicket) {
        handleSendMessage();
      } else if (showNewTicketForm) {
        handleCreateTicket();
      }
    }
  };

  // Count unread admin messages
  const unreadCount = messages.filter(m => m.sender_type === 'admin' && !m.read_at).length;

  if (!profile) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50">
      {/* Chat Window */}
      {isOpen && !isMinimized && (
        <div className="mb-4 w-80 sm:w-96 bg-background border rounded-lg shadow-xl overflow-hidden">
          {/* Header */}
          <div className="bg-primary text-primary-foreground p-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageCircleQuestion className="h-5 w-5" />
              <span className="font-medium">Support Chat</span>
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-primary-foreground hover:bg-primary/80"
                onClick={() => setIsMinimized(true)}
              >
                <Minimize2 className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-primary-foreground hover:bg-primary/80"
                onClick={() => setIsOpen(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Content */}
          <div className="h-80">
            {ticketsLoading ? (
              <div className="flex items-center justify-center h-full">
                <p className="text-muted-foreground">Loading...</p>
              </div>
            ) : !activeTicket && !showNewTicketForm ? (
              <div className="flex flex-col items-center justify-center h-full p-4 text-center">
                <MessageCircleQuestion className="h-12 w-12 text-muted-foreground mb-4" />
                <h3 className="font-medium mb-2">Need Help?</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  Start a conversation with our support team. We're here to help!
                </p>
                <Button onClick={() => setShowNewTicketForm(true)}>
                  Start Conversation
                </Button>
                
                {tickets.length > 0 && (
                  <div className="mt-4 w-full">
                    <p className="text-xs text-muted-foreground mb-2">Previous conversations:</p>
                    <div className="space-y-1 max-h-24 overflow-y-auto">
                      {tickets.slice(0, 3).map((ticket) => (
                        <div key={ticket.id} className="text-xs p-2 bg-muted rounded flex justify-between items-center">
                          <span className="truncate flex-1">{ticket.subject}</span>
                          <Badge variant={ticket.status === 'resolved' ? 'secondary' : 'outline'} className="text-xs ml-2">
                            {ticket.status}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : showNewTicketForm && !activeTicket ? (
              <div className="p-4 space-y-3">
                <div>
                  <label className="text-sm font-medium mb-1 block">Subject</label>
                  <Input
                    placeholder="What do you need help with?"
                    value={newTicketSubject}
                    onChange={(e) => setNewTicketSubject(e.target.value)}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium mb-1 block">Message</label>
                  <Textarea
                    placeholder="Describe your issue..."
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    onKeyPress={handleKeyPress}
                    rows={4}
                  />
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" onClick={() => setShowNewTicketForm(false)} className="flex-1">
                    Cancel
                  </Button>
                  <Button 
                    onClick={handleCreateTicket} 
                    className="flex-1"
                    disabled={!newTicketSubject.trim() || !newMessage.trim()}
                  >
                    Send
                  </Button>
                </div>
              </div>
            ) : (
              <>
                {/* Ticket header */}
                {activeTicket && (
                  <div className="p-2 bg-muted border-b">
                    <p className="text-sm font-medium truncate">{activeTicket.subject}</p>
                    <Badge variant="outline" className="text-xs mt-1">{activeTicket.status}</Badge>
                  </div>
                )}
                
                {/* Messages */}
                <ScrollArea className="h-52 p-3">
                  {messagesLoading ? (
                    <div className="flex items-center justify-center h-full">
                      <p className="text-sm text-muted-foreground">Loading messages...</p>
                    </div>
                  ) : messages.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center">No messages yet</p>
                  ) : (
                    <div className="space-y-3">
                      {messages.map((message) => (
                        <div
                          key={message.id}
                          className={`flex ${message.sender_type === 'user' ? 'justify-end' : 'justify-start'}`}
                        >
                          <div
                            className={`max-w-[80%] rounded-lg px-3 py-2 ${
                              message.sender_type === 'user'
                                ? 'bg-primary text-primary-foreground'
                                : 'bg-muted'
                            }`}
                          >
                            <p className="text-sm whitespace-pre-wrap break-words">{message.content}</p>
                            <p className={`text-xs mt-1 ${
                              message.sender_type === 'user' ? 'text-primary-foreground/70' : 'text-muted-foreground'
                            }`}>
                              {format(new Date(message.created_at), 'HH:mm')}
                            </p>
                          </div>
                        </div>
                      ))}
                      <div ref={messagesEndRef} />
                    </div>
                  )}
                </ScrollArea>

                {/* Input */}
                {activeTicket && activeTicket.status !== 'closed' && activeTicket.status !== 'resolved' && (
                  <div className="p-2 border-t">
                    <div className="flex gap-2">
                      <Input
                        placeholder="Type a message..."
                        value={newMessage}
                        onChange={(e) => setNewMessage(e.target.value)}
                        onKeyPress={handleKeyPress}
                        className="flex-1"
                      />
                      <Button size="icon" onClick={handleSendMessage} disabled={!newMessage.trim()}>
                        <Send className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                )}

                {activeTicket && (activeTicket.status === 'closed' || activeTicket.status === 'resolved') && (
                  <div className="p-3 border-t bg-muted text-center">
                    <p className="text-sm text-muted-foreground mb-2">This conversation is {activeTicket.status}.</p>
                    <Button size="sm" variant="outline" onClick={() => setShowNewTicketForm(true)}>
                      Start New Conversation
                    </Button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Minimized state */}
      {isOpen && isMinimized && (
        <div 
          className="mb-4 w-64 bg-background border rounded-lg shadow-lg p-3 cursor-pointer hover:bg-muted/50 transition-colors"
          onClick={() => setIsMinimized(false)}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageCircleQuestion className="h-5 w-5 text-primary" />
              <span className="font-medium text-sm">Support Chat</span>
              {unreadCount > 0 && (
                <Badge variant="destructive" className="h-5 w-5 rounded-full p-0 flex items-center justify-center text-xs">
                  {unreadCount}
                </Badge>
              )}
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6"
              onClick={(e) => {
                e.stopPropagation();
                setIsOpen(false);
              }}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Toggle Button */}
      <Button
        size="lg"
        className="rounded-full h-14 w-14 shadow-lg relative"
        onClick={() => {
          setIsOpen(!isOpen);
          setIsMinimized(false);
        }}
      >
        {isOpen ? (
          <X className="h-6 w-6" />
        ) : (
          <>
            <MessageCircleQuestion className="h-6 w-6" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 h-5 w-5 bg-destructive text-destructive-foreground rounded-full text-xs flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </>
        )}
      </Button>
    </div>
  );
}
