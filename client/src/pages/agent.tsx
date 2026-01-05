import { useState, useEffect, useRef, useCallback } from "react";
import { Layout } from "@/components/layout";
import { useUser, useUpdateUser } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Bot, Save, Loader2, Sparkles, Check, Clock, MessageSquareOff, Upload, FileText, Trash2, UtensilsCrossed } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@shared/routes";

export default function AgentPage() {
  const { data: user } = useUser();
  const updateUser = useUpdateUser();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploadingMenu, setIsUploadingMenu] = useState(false);

  const [prompt, setPrompt] = useState("");
  const [bio, setBio] = useState("");
  const [name, setName] = useState("");
  const [autoResponseEnabled, setAutoResponseEnabled] = useState(false);
  const [autoResponseMessage, setAutoResponseMessage] = useState("");
  const [autoResponseStartTime, setAutoResponseStartTime] = useState("01:00");
  const [autoResponseEndTime, setAutoResponseEndTime] = useState("18:30");
  const [isSaved, setIsSaved] = useState(true);
  const [isInitialized, setIsInitialized] = useState(false);
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (user && !isInitialized) {
      setPrompt(user.aiPrompt || "");
      setBio(user.aiBio || "");
      setName(user.name || "");
      setAutoResponseEnabled(user.autoResponseEnabled || false);
      setAutoResponseMessage(user.autoResponseMessage || "Nosso horário de atendimento é de Segunda a Segunda a partir das 18:30. Deixe sua mensagem que responderemos assim que possível.");
      setAutoResponseStartTime(user.autoResponseStartTime || "01:00");
      setAutoResponseEndTime(user.autoResponseEndTime || "18:30");
      setIsInitialized(true);
    }
  }, [user, isInitialized]);

  const autoSave = useCallback(async (data: {
    aiPrompt: string;
    aiBio: string;
    name: string;
    autoResponseEnabled: boolean;
    autoResponseMessage: string;
    autoResponseStartTime: string;
    autoResponseEndTime: string;
  }) => {
    try {
      await updateUser.mutateAsync(data);
      setIsSaved(true);
    } catch (err: any) {
      toast({ title: "Erro ao salvar", description: err.message, variant: "destructive" });
    }
  }, [updateUser, toast]);

  const triggerAutoSave = useCallback((updatedData: Partial<{
    prompt: string;
    bio: string;
    name: string;
    autoResponseEnabled: boolean;
    autoResponseMessage: string;
    autoResponseStartTime: string;
    autoResponseEndTime: string;
  }>) => {
    setIsSaved(false);

    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    saveTimeoutRef.current = setTimeout(() => {
      autoSave({
        aiPrompt: updatedData.prompt ?? prompt,
        aiBio: updatedData.bio ?? bio,
        name: updatedData.name ?? name,
        autoResponseEnabled: updatedData.autoResponseEnabled ?? autoResponseEnabled,
        autoResponseMessage: updatedData.autoResponseMessage ?? autoResponseMessage,
        autoResponseStartTime: updatedData.autoResponseStartTime ?? autoResponseStartTime,
        autoResponseEndTime: updatedData.autoResponseEndTime ?? autoResponseEndTime,
      });
    }, 1000);
  }, [prompt, bio, name, autoResponseEnabled, autoResponseMessage, autoResponseStartTime, autoResponseEndTime, autoSave]);

  const handleChange = useCallback((field: string, value: string | boolean) => {
    if (field === 'prompt') {
      setPrompt(value as string);
      triggerAutoSave({ prompt: value as string });
    } else if (field === 'bio') {
      setBio(value as string);
      triggerAutoSave({ bio: value as string });
    } else if (field === 'name') {
      setName(value as string);
      triggerAutoSave({ name: value as string });
    } else if (field === 'autoResponseEnabled') {
      setAutoResponseEnabled(value as boolean);
      triggerAutoSave({ autoResponseEnabled: value as boolean });
    } else if (field === 'autoResponseMessage') {
      setAutoResponseMessage(value as string);
      triggerAutoSave({ autoResponseMessage: value as string });
    } else if (field === 'autoResponseStartTime') {
      setAutoResponseStartTime(value as string);
      triggerAutoSave({ autoResponseStartTime: value as string });
    } else if (field === 'autoResponseEndTime') {
      setAutoResponseEndTime(value as string);
      triggerAutoSave({ autoResponseEndTime: value as string });
    }
  }, [triggerAutoSave]);

  const handleSave = async () => {
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }
    try {
      await updateUser.mutateAsync({
        aiPrompt: prompt,
        aiBio: bio,
        name,
        autoResponseEnabled,
        autoResponseMessage,
        autoResponseStartTime,
        autoResponseEndTime,
      });
      setIsSaved(true);
      toast({ title: "Salvo com sucesso", description: "Configurações do agente atualizadas." });
    } catch (err: any) {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
    }
  };

  const handleMenuUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingMenu(true);
    try {
      const formData = new FormData();
      formData.append('file', file);

      const token = localStorage.getItem('token');
      const res = await fetch('/api/users/menu', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
        body: formData,
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || 'Erro ao fazer upload');
      }

      queryClient.invalidateQueries({ queryKey: [api.auth.me.path] });
      toast({ title: "Sucesso", description: "Cardápio enviado com sucesso!" });
    } catch (err: any) {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
    } finally {
      setIsUploadingMenu(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleMenuDelete = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/users/menu', {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || 'Erro ao remover cardápio');
      }

      queryClient.invalidateQueries({ queryKey: [api.auth.me.path] });
      toast({ title: "Sucesso", description: "Cardápio removido com sucesso!" });
    } catch (err: any) {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
    }
  };

  return (
    <Layout>
      <div className="max-w-4xl mx-auto space-y-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">Configuração do Agente</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm sm:text-base">Defina como a IA deve se comportar e responder aos seus clientes.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="md:col-span-2 space-y-6">
            <Card className="border-0 shadow-lg shadow-slate-200/50 dark:shadow-slate-900/50 rounded-2xl overflow-hidden">
              <CardHeader className="bg-slate-50 dark:bg-slate-800 border-b border-slate-100 dark:border-slate-700">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-primary/10 rounded-lg">
                    <Sparkles className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <CardTitle>Personalidade & Instruções</CardTitle>
                    <CardDescription>O "Prompt do Sistema" que guia o comportamento da IA.</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-6 space-y-6">
                <div className="space-y-3">
                  <Label className="text-base font-semibold">Nome da Empresa / Bot</Label>
                  <Input 
                    value={name} 
                    onChange={e => handleChange('name', e.target.value)} 
                    className="h-11 rounded-xl"
                    data-testid="input-agent-name"
                  />
                </div>

                <div className="space-y-3">
                  <Label className="text-base font-semibold">Prompt Principal</Label>
                  <p className="text-sm text-slate-500 dark:text-slate-400">Descreva como o bot deve agir. Ex: "Você é um atendente útil de uma pizzaria..."</p>
                  <Textarea 
                    value={prompt}
                    onChange={e => handleChange('prompt', e.target.value)}
                    className="min-h-[200px] rounded-xl leading-relaxed resize-none p-4"
                    placeholder="Digite as instruções principais..."
                    data-testid="textarea-prompt"
                  />
                </div>

                <div className="space-y-3">
                  <Label className="text-base font-semibold">Informações de Contexto (Bio)</Label>
                  <p className="text-sm text-slate-500 dark:text-slate-400">Informações factuais sobre a empresa (preços, horários, endereço).</p>
                  <Textarea 
                    value={bio}
                    onChange={e => handleChange('bio', e.target.value)}
                    className="min-h-[150px] rounded-xl leading-relaxed resize-none p-4"
                    placeholder="Horário: Seg-Sex 9h às 18h..."
                    data-testid="textarea-bio"
                  />
                </div>

                <div className="pt-4 flex items-center justify-between gap-4 flex-wrap">
                  <div className="flex items-center gap-2 text-sm">
                    {updateUser.isPending ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                        <span className="text-muted-foreground">Salvando...</span>
                      </>
                    ) : isSaved ? (
                      <>
                        <Check className="w-4 h-4 text-green-600" />
                        <span className="text-green-600">Salvo automaticamente</span>
                      </>
                    ) : (
                      <span className="text-muted-foreground">Alterações não salvas</span>
                    )}
                  </div>
                  <Button 
                    onClick={handleSave} 
                    className="h-12 px-8 rounded-xl shadow-lg shadow-primary/20 text-base font-medium"
                    disabled={updateUser.isPending || isSaved}
                    data-testid="button-save-agent"
                  >
                    {updateUser.isPending ? <Loader2 className="w-5 h-5 animate-spin mr-2" /> : <Save className="w-5 h-5 mr-2" />}
                    Salvar Alterações
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card className="border-0 shadow-lg shadow-slate-200/50 dark:shadow-slate-900/50 rounded-2xl overflow-hidden">
              <CardHeader className="bg-slate-50 dark:bg-slate-800 border-b border-slate-100 dark:border-slate-700">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-orange-500/10 rounded-lg">
                    <MessageSquareOff className="w-5 h-5 text-orange-500" />
                  </div>
                  <div>
                    <CardTitle>Resposta Automática Fora do Horário</CardTitle>
                    <CardDescription>Configure uma mensagem automática para horários em que você não está disponível.</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-6 space-y-6">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <Label className="text-base font-semibold">Ativar Resposta Automática</Label>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Envia mensagem automática durante o horário configurado</p>
                  </div>
                  <Switch
                    checked={autoResponseEnabled}
                    onCheckedChange={(checked) => handleChange('autoResponseEnabled', checked)}
                    data-testid="switch-auto-response"
                  />
                </div>

                {autoResponseEnabled && (
                  <>
                    <div className="space-y-3">
                      <Label className="text-base font-semibold flex items-center gap-2">
                        <Clock className="w-4 h-4" />
                        Horário de Resposta Automática
                      </Label>
                      <p className="text-sm text-slate-500 dark:text-slate-400">
                        A mensagem automática será enviada entre estes horários (fora do horário de atendimento).
                      </p>
                      <div className="flex items-center gap-4 flex-wrap">
                        <div className="flex items-center gap-2">
                          <Label className="text-sm whitespace-nowrap">Das</Label>
                          <Input
                            type="time"
                            value={autoResponseStartTime}
                            onChange={e => handleChange('autoResponseStartTime', e.target.value)}
                            className="w-32"
                            data-testid="input-auto-response-start"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <Label className="text-sm whitespace-nowrap">Até</Label>
                          <Input
                            type="time"
                            value={autoResponseEndTime}
                            onChange={e => handleChange('autoResponseEndTime', e.target.value)}
                            className="w-32"
                            data-testid="input-auto-response-end"
                          />
                        </div>
                      </div>
                      <p className="text-xs text-slate-400 dark:text-slate-500">
                        Exemplo: Das 01:00 até 18:30 significa que fora do horário comercial (18:30 às 01:00) a IA atenderá normalmente.
                      </p>
                    </div>

                    <div className="space-y-3">
                      <Label className="text-base font-semibold">Mensagem Automática</Label>
                      <Textarea
                        value={autoResponseMessage}
                        onChange={e => handleChange('autoResponseMessage', e.target.value)}
                        className="min-h-[120px] rounded-xl leading-relaxed resize-none p-4"
                        placeholder="Nosso horário de atendimento é de Segunda a Segunda a partir das 18:30..."
                        data-testid="textarea-auto-response"
                      />
                    </div>
                  </>
                )}
              </CardContent>
            </Card>

            <Card className="border-0 shadow-lg shadow-slate-200/50 dark:shadow-slate-900/50 rounded-2xl overflow-hidden">
              <CardHeader className="bg-slate-50 dark:bg-slate-800 border-b border-slate-100 dark:border-slate-700">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-green-500/10 rounded-lg">
                    <UtensilsCrossed className="w-5 h-5 text-green-500" />
                  </div>
                  <div>
                    <CardTitle>Cardápio / Menu</CardTitle>
                    <CardDescription>Anexe um arquivo para enviar quando o cliente pedir o cardápio.</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-6 space-y-4">
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleMenuUpload}
                  accept=".pdf,.jpg,.jpeg,.png,.webp"
                  className="hidden"
                  data-testid="input-menu-file"
                />
                
                {user?.menuFileName ? (
                  <div className="flex items-center justify-between gap-4 p-4 bg-green-50 dark:bg-green-900/20 rounded-xl border border-green-200 dark:border-green-800">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-green-500/20 rounded-lg">
                        <FileText className="w-5 h-5 text-green-600 dark:text-green-400" />
                      </div>
                      <div>
                        <p className="font-medium text-green-900 dark:text-green-100">{user.menuFileName}</p>
                        <p className="text-xs text-green-600 dark:text-green-400">Cardápio anexado</p>
                      </div>
                    </div>
                    <div className="flex gap-2 flex-wrap">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isUploadingMenu}
                        data-testid="button-replace-menu"
                      >
                        <Upload className="w-4 h-4 mr-1" />
                        Substituir
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={handleMenuDelete}
                        data-testid="button-delete-menu"
                      >
                        <Trash2 className="w-4 h-4 mr-1" />
                        Remover
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div 
                    className="border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-xl p-8 text-center cursor-pointer hover-elevate"
                    onClick={() => fileInputRef.current?.click()}
                    data-testid="dropzone-menu"
                  >
                    {isUploadingMenu ? (
                      <div className="flex flex-col items-center gap-2">
                        <Loader2 className="w-8 h-8 text-primary animate-spin" />
                        <p className="text-muted-foreground">Enviando...</p>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-2">
                        <Upload className="w-8 h-8 text-muted-foreground" />
                        <p className="text-muted-foreground">Clique para anexar seu cardápio</p>
                        <p className="text-xs text-muted-foreground">PDF ou imagem (JPG, PNG) - máx. 5MB</p>
                      </div>
                    )}
                  </div>
                )}
                
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Quando um cliente pedir para ver o cardápio, a IA enviará automaticamente este arquivo.
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6">
            <Card className="bg-gradient-to-br from-indigo-900 to-purple-900 text-white border-0 shadow-xl rounded-2xl">
              <CardContent className="p-6 text-center space-y-4">
                <div className="w-16 h-16 bg-white/10 rounded-full flex items-center justify-center mx-auto backdrop-blur-sm">
                  <Bot className="w-8 h-8 text-white" />
                </div>
                <div>
                  <h3 className="text-xl font-bold">Dicas de Prompt</h3>
                  <p className="text-indigo-200 text-sm mt-2 leading-relaxed">
                    Seja específico sobre o tom de voz (formal/informal). Liste o que a IA NÃO deve fazer. Forneça exemplos de perguntas e respostas ideais.
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card className="border border-slate-200 dark:border-slate-700 rounded-2xl">
              <CardHeader>
                <CardTitle className="text-base">Variáveis Disponíveis</CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-slate-600 dark:text-slate-400 space-y-2">
                <p><code className="bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded text-slate-900 dark:text-slate-100 font-mono">{"{{name}}"}</code> - Nome do cliente</p>
                <p><code className="bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded text-slate-900 dark:text-slate-100 font-mono">{"{{date}}"}</code> - Data atual</p>
                <p><code className="bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded text-slate-900 dark:text-slate-100 font-mono">{"{{time}}"}</code> - Hora atual</p>
              </CardContent>
            </Card>

            <Card className="border border-orange-200 dark:border-orange-800 bg-orange-50 dark:bg-orange-900/20 rounded-2xl">
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  <Clock className="w-5 h-5 text-orange-500 flex-shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-semibold text-orange-900 dark:text-orange-200 text-sm">Sobre o Horário</h4>
                    <p className="text-xs text-orange-700 dark:text-orange-300 mt-1 leading-relaxed">
                      Configure o período em que você NÃO está disponível. Durante esse horário, a mensagem automática será enviada em vez da resposta da IA.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </Layout>
  );
}
