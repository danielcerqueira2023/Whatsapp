import { useState, useEffect, useRef } from "react";
import { Layout } from "@/components/layout";
import { useConversations, useConversation, useMessages, useSendMessage, useMarkAsRead } from "@/hooks/use-conversations";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Send, PauseCircle, Bot, User, Loader2, Search, RefreshCw, ArrowLeft, Paperclip } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useSearch } from "wouter";

export default function ConversationsPage() {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const { data: conversations, isLoading: loadingList } = useConversations();
  const { toast } = useToast();
  const searchString = useSearch();
  
  // Auto-select conversation from URL query parameter
  useEffect(() => {
    const params = new URLSearchParams(searchString);
    const idParam = params.get("id");
    if (idParam) {
      const id = parseInt(idParam, 10);
      if (!isNaN(id)) {
        setSelectedId(id);
      }
    }
  }, [searchString]);
  
  const refreshPhotos = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/contacts/refresh-photos");
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/conversations"] });
      toast({
        title: "Fotos atualizadas",
        description: `${data.updated} foto(s) de perfil atualizada(s)`,
      });
    },
    onError: () => {
      toast({
        title: "Erro",
        description: "Conecte o WhatsApp primeiro para atualizar as fotos",
        variant: "destructive",
      });
    },
  });
  
  return (
    <Layout>
      <div className="h-[calc(100vh-140px)] md:h-[calc(100vh-120px)] flex rounded-2xl overflow-hidden border border-slate-200 shadow-xl bg-white dark:bg-slate-900 dark:border-slate-700 relative">
        {/* Sidebar List - Hidden on mobile when conversation is selected */}
        <div className={cn(
          "w-full md:w-80 bg-slate-50 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700 flex-col",
          selectedId ? "hidden md:flex" : "flex"
        )}>
          <div className="p-4 border-b border-slate-200 dark:border-slate-700">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">Conversas</h2>
              <Button
                size="icon"
                variant="ghost"
                onClick={() => refreshPhotos.mutate()}
                disabled={refreshPhotos.isPending}
                title="Atualizar fotos de perfil"
                data-testid="button-refresh-photos"
              >
                <RefreshCw className={cn("w-4 h-4", refreshPhotos.isPending && "animate-spin")} />
              </Button>
            </div>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input placeholder="Buscar contato..." className="pl-9 h-10 rounded-xl bg-white dark:bg-slate-700 border-slate-200 dark:border-slate-600" />
            </div>
          </div>
          
          <ScrollArea className="flex-1">
            <div className="flex flex-col divide-y divide-slate-100">
              {loadingList ? (
                <div className="p-8 flex justify-center"><Loader2 className="animate-spin text-slate-400" /></div>
              ) : conversations?.length === 0 ? (
                <div className="p-8 text-center text-slate-500">Nenhuma conversa encontrada.</div>
              ) : (
                conversations?.map((conv) => (
                  <button
                    key={conv.id}
                    onClick={() => setSelectedId(conv.id)}
                    className={cn(
                      "flex items-start gap-3 p-4 text-left transition-colors hover:bg-slate-100/50 dark:hover:bg-slate-700/50 active:bg-slate-200/50 dark:active:bg-slate-600/50 cursor-pointer touch-manipulation",
                      selectedId === conv.id && "bg-primary/5 hover:bg-primary/5 border-r-4 border-primary"
                    )}
                    data-testid={`button-conversation-${conv.id}`}
                  >
                    <div className="relative">
                      {conv.contact.profilePhoto ? (
                        <img 
                          src={conv.contact.profilePhoto} 
                          alt={conv.contact.name || ""} 
                          className="w-10 h-10 rounded-full object-cover shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center text-slate-600 font-bold shrink-0">
                          {conv.contact.name?.[0] || conv.contact.phone?.slice(-1)}
                        </div>
                      )}
                      {(conv.unreadCount ?? 0) > 0 && (
                        <Badge 
                          className="absolute -top-1 -right-1 h-5 min-w-5 flex items-center justify-center p-0 text-xs bg-green-500 hover:bg-green-500"
                          data-testid={`badge-unread-${conv.id}`}
                        >
                          {conv.unreadCount}
                        </Badge>
                      )}
                    </div>
                    <div className="flex-1 overflow-hidden">
                      <div className="flex justify-between items-baseline gap-2 mb-1">
                        <span className={cn(
                          "truncate",
                          (conv.unreadCount ?? 0) > 0 ? "font-bold text-slate-900" : "font-semibold text-slate-900"
                        )}>
                          {conv.contact.name || conv.contact.phone}
                        </span>
                        {conv.lastMessageAt && (
                          <span className={cn(
                            "text-[10px] shrink-0",
                            (conv.unreadCount ?? 0) > 0 ? "text-green-600 font-medium" : "text-slate-400"
                          )}>
                            {format(new Date(conv.lastMessageAt), "HH:mm")}
                          </span>
                        )}
                      </div>
                      <p className={cn(
                        "text-sm truncate h-5",
                        (conv.unreadCount ?? 0) > 0 ? "text-slate-700 font-medium" : "text-slate-500"
                      )}>
                        {conv.lastMessage?.content || "Nova conversa"}
                      </p>
                    </div>
                  </button>
                ))
              )}
            </div>
          </ScrollArea>
        </div>

        {/* Chat Window - Full width on mobile when selected */}
        <div className={cn(
          "flex-1 flex-col bg-white dark:bg-slate-900 min-h-0",
          selectedId ? "flex w-full absolute md:relative md:w-auto inset-0 z-10 md:z-auto" : "hidden md:flex"
        )}>
          {selectedId ? (
            <ChatWindow conversationId={selectedId} onBack={() => setSelectedId(null)} />
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-slate-400 p-8 text-center">
              <div className="w-20 h-20 bg-slate-50 dark:bg-slate-800 rounded-full flex items-center justify-center mb-6">
                <MessageSquare className="w-10 h-10 text-slate-300" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100 mb-2">Selecione uma conversa</h3>
              <p className="max-w-xs">Escolha um contato à esquerda para visualizar o histórico e interagir.</p>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}

import { MessageSquare } from "lucide-react";

function ChatWindow({ conversationId, onBack }: { conversationId: number; onBack: () => void }) {
  const { data: conversation } = useConversation(conversationId);
  const { data: messages } = useMessages(conversationId);
  const sendMessage = useSendMessage(conversationId);
  const markAsRead = useMarkAsRead(conversationId);
  const { toast } = useToast();
  
  const [input, setInput] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const hasMarkedAsRead = useRef(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const sendFile = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(`/api/conversations/${conversationId}/send-file`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("wa_saas_token")}`,
        },
        body: formData,
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Erro ao enviar arquivo");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/conversations", conversationId, "messages"] });
      queryClient.invalidateQueries({ queryKey: ["/api/conversations"] });
      toast({ title: "Arquivo enviado com sucesso" });
    },
    onError: (error: any) => {
      toast({ title: error.message || "Erro ao enviar arquivo", variant: "destructive" });
    },
  });

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    if (file.size > 16 * 1024 * 1024) {
      toast({ title: "Arquivo muito grande (max 16MB)", variant: "destructive" });
      return;
    }
    
    sendFile.mutate(file);
    e.target.value = ""; // Reset input
  };

  useEffect(() => {
    hasMarkedAsRead.current = false;
  }, [conversationId]);

  useEffect(() => {
    if (!hasMarkedAsRead.current && messages && messages.length > 0) {
      hasMarkedAsRead.current = true;
      markAsRead.mutate();
    }
  }, [conversationId, messages]);

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    sendMessage.mutate({ content: input });
    setInput("");
  };

  return (
    <>
      {/* Header */}
      <div className="p-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 bg-white dark:bg-slate-900 z-10 shadow-sm">
        <div className="flex items-center gap-3">
          {/* Back button - visible only on mobile */}
          <Button
            size="icon"
            variant="ghost"
            onClick={onBack}
            className="md:hidden shrink-0"
            data-testid="button-back"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          {conversation?.contact?.profilePhoto ? (
            <img 
              src={conversation.contact.profilePhoto} 
              alt={conversation.contact.name || ""} 
              className="w-10 h-10 rounded-full object-cover shadow-md"
            />
          ) : (
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-purple-600 text-white flex items-center justify-center font-bold shadow-md shadow-primary/20">
              {conversation?.contact?.name?.[0] || "#"}
            </div>
          )}
          <div className="min-w-0">
            <h3 className="font-bold text-slate-900 dark:text-slate-100 truncate">{conversation?.contact?.name || conversation?.contact?.phone}</h3>
            <div className="flex items-center gap-2 text-xs flex-wrap">
              <span className="text-slate-600 dark:text-slate-400 font-medium" data-testid="text-phone-number">
                {(() => {
                  const phone = conversation?.contact?.phone;
                  if (!phone) return "Sem número";
                  // Format: (55) 17 9974-2830
                  if (phone.length === 12) {
                    // 551799742830 -> (55) 17 9974-2830
                    return `(${phone.slice(0,2)}) ${phone.slice(2,4)} ${phone.slice(4,8)}-${phone.slice(8)}`;
                  } else if (phone.length === 13) {
                    // 5517997428300 -> (55) 17 99742-8300
                    return `(${phone.slice(0,2)}) ${phone.slice(2,4)} ${phone.slice(4,9)}-${phone.slice(9)}`;
                  }
                  return phone;
                })()}
              </span>
              <span className="text-slate-300 dark:text-slate-600 hidden sm:inline">|</span>
              {conversation?.aiPaused ? (
                <span className="text-amber-500 hidden sm:flex items-center gap-1 font-medium"><PauseCircle className="w-3 h-3" /> IA Pausada</span>
              ) : (
                <span className="text-green-600 hidden sm:flex items-center gap-1 font-medium"><Bot className="w-3 h-3" /> IA Ativa</span>
              )}
            </div>
          </div>
        </div>

        {conversation?.aiPaused && conversation?.aiPausedUntil && (
          <div className="text-xs text-amber-600 bg-amber-50 dark:bg-amber-900/30 dark:text-amber-400 px-3 py-1.5 rounded-full hidden sm:flex items-center gap-1.5 shrink-0" data-testid="status-ai-paused">
            <PauseCircle className="w-3.5 h-3.5" />
            <span>Retoma às {format(new Date(conversation.aiPausedUntil), "HH:mm", { locale: ptBR })}</span>
          </div>
        )}
      </div>

      {/* Messages */}
      <div 
        ref={messagesContainerRef}
        className="flex-1 overflow-y-auto p-4 bg-slate-50/50 dark:bg-slate-800/50"
        style={{ display: "flex", flexDirection: "column" }}
      >
        <div className="flex-1" />
        <div className="space-y-3 flex flex-col">
          {messages?.map((msg) => (
            <div 
              key={msg.id} 
              className={cn(
                "flex max-w-[80%] gap-2",
                msg.sender === 'client' ? "self-start" : "self-end flex-row-reverse"
              )}
              data-testid={`message-${msg.id}`}
            >
              <div className={cn(
                "w-7 h-7 rounded-full flex items-center justify-center shrink-0 shadow-sm",
                msg.sender === 'human' ? "bg-primary text-white" : 
                msg.sender === 'ai' ? "bg-purple-600 text-white" : "bg-slate-200 text-slate-600"
              )}>
                {msg.sender === 'human' ? <User className="w-3.5 h-3.5" /> : 
                 msg.sender === 'ai' ? <Bot className="w-3.5 h-3.5" /> : 
                 <span className="text-[10px] font-bold">{conversation?.contact?.name?.[0]}</span>}
              </div>
              
              <div className={cn(
                "px-3 py-2 rounded-2xl shadow-sm text-sm leading-relaxed",
                msg.sender === 'human' 
                  ? "bg-primary text-white rounded-tr-sm" 
                  : msg.sender === 'ai' 
                    ? "bg-purple-100 dark:bg-purple-900/50 text-slate-800 dark:text-slate-200 rounded-tr-sm"
                    : "bg-white dark:bg-slate-700 border border-slate-100 dark:border-slate-600 text-slate-800 dark:text-slate-200 rounded-tl-sm"
              )}>
                 {msg.sender === 'ai' && <div className="text-[10px] font-bold text-purple-600 mb-0.5 uppercase tracking-wider flex items-center gap-1"><Bot className="w-3 h-3" /> IA</div>}
                 <span className="whitespace-pre-wrap">{msg.content}</span>
                 <div className={cn(
                   "text-[10px] mt-1 text-right opacity-70",
                   msg.sender === 'human' ? "text-white" : msg.sender === 'ai' ? "text-purple-600" : "text-slate-400"
                 )}>
                   {format(new Date(msg.createdAt || Date.now()), "HH:mm")}
                 </div>
              </div>
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Input */}
      <div className="p-3 sm:p-4 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-700">
        <form onSubmit={handleSend} className="flex gap-2 sm:gap-3">
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileSelect}
            className="hidden"
            accept=".pdf,application/pdf,image/*,.doc,.docx,.xls,.xlsx,.txt"
            data-testid="input-file-upload"
          />
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="h-11 w-11 sm:h-12 sm:w-12 rounded-xl shrink-0"
            onClick={() => fileInputRef.current?.click()}
            disabled={sendFile.isPending}
            title="Enviar arquivo"
            data-testid="button-attach-file"
          >
            {sendFile.isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : <Paperclip className="w-5 h-5" />}
          </Button>
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Digite sua mensagem..."
            className="flex-1 h-11 sm:h-12 rounded-xl border-slate-200 dark:border-slate-600 dark:bg-slate-800 focus-visible:ring-primary"
            disabled={sendMessage.isPending}
          />
          <Button 
            type="submit" 
            size="icon" 
            className="h-11 w-11 sm:h-12 sm:w-12 rounded-xl bg-primary hover:bg-primary/90 shadow-lg shadow-primary/25"
            disabled={!input.trim() || sendMessage.isPending}
            data-testid="button-send-message"
          >
            {sendMessage.isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
          </Button>
        </form>
      </div>
    </>
  );
}
