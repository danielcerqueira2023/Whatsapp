import { Layout } from "@/components/layout";
import { useWhatsAppConnect, useWhatsAppDisconnect, useWhatsAppStatus } from "@/hooks/use-whatsapp";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Loader2, Smartphone, QrCode, Power, CheckCircle2, RefreshCw } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function ConnectionPage() {
  const { data: status, isLoading, refetch } = useWhatsAppStatus();
  const connectMutation = useWhatsAppConnect();
  const disconnectMutation = useWhatsAppDisconnect();
  const { toast } = useToast();

  const handleConnect = () => {
    connectMutation.mutate(undefined, {
      onError: (err) => toast({ title: "Erro", description: err.message, variant: "destructive" })
    });
  };

  const handleDisconnect = () => {
    if (confirm("Tem certeza que deseja desconectar? O bot vai parar de responder.")) {
      disconnectMutation.mutate(undefined, {
        onSuccess: () => toast({ title: "Desconectado", description: "Sessão encerrada com sucesso." }),
        onError: (err) => toast({ title: "Erro", description: err.message, variant: "destructive" })
      });
    }
  };

  return (
    <Layout>
      <div className="max-w-3xl mx-auto space-y-8">
        <div className="text-center space-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Conexão WhatsApp</h1>
          <p className="text-slate-500 text-sm sm:text-base">Gerencie a conexão do seu número com o bot.</p>
        </div>

        <Card className="border-0 shadow-xl shadow-slate-200/50 rounded-3xl overflow-hidden bg-white">
          <CardContent className="p-8 md:p-12 flex flex-col items-center justify-center min-h-[400px]">
            {isLoading ? (
              <div className="flex flex-col items-center gap-4">
                <Loader2 className="w-12 h-12 text-primary animate-spin" />
                <p className="text-slate-500 font-medium">Verificando status...</p>
              </div>
            ) : status?.status === 'connected' ? (
              <div className="text-center space-y-6 animate-in zoom-in duration-300">
                <div className="w-24 h-24 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
                  <CheckCircle2 className="w-12 h-12 text-green-600" />
                </div>
                <div>
                  <h2 className="text-2xl font-bold text-slate-900">Conectado com Sucesso</h2>
                  <p className="text-slate-500 mt-2">O bot está ativo e respondendo mensagens.</p>
                </div>
                <Button 
                  onClick={handleDisconnect}
                  variant="destructive" 
                  className="rounded-xl h-12 px-8 shadow-lg shadow-red-500/20"
                  disabled={disconnectMutation.isPending}
                >
                  {disconnectMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Power className="w-4 h-4 mr-2" />}
                  Desconectar Sessão
                </Button>
              </div>
            ) : status?.qrCode ? (
              <div className="text-center space-y-6 animate-in fade-in duration-500">
                <div className="bg-white p-4 rounded-2xl shadow-lg border border-slate-100 inline-block">
                  <img 
                    src={status.qrCode} 
                    alt="QR Code WhatsApp" 
                    className="w-64 h-64"
                    data-testid="img-qrcode"
                  />
                </div>
                <div className="max-w-xs mx-auto">
                   <h2 className="text-xl font-bold text-slate-900 mb-2">Escaneie o QR Code</h2>
                   <p className="text-slate-500 text-sm">Abra o WhatsApp no seu celular {'>'} Menu {'>'} Aparelhos Conectados {'>'} Conectar Aparelho.</p>
                </div>
                <div className="flex justify-center gap-2 text-sm text-amber-600 bg-amber-50 py-2 px-4 rounded-full mx-auto w-fit">
                  <Loader2 className="w-4 h-4 animate-spin" /> Aguardando leitura...
                </div>
                <div className="flex gap-3">
                  <Button 
                    onClick={handleConnect}
                    variant="outline"
                    className="rounded-xl h-10 px-6"
                    disabled={connectMutation.isPending}
                    data-testid="button-regenerate-qr"
                  >
                    {connectMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <RefreshCw className="w-4 h-4 mr-2" />}
                    Gerar Novo QR Code
                  </Button>
                  <Button 
                    onClick={handleDisconnect}
                    variant="destructive"
                    className="rounded-xl h-10 px-6"
                    disabled={disconnectMutation.isPending}
                    data-testid="button-cancel-qr"
                  >
                    {disconnectMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Power className="w-4 h-4 mr-2" />}
                    Cancelar
                  </Button>
                </div>
              </div>
            ) : (
              <div className="text-center space-y-6">
                <div className="w-24 h-24 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-6">
                  <Smartphone className="w-10 h-10 text-slate-400" />
                </div>
                <div>
                  <h2 className="text-2xl font-bold text-slate-900">Desconectado</h2>
                  <p className="text-slate-500 mt-2">Inicie uma nova sessão para gerar o QR Code.</p>
                </div>
                <Button 
                  onClick={handleConnect}
                  className="rounded-xl h-12 px-8 text-base bg-primary hover:bg-primary/90 shadow-lg shadow-primary/25"
                  disabled={connectMutation.isPending}
                >
                  {connectMutation.isPending ? <Loader2 className="w-5 h-5 animate-spin mr-2" /> : <QrCode className="w-5 h-5 mr-2" />}
                  Gerar QR Code
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
