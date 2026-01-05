import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Bot,
  MessageSquare,
  Zap,
  Shield,
  Clock,
  Users,
  BarChart3,
  Smartphone,
  FileText,
  Bell,
  ArrowRight,
  Check,
  Star,
  Play,
  Pause,
  RefreshCw
} from "lucide-react";
import { SiWhatsapp } from "react-icons/si";

export default function LandingPage() {
  const features = [
    {
      icon: Bot,
      title: "IA Avançada GPT-5",
      description: "Respostas inteligentes e naturais que entendem o contexto da conversa"
    },
    {
      icon: MessageSquare,
      title: "Chat em Tempo Real",
      description: "Visualize todas as conversas em uma interface estilo WhatsApp"
    },
    {
      icon: Users,
      title: "Atendimento Híbrido",
      description: "IA atende automaticamente, humano assume quando necessário"
    },
    {
      icon: Clock,
      title: "Pausa Inteligente",
      description: "IA pausa 30 minutos quando atendente humano intervém"
    },
    {
      icon: FileText,
      title: "Base de Conhecimento",
      description: "Envie PDFs e documentos para treinar sua IA"
    },
    {
      icon: Bell,
      title: "Notificações",
      description: "Badges de mensagens não lidas e alertas em tempo real"
    },
    {
      icon: BarChart3,
      title: "Dashboard Completo",
      description: "Métricas de atendimento, conversas e satisfação"
    },
    {
      icon: Smartphone,
      title: "100% Responsivo",
      description: "Funciona perfeitamente em desktop, tablet e celular"
    }
  ];

  const benefits = [
    "Atendimento 24/7 sem custo extra",
    "Redução de 70% no tempo de resposta",
    "Aumento de 40% na satisfação do cliente",
    "Economia de até 5 funcionários",
    "Integração em menos de 5 minutos",
    "Sem necessidade de conhecimento técnico"
  ];

  const plans = [
    {
      name: "Gratuito",
      price: "R$ 0",
      period: "/mês",
      description: "Para começar a explorar",
      features: [
        "50 mensagens/mês",
        "1 agente IA básico",
        "Suporte por email",
        "Dashboard básico"
      ],
      popular: false,
      cta: "Começar Grátis"
    },
    {
      name: "Pro Mensal",
      price: "R$ 97",
      period: "/mês",
      description: "Para negócios em crescimento",
      features: [
        "Mensagens ilimitadas",
        "IA GPT-5 avançada",
        "Atendimento híbrido",
        "Base de conhecimento (PDFs)",
        "Suporte prioritário",
        "Dashboard completo"
      ],
      popular: true,
      cta: "Assinar Agora"
    },
    {
      name: "Pro Anual",
      price: "R$ 770",
      period: "/ano",
      description: "Economize 2 meses",
      features: [
        "Tudo do Pro Mensal",
        "Economia de R$ 394/ano",
        "Suporte VIP",
        "Treinamento exclusivo",
        "Consultoria de setup"
      ],
      popular: false,
      cta: "Assinar Anual"
    }
  ];

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900">
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-slate-900/80 backdrop-blur-lg border-b border-white/10">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bot className="w-8 h-8 text-primary" />
            <span className="text-xl font-bold text-white">BootNew<span className="text-primary">.ai</span></span>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/auth">
              <Button variant="ghost" className="text-white hover:bg-white/10">
                Entrar
              </Button>
            </Link>
            <Link href="/auth">
              <Button className="bg-primary hover:bg-primary/90">
                Começar Grátis
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="pt-32 pb-20 px-4">
        <div className="container mx-auto max-w-6xl">
          <div className="text-center space-y-8">
            <Badge variant="secondary" className="bg-primary/20 text-primary border-primary/30 px-4 py-2 text-sm">
              Automatize seu WhatsApp com IA
            </Badge>
            
            <h1 className="text-4xl md:text-6xl lg:text-7xl font-bold text-white leading-tight">
              Transforme seu WhatsApp em uma
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-emerald-400"> Máquina de Vendas</span>
            </h1>
            
            <p className="text-xl text-slate-400 max-w-3xl mx-auto leading-relaxed">
              Conecte seu WhatsApp em segundos e deixe nossa IA responder seus clientes 24/7. 
              Atendimento humanizado, respostas inteligentes e controle total na palma da sua mão.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
              <Link href="/auth">
                <Button size="lg" className="h-14 px-8 text-lg bg-primary hover:bg-primary/90 shadow-lg shadow-primary/25">
                  <SiWhatsapp className="w-5 h-5 mr-2" />
                  Começar Gratuitamente
                  <ArrowRight className="w-5 h-5 ml-2" />
                </Button>
              </Link>
              <a href="https://wa.me/5517981670605" target="_blank" rel="noopener noreferrer">
                <Button size="lg" variant="outline" className="h-14 px-8 text-lg border-white/20 text-white hover:bg-white/10">
                  Falar com Especialista
                </Button>
              </a>
            </div>

            <p className="text-sm text-slate-500 pt-4">
              7 dias grátis para testar. Cancele quando quiser.
            </p>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mt-20 pt-10 border-t border-white/10">
            {[
              { value: "10k+", label: "Mensagens Enviadas" },
              { value: "500+", label: "Empresas Ativas" },
              { value: "98%", label: "Satisfação" },
              { value: "24/7", label: "Disponibilidade" }
            ].map((stat) => (
              <div key={stat.label} className="text-center">
                <div className="text-3xl md:text-4xl font-bold text-white">{stat.value}</div>
                <div className="text-slate-400 text-sm mt-1">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it Works */}
      <section className="py-20 px-4 bg-slate-800/50">
        <div className="container mx-auto max-w-6xl">
          <div className="text-center mb-16">
            <Badge variant="secondary" className="bg-white/10 text-white mb-4">Como Funciona</Badge>
            <h2 className="text-3xl md:text-4xl font-bold text-white">
              Configure em 3 Passos Simples
            </h2>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {[
              {
                step: "01",
                icon: Smartphone,
                title: "Escaneie o QR Code",
                description: "Conecte seu WhatsApp escaneando o código QR, assim como no WhatsApp Web"
              },
              {
                step: "02",
                icon: Bot,
                title: "Configure sua IA",
                description: "Personalize as respostas, tom de voz e base de conhecimento do seu agente"
              },
              {
                step: "03",
                icon: Zap,
                title: "Comece a Vender",
                description: "Sua IA já está pronta para atender clientes 24 horas por dia"
              }
            ].map((item) => (
              <Card key={item.step} className="bg-slate-900/50 border-white/10 overflow-visible">
                <CardContent className="p-8 text-center">
                  <div className="relative inline-block mb-6">
                    <div className="w-16 h-16 rounded-2xl bg-primary/20 flex items-center justify-center">
                      <item.icon className="w-8 h-8 text-primary" />
                    </div>
                    <span className="absolute -top-2 -right-2 w-8 h-8 rounded-full bg-primary text-white text-sm font-bold flex items-center justify-center">
                      {item.step}
                    </span>
                  </div>
                  <h3 className="text-xl font-semibold text-white mb-3">{item.title}</h3>
                  <p className="text-slate-400">{item.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="py-20 px-4">
        <div className="container mx-auto max-w-6xl">
          <div className="text-center mb-16">
            <Badge variant="secondary" className="bg-primary/20 text-primary border-primary/30 mb-4">Recursos</Badge>
            <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">
              Tudo que Você Precisa para Escalar
            </h2>
            <p className="text-slate-400 max-w-2xl mx-auto">
              Recursos poderosos para automatizar seu atendimento sem perder a humanização
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {features.map((feature) => (
              <Card key={feature.title} className="bg-slate-800/50 border-white/10 hover:border-primary/50 transition-colors">
                <CardContent className="p-6">
                  <div className="w-12 h-12 rounded-xl bg-primary/20 flex items-center justify-center mb-4">
                    <feature.icon className="w-6 h-6 text-primary" />
                  </div>
                  <h3 className="text-lg font-semibold text-white mb-2">{feature.title}</h3>
                  <p className="text-slate-400 text-sm">{feature.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Hybrid Support Feature */}
      <section className="py-20 px-4 bg-gradient-to-r from-primary/10 to-emerald-500/10">
        <div className="container mx-auto max-w-6xl">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div className="space-y-6">
              <Badge variant="secondary" className="bg-white/10 text-white">Atendimento Híbrido</Badge>
              <h2 className="text-3xl md:text-4xl font-bold text-white">
                IA + Humano: A Combinação Perfeita
              </h2>
              <p className="text-slate-400 text-lg">
                Nossa IA atende seus clientes automaticamente, mas você pode assumir a qualquer momento. 
                Quando um atendente humano envia uma mensagem, a IA pausa por 30 minutos automaticamente.
              </p>
              
              <div className="space-y-4">
                <div className="flex items-center gap-4 p-4 rounded-xl bg-slate-800/50 border border-white/10">
                  <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
                    <Play className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <div className="font-medium text-white">IA Ativa</div>
                    <div className="text-sm text-slate-400">Respondendo automaticamente</div>
                  </div>
                </div>
                
                <div className="flex items-center gap-4 p-4 rounded-xl bg-slate-800/50 border border-white/10">
                  <div className="w-10 h-10 rounded-full bg-amber-500/20 flex items-center justify-center">
                    <Pause className="w-5 h-5 text-amber-500" />
                  </div>
                  <div>
                    <div className="font-medium text-white">Humano Assume</div>
                    <div className="text-sm text-slate-400">IA pausa por 30 minutos</div>
                  </div>
                </div>
                
                <div className="flex items-center gap-4 p-4 rounded-xl bg-slate-800/50 border border-white/10">
                  <div className="w-10 h-10 rounded-full bg-emerald-500/20 flex items-center justify-center">
                    <RefreshCw className="w-5 h-5 text-emerald-500" />
                  </div>
                  <div>
                    <div className="font-medium text-white">Retorno Automático</div>
                    <div className="text-sm text-slate-400">IA volta a responder após pausa</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="relative">
              <div className="bg-slate-800 rounded-2xl p-6 border border-white/10">
                <div className="flex items-center gap-3 mb-6 pb-4 border-b border-white/10">
                  <div className="w-10 h-10 rounded-full bg-emerald-500 flex items-center justify-center text-white font-bold">
                    C
                  </div>
                  <div>
                    <div className="font-medium text-white">Cliente</div>
                    <div className="text-xs text-emerald-400">Online agora</div>
                  </div>
                </div>
                
                <div className="space-y-4">
                  <div className="flex justify-start">
                    <div className="bg-slate-700 rounded-2xl rounded-tl-sm px-4 py-2 max-w-[80%]">
                      <p className="text-white text-sm">Olá, vocês entregam para zona sul?</p>
                      <span className="text-xs text-slate-400">10:30</span>
                    </div>
                  </div>
                  
                  <div className="flex justify-end">
                    <div className="bg-primary rounded-2xl rounded-tr-sm px-4 py-2 max-w-[80%]">
                      <div className="flex items-center gap-1 mb-1">
                        <Bot className="w-3 h-3" />
                        <span className="text-xs opacity-80">IA</span>
                      </div>
                      <p className="text-white text-sm">Sim! Entregamos em toda zona sul. O frete para sua região fica em torno de R$ 12,00.</p>
                      <span className="text-xs opacity-80">10:30</span>
                    </div>
                  </div>
                  
                  <div className="flex justify-start">
                    <div className="bg-slate-700 rounded-2xl rounded-tl-sm px-4 py-2 max-w-[80%]">
                      <p className="text-white text-sm">Perfeito! Vou fazer o pedido</p>
                      <span className="text-xs text-slate-400">10:31</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Benefits */}
      <section className="py-20 px-4">
        <div className="container mx-auto max-w-6xl">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div>
              <Badge variant="secondary" className="bg-primary/20 text-primary border-primary/30 mb-4">Benefícios</Badge>
              <h2 className="text-3xl md:text-4xl font-bold text-white mb-6">
                Por que Escolher o BootNew?
              </h2>
              <div className="space-y-4">
                {benefits.map((benefit) => (
                  <div key={benefit} className="flex items-center gap-3">
                    <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
                      <Check className="w-4 h-4 text-primary" />
                    </div>
                    <span className="text-slate-300">{benefit}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              {[
                { icon: Shield, label: "100% Seguro", desc: "Dados criptografados" },
                { icon: Zap, label: "Ultra Rápido", desc: "Resposta em segundos" },
                { icon: Users, label: "Multi-atendente", desc: "Equipe integrada" },
                { icon: Star, label: "Suporte 5 Estrelas", desc: "Atendimento humanizado" }
              ].map((item) => (
                <Card key={item.label} className="bg-slate-800/50 border-white/10">
                  <CardContent className="p-6 text-center">
                    <item.icon className="w-8 h-8 text-primary mx-auto mb-3" />
                    <div className="font-semibold text-white">{item.label}</div>
                    <div className="text-sm text-slate-400">{item.desc}</div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section className="py-20 px-4 bg-slate-800/50">
        <div className="container mx-auto max-w-6xl">
          <div className="text-center mb-16">
            <Badge variant="secondary" className="bg-primary/20 text-primary border-primary/30 mb-4">Preços</Badge>
            <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">
              Planos para Todos os Tamanhos
            </h2>
            <p className="text-slate-400">
              Comece grátis e escale conforme seu negócio cresce
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {plans.map((plan) => (
              <Card 
                key={plan.name} 
                className={`relative overflow-hidden ${
                  plan.popular 
                    ? 'bg-gradient-to-b from-primary/20 to-slate-900 border-primary/50 scale-105' 
                    : 'bg-slate-900/50 border-white/10'
                }`}
              >
                {plan.popular && (
                  <div className="absolute top-4 right-4">
                    <Badge className="bg-primary text-white">Mais Popular</Badge>
                  </div>
                )}
                <CardContent className="p-8">
                  <div className="mb-6">
                    <h3 className="text-xl font-semibold text-white mb-2">{plan.name}</h3>
                    <p className="text-slate-400 text-sm">{plan.description}</p>
                  </div>
                  
                  <div className="mb-6">
                    <span className="text-4xl font-bold text-white">{plan.price}</span>
                    <span className="text-slate-400">{plan.period}</span>
                  </div>

                  <ul className="space-y-3 mb-8">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-center gap-2 text-slate-300">
                        <Check className="w-4 h-4 text-primary flex-shrink-0" />
                        <span className="text-sm">{feature}</span>
                      </li>
                    ))}
                  </ul>

                  <Link href="/auth">
                    <Button 
                      className={`w-full ${plan.popular ? 'bg-primary hover:bg-primary/90' : 'bg-white/10 hover:bg-white/20 text-white'}`}
                    >
                      {plan.cta}
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-4">
        <div className="container mx-auto max-w-4xl">
          <Card className="bg-gradient-to-r from-primary to-emerald-500 border-0 overflow-hidden relative">
            <CardContent className="p-12 text-center relative z-10">
              <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">
                Pronto para Transformar seu Atendimento?
              </h2>
              <p className="text-white/80 text-lg mb-8 max-w-2xl mx-auto">
                Junte-se a centenas de empresas que já automatizaram seu WhatsApp e aumentaram suas vendas
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <Link href="/auth">
                  <Button size="lg" className="h-14 px-8 text-lg bg-white text-primary hover:bg-white/90">
                    Criar Conta Grátis
                    <ArrowRight className="w-5 h-5 ml-2" />
                  </Button>
                </Link>
                <a href="https://wa.me/5517981670605" target="_blank" rel="noopener noreferrer">
                  <Button size="lg" variant="outline" className="h-14 px-8 text-lg border-white/30 text-white hover:bg-white/10">
                    <SiWhatsapp className="w-5 h-5 mr-2" />
                    Falar com Vendas
                  </Button>
                </a>
              </div>
            </CardContent>
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_50%,rgba(255,255,255,0.1),transparent)]" />
          </Card>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 px-4 border-t border-white/10">
        <div className="container mx-auto max-w-6xl">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Bot className="w-6 h-6 text-primary" />
              <span className="font-bold text-white">BootNew<span className="text-primary">.ai</span></span>
            </div>
            <p className="text-slate-400 text-sm">
              2024 BootNew.ai - Todos os direitos reservados
            </p>
            <a 
              href="https://wa.me/5517981670605" 
              target="_blank" 
              rel="noopener noreferrer"
              className="flex items-center gap-2 text-slate-400 hover:text-primary transition-colors"
            >
              <SiWhatsapp className="w-4 h-4" />
              (17) 98167-0605
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
