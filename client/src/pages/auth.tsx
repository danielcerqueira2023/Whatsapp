import { useState } from "react";
import { useLogin, useRegister } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Bot, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function AuthPage() {
  const [activeTab, setActiveTab] = useState("login");
  const { toast } = useToast();
  
  const loginMutation = useLogin();
  const registerMutation = useRegister();

  const [formData, setFormData] = useState({
    email: "",
    password: "",
    name: "",
    phone: "",
  });

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const formatPhoneBrazilian = (value: string) => {
    const digits = value.replace(/\D/g, "").slice(0, 11);
    if (digits.length <= 2) return digits;
    if (digits.length <= 7) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
    if (digits.length <= 11) return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`;
  };

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatPhoneBrazilian(e.target.value);
    setFormData(prev => ({ ...prev, phone: formatted }));
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await loginMutation.mutateAsync({ 
        email: formData.email, 
        password: formData.password 
      });
    } catch (error: any) {
      toast({ 
        title: "Erro ao entrar", 
        description: error.message, 
        variant: "destructive" 
      });
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    const phoneDigits = formData.phone.replace(/\D/g, "");
    try {
      await registerMutation.mutateAsync({ 
        email: formData.email, 
        password: formData.password,
        name: formData.name,
        phone: phoneDigits || undefined,
        plan: "free"
      });
      toast({ title: "Conta criada com sucesso!", description: "Bem-vindo ao BootNew.ai" });
    } catch (error: any) {
      toast({ 
        title: "Erro no cadastro", 
        description: error.message, 
        variant: "destructive" 
      });
    }
  };

  const isLoading = loginMutation.isPending || registerMutation.isPending;

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-50 to-white p-4">
      <div className="w-full max-w-md space-y-8">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center p-3 rounded-2xl bg-primary/10 mb-4">
            <Bot className="w-10 h-10 text-primary" />
          </div>
          <h1 className="text-3xl font-display font-bold text-slate-900">BootNew.ai</h1>
          <p className="text-slate-500">Automatize seu WhatsApp com Inteligência Artificial</p>
        </div>

        <Card className="border-0 shadow-2xl shadow-indigo-100/50 rounded-2xl overflow-hidden backdrop-blur-sm bg-white/80">
          <CardHeader className="bg-slate-50/50 border-b border-slate-100 pb-4">
            <Tabs defaultValue="login" value={activeTab} onValueChange={setActiveTab} className="w-full">
              <TabsList className="grid w-full grid-cols-2 bg-slate-200/50 p-1">
                <TabsTrigger value="login" className="rounded-lg data-[state=active]:bg-white data-[state=active]:text-primary data-[state=active]:shadow-sm transition-all">Entrar</TabsTrigger>
                <TabsTrigger value="register" className="rounded-lg data-[state=active]:bg-white data-[state=active]:text-primary data-[state=active]:shadow-sm transition-all">Criar Conta</TabsTrigger>
              </TabsList>
            </Tabs>
          </CardHeader>
          <CardContent className="pt-6">
            {activeTab === "login" ? (
              <form onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="login-email">Email</Label>
                  <Input 
                    id="login-email" 
                    name="email"
                    type="email" 
                    placeholder="voce@empresa.com" 
                    className="h-11 rounded-xl"
                    value={formData.email}
                    onChange={handleInputChange}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="login-password">Senha</Label>
                  <Input 
                    id="login-password" 
                    name="password"
                    type="password" 
                    placeholder="••••••••" 
                    className="h-11 rounded-xl"
                    value={formData.password}
                    onChange={handleInputChange}
                    required
                  />
                </div>
                <Button type="submit" className="w-full h-11 rounded-xl text-base font-semibold shadow-lg shadow-primary/25" disabled={isLoading}>
                  {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : "Entrar na plataforma"}
                </Button>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="reg-name">Nome da Empresa</Label>
                  <Input 
                    id="reg-name" 
                    name="name"
                    placeholder="Minha Empresa" 
                    className="h-11 rounded-xl"
                    value={formData.name}
                    onChange={handleInputChange}
                    required
                    data-testid="input-register-name"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="reg-phone">Telefone</Label>
                  <Input 
                    id="reg-phone" 
                    name="phone"
                    type="tel"
                    placeholder="(11) 99999-9999" 
                    className="h-11 rounded-xl"
                    value={formData.phone}
                    onChange={handlePhoneChange}
                    data-testid="input-register-phone"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="reg-email">Email</Label>
                  <Input 
                    id="reg-email" 
                    name="email"
                    type="email" 
                    placeholder="voce@empresa.com" 
                    className="h-11 rounded-xl"
                    value={formData.email}
                    onChange={handleInputChange}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="reg-password">Senha</Label>
                  <Input 
                    id="reg-password" 
                    name="password"
                    type="password" 
                    placeholder="••••••••" 
                    className="h-11 rounded-xl"
                    value={formData.password}
                    onChange={handleInputChange}
                    required
                  />
                </div>
                <Button type="submit" className="w-full h-11 rounded-xl text-base font-semibold shadow-lg shadow-primary/25" disabled={isLoading}>
                  {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : "Começar agora"}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
