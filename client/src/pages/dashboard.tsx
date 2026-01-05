import { Layout } from "@/components/layout";
import { useDashboardStats, useCustomerSegments } from "@/hooks/use-dashboard";
import { useWhatsAppStatus } from "@/hooks/use-whatsapp";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { 
  MessageSquare, 
  Users, 
  AlertCircle, 
  Smartphone, 
  Loader2, 
  CheckCircle2,
  UserPlus,
  UserCheck,
  UserX,
  ChevronDown,
  ChevronUp,
  Send,
  X,
  Megaphone
} from "lucide-react";
import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface ContactWithLastMessage {
  id: number;
  userId: number;
  remoteJid: string;
  name: string | null;
  phone: string | null;
  profilePhoto: string | null;
  createdAt: string | null;
  lastMessageAt: string | null;
  conversationId: number;
}

interface MassCampaign {
  id: number;
  userId: number;
  segment: string;
  message: string;
  status: string;
  totalContacts: number;
  sentCount: number;
  failedCount: number;
  createdAt: string;
}

function formatPhoneBrazilian(phone: string | null): string {
  if (!phone) return "";
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 13 && digits.startsWith("55")) {
    const ddd = digits.slice(2, 4);
    const rest = digits.slice(4);
    if (rest.length === 9) {
      return `(${ddd}) ${rest.slice(0, 5)}-${rest.slice(5)}`;
    }
  }
  if (digits.length === 11) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  }
  return phone;
}

function ContactCard({ contact }: { contact: ContactWithLastMessage }) {
  const [, navigate] = useLocation();
  const displayName = contact.name || formatPhoneBrazilian(contact.phone) || contact.remoteJid.split("@")[0];
  const initial = displayName[0]?.toUpperCase() || "?";
  
  const handleClick = () => {
    navigate(`/conversations?id=${contact.conversationId}`);
  };
  
  return (
    <div 
      className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-700/50 transition-colors cursor-pointer"
      onClick={handleClick}
      data-testid={`contact-card-${contact.id}`}
    >
      <Avatar className="h-10 w-10">
        {contact.profilePhoto ? (
          <AvatarImage src={contact.profilePhoto} alt={displayName} />
        ) : null}
        <AvatarFallback className="bg-primary/10 text-primary font-semibold">
          {initial}
        </AvatarFallback>
      </Avatar>
      <div className="flex-1 min-w-0">
        <p className="font-medium text-slate-900 dark:text-slate-100 truncate">{displayName}</p>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {contact.lastMessageAt 
            ? `Última msg: ${formatDistanceToNow(new Date(contact.lastMessageAt), { addSuffix: true, locale: ptBR })}`
            : "Sem mensagens"}
        </p>
      </div>
      <MessageSquare className="w-4 h-4 text-primary" />
    </div>
  );
}

function CustomerSegmentCard({ 
  title, 
  description,
  icon: Icon, 
  iconColor, 
  contacts, 
  isLoading,
  segment,
  onMassMessage
}: { 
  title: string;
  description: string;
  icon: any;
  iconColor: string;
  contacts: ContactWithLastMessage[];
  isLoading: boolean;
  segment: 'active' | 'new' | 'inactive';
  onMassMessage: (segment: 'active' | 'new' | 'inactive') => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const displayContacts = expanded ? contacts : contacts.slice(0, 3);
  
  return (
    <Card className="border border-slate-200 dark:border-slate-700 shadow-sm rounded-2xl">
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${iconColor}`}>
            <Icon className="w-5 h-5 text-white" />
          </div>
          <div>
            <CardTitle className="text-base font-semibold text-slate-900 dark:text-slate-100">{title}</CardTitle>
            <p className="text-xs text-slate-500 dark:text-slate-400">{description}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="text-lg font-bold" data-testid={`badge-${title.toLowerCase().replace(/\s/g, "-")}`}>
            {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : contacts.length}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="pt-4">
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-16 bg-slate-100 dark:bg-slate-700 animate-pulse rounded-xl" />
            ))}
          </div>
        ) : contacts.length === 0 ? (
          <div className="text-center py-6 text-slate-400">
            <Icon className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p className="text-sm">Nenhum cliente nesta categoria</p>
          </div>
        ) : (
          <>
            <div className="space-y-2">
              {displayContacts.map((contact) => (
                <ContactCard key={contact.id} contact={contact} />
              ))}
            </div>
            {contacts.length > 3 && (
              <Button
                variant="ghost"
                className="w-full mt-3 text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
                onClick={() => setExpanded(!expanded)}
                data-testid={`button-expand-${title.toLowerCase().replace(/\s/g, "-")}`}
              >
                {expanded ? (
                  <>
                    <ChevronUp className="w-4 h-4 mr-2" />
                    Mostrar menos
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-4 h-4 mr-2" />
                    Ver todos ({contacts.length - 3} mais)
                  </>
                )}
              </Button>
            )}
            <Button
              variant="outline"
              className="w-full mt-3 gap-2"
              onClick={() => onMassMessage(segment)}
              disabled={contacts.length === 0}
              data-testid={`button-mass-message-${segment}`}
            >
              <Megaphone className="w-4 h-4" />
              Disparo em Massa ({contacts.length})
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function MassMessageModal({ 
  segment, 
  contactCount,
  onClose 
}: { 
  segment: 'active' | 'new' | 'inactive';
  contactCount: number;
  onClose: () => void;
}) {
  const [message, setMessage] = useState("");
  const { toast } = useToast();

  const segmentLabels: Record<string, string> = {
    active: "Clientes Ativos",
    new: "Clientes Novos",
    inactive: "Clientes Inativos"
  };

  const createCampaign = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/mass-campaigns", { segment, message });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/mass-campaigns"] });
      toast({
        title: "Disparo iniciado",
        description: `Enviando mensagem para ${contactCount} contatos...`,
      });
      onClose();
    },
    onError: (error: any) => {
      toast({
        title: "Erro",
        description: error.message || "Falha ao iniciar disparo",
        variant: "destructive",
      });
    },
  });

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-lg">
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-primary/80 flex items-center justify-center">
              <Megaphone className="w-5 h-5 text-white" />
            </div>
            <div>
              <CardTitle className="text-lg">Disparo em Massa</CardTitle>
              <p className="text-sm text-slate-500">{segmentLabels[segment]}</p>
            </div>
          </div>
          <Button size="icon" variant="ghost" onClick={onClose}>
            <X className="w-4 h-4" />
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="bg-slate-50 dark:bg-slate-800 p-3 rounded-xl">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Esta mensagem será enviada para <strong className="text-slate-900 dark:text-slate-100">{contactCount} contatos</strong> da categoria {segmentLabels[segment]}.
            </p>
          </div>
          
          <div>
            <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2 block">
              Mensagem
            </label>
            <Textarea
              placeholder="Digite sua mensagem aqui..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="min-h-32 resize-none"
              data-testid="textarea-mass-message"
            />
            <p className="text-xs text-slate-400 mt-1">{message.length} caracteres</p>
          </div>

          <div className="flex gap-3">
            <Button variant="outline" className="flex-1" onClick={onClose}>
              Cancelar
            </Button>
            <Button 
              className="flex-1 gap-2" 
              onClick={() => createCampaign.mutate()}
              disabled={!message.trim() || createCampaign.isPending}
              data-testid="button-send-mass-message"
            >
              {createCampaign.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              Enviar para Todos
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function CampaignProgress({ campaign }: { campaign: MassCampaign }) {
  const progress = campaign.totalContacts > 0 
    ? ((campaign.sentCount + campaign.failedCount) / campaign.totalContacts) * 100 
    : 0;
  const { toast } = useToast();

  const segmentLabels: Record<string, string> = {
    active: "Ativos",
    new: "Novos",
    inactive: "Inativos"
  };

  const cancelCampaign = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/mass-campaigns/${campaign.id}/cancel`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/mass-campaigns"] });
      toast({ title: "Campanha cancelada" });
    },
  });

  return (
    <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-xl space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Badge variant={campaign.status === 'running' ? 'default' : 'secondary'}>
            {segmentLabels[campaign.segment]}
          </Badge>
          {campaign.status === 'running' && (
            <Badge variant="outline" className="text-green-600 border-green-300">
              <Loader2 className="w-3 h-3 animate-spin mr-1" />
              Em andamento
            </Badge>
          )}
          {campaign.status === 'completed' && (
            <Badge variant="outline" className="text-blue-600 border-blue-300">
              <CheckCircle2 className="w-3 h-3 mr-1" />
              Concluído
            </Badge>
          )}
          {campaign.status === 'cancelled' && (
            <Badge variant="outline" className="text-orange-600 border-orange-300">
              Cancelado
            </Badge>
          )}
        </div>
        {campaign.status === 'running' && (
          <Button 
            size="sm" 
            variant="ghost" 
            onClick={() => cancelCampaign.mutate()}
            disabled={cancelCampaign.isPending}
          >
            <X className="w-4 h-4" />
          </Button>
        )}
      </div>
      
      <p className="text-sm text-slate-600 dark:text-slate-400 line-clamp-2">
        {campaign.message}
      </p>
      
      <div className="space-y-1">
        <Progress value={progress} className="h-2" />
        <div className="flex justify-between text-xs text-slate-500">
          <span>Enviados: {campaign.sentCount}/{campaign.totalContacts}</span>
          {campaign.failedCount > 0 && (
            <span className="text-red-500">Falhas: {campaign.failedCount}</span>
          )}
        </div>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { data: stats, isLoading: statsLoading } = useDashboardStats();
  const { data: segments, isLoading: segmentsLoading } = useCustomerSegments();
  const { data: waStatus, isLoading: waLoading } = useWhatsAppStatus();
  const [massMessageSegment, setMassMessageSegment] = useState<'active' | 'new' | 'inactive' | null>(null);

  const { data: campaigns } = useQuery<MassCampaign[]>({
    queryKey: ["/api/mass-campaigns"],
    refetchInterval: 3000,
  });

  const runningCampaigns = campaigns?.filter(c => c.status === 'running') || [];
  const recentCampaigns = campaigns?.slice(0, 5) || [];

  const getContactCount = (segment: 'active' | 'new' | 'inactive') => {
    if (!segments) return 0;
    if (segment === 'active') return segments.active?.length || 0;
    if (segment === 'new') return segments.new?.length || 0;
    if (segment === 'inactive') return segments.inactive?.length || 0;
    return 0;
  };

  return (
    <Layout>
      <div className="flex flex-col gap-8">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">Dashboard</h1>
            <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm sm:text-base">Visão geral do seu atendimento automático.</p>
          </div>
          <Link href="/connection">
             <Button variant="outline" className="gap-2 rounded-xl h-10 border-slate-200 dark:border-slate-700 w-full sm:w-auto" data-testid="button-manage-connection">
               <Smartphone className="w-4 h-4" />
               Gerenciar Conexão
             </Button>
          </Link>
        </div>

        {/* WhatsApp Status Banner */}
        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shadow-lg ${
              waStatus?.status === 'connected' 
                ? 'bg-gradient-to-br from-green-400 to-green-600 shadow-green-200' 
                : 'bg-gradient-to-br from-slate-400 to-slate-600 shadow-slate-200'
            }`}>
              <Smartphone className="w-7 h-7 text-white" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 dark:text-slate-100 text-lg">Status do WhatsApp</h3>
              <div className="flex items-center gap-2">
                {waLoading ? (
                  <span className="text-slate-500"><Loader2 className="w-4 h-4 animate-spin inline mr-1" /> Verificando...</span>
                ) : waStatus?.status === 'connected' ? (
                  <span className="text-green-600 font-medium flex items-center gap-1" data-testid="status-whatsapp-connected"><CheckCircle2 className="w-4 h-4" /> Conectado</span>
                ) : (
                  <span className="text-amber-600 font-medium" data-testid="status-whatsapp-disconnected">Desconectado</span>
                )}
              </div>
            </div>
          </div>
          <Link href="/connection">
            <Button className="gap-2 rounded-xl shadow-lg shadow-primary/25" data-testid="button-connect-whatsapp">
              <Smartphone className="w-4 h-4" />
              {waStatus?.status === 'connected' ? 'Ver Conexão' : 'Conectar WhatsApp'}
            </Button>
          </Link>
        </div>

        {/* Running Campaigns */}
        {runningCampaigns.length > 0 && (
          <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
            <h3 className="font-bold text-slate-900 dark:text-slate-100 mb-4 flex items-center gap-2">
              <Megaphone className="w-5 h-5 text-primary" />
              Disparos em Andamento
            </h3>
            <div className="space-y-3">
              {runningCampaigns.map((campaign) => (
                <CampaignProgress key={campaign.id} campaign={campaign} />
              ))}
            </div>
          </div>
        )}

        {/* Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          <Card className="border border-slate-200 dark:border-slate-700 shadow-sm rounded-2xl hover:shadow-md transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-slate-500 dark:text-slate-400">Conversas Ativas</CardTitle>
              <Users className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              {statsLoading ? (
                <div className="h-8 w-24 bg-slate-100 dark:bg-slate-700 animate-pulse rounded" />
              ) : (
                <>
                  <div className="text-3xl font-bold text-slate-900 dark:text-slate-100" data-testid="text-active-chats">{stats?.activeChats || 0}</div>
                  <p className="text-xs text-slate-400 mt-1">Contatos em atendimento</p>
                </>
              )}
            </CardContent>
          </Card>

          <Card className="border border-slate-200 dark:border-slate-700 shadow-sm rounded-2xl hover:shadow-md transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-slate-500 dark:text-slate-400">Total de Mensagens</CardTitle>
              <MessageSquare className="h-4 w-4 text-green-600" />
            </CardHeader>
            <CardContent>
              {statsLoading ? (
                <div className="h-8 w-24 bg-slate-100 dark:bg-slate-700 animate-pulse rounded" />
              ) : (
                <>
                  <div className="text-3xl font-bold text-slate-900 dark:text-slate-100" data-testid="text-total-messages">{stats?.totalMessages || 0}</div>
                  <p className="text-xs text-slate-400 mt-1">Processadas pelo sistema</p>
                </>
              )}
            </CardContent>
          </Card>

          <Card className="border border-slate-200 dark:border-slate-700 shadow-sm rounded-2xl hover:shadow-md transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-slate-500 dark:text-slate-400">Intervenções Humanas</CardTitle>
              <AlertCircle className="h-4 w-4 text-orange-500" />
            </CardHeader>
            <CardContent>
              {statsLoading ? (
                <div className="h-8 w-24 bg-slate-100 dark:bg-slate-700 animate-pulse rounded" />
              ) : (
                <>
                  <div className="text-3xl font-bold text-slate-900 dark:text-slate-100" data-testid="text-ai-paused">{stats?.aiPaused || 0}</div>
                  <p className="text-xs text-slate-400 mt-1">Chats pausados para humano</p>
                </>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Customer Segments */}
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mb-4">Segmentação de Clientes</h2>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <CustomerSegmentCard
              title="Clientes Ativos"
              description="Compraram nos últimos 30 dias"
              icon={UserCheck}
              iconColor="bg-gradient-to-br from-green-400 to-green-600"
              contacts={segments?.active || []}
              isLoading={segmentsLoading}
              segment="active"
              onMassMessage={setMassMessageSegment}
            />
            <CustomerSegmentCard
              title="Clientes Novos"
              description="Primeira compra nos últimos 7 dias"
              icon={UserPlus}
              iconColor="bg-gradient-to-br from-blue-400 to-blue-600"
              contacts={segments?.new || []}
              isLoading={segmentsLoading}
              segment="new"
              onMassMessage={setMassMessageSegment}
            />
            <CustomerSegmentCard
              title="Clientes Inativos"
              description="Sem compras há mais de 30 dias"
              icon={UserX}
              iconColor="bg-gradient-to-br from-slate-400 to-slate-600"
              contacts={segments?.inactive || []}
              isLoading={segmentsLoading}
              segment="inactive"
              onMassMessage={setMassMessageSegment}
            />
          </div>
        </div>

        {/* Recent Campaigns */}
        {recentCampaigns.length > 0 && (
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mb-4">Histórico de Disparos</h2>
            <div className="space-y-3">
              {recentCampaigns.map((campaign) => (
                <CampaignProgress key={campaign.id} campaign={campaign} />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Mass Message Modal */}
      {massMessageSegment && (
        <MassMessageModal
          segment={massMessageSegment}
          contactCount={getContactCount(massMessageSegment)}
          onClose={() => setMassMessageSegment(null)}
        />
      )}
    </Layout>
  );
}
