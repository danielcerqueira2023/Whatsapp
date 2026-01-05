import { Link, useLocation } from "wouter";
import { useUser, useLogout } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  MessageSquare,
  Bot,
  CreditCard,
  LogOut,
  Menu,
  X,
  Smartphone,
  Package,
  Bell
} from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import type { Order, Contact } from "@shared/schema";

type OrderWithContact = Order & { contact: Contact };

interface LayoutProps {
  children: React.ReactNode;
}

export function Layout({ children }: LayoutProps) {
  const [location, navigate] = useLocation();
  const { data: user } = useUser();
  const logout = useLogout();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { toast } = useToast();
  const previousOrderCountRef = useRef<number | null>(null);

  const { data: orders } = useQuery<OrderWithContact[]>({
    queryKey: ["/api/orders"],
    refetchInterval: 10000,
  });

  const newOrdersCount = orders?.filter(o => o.status === 'new').length || 0;

  useEffect(() => {
    if (previousOrderCountRef.current !== null && newOrdersCount > previousOrderCountRef.current) {
      const newCount = newOrdersCount - previousOrderCountRef.current;
      toast({
        title: `Novo${newCount > 1 ? 's' : ''} Pedido${newCount > 1 ? 's' : ''}!`,
        description: `Voc\u00ea tem ${newCount} novo${newCount > 1 ? 's' : ''} pedido${newCount > 1 ? 's' : ''} para processar.`,
        action: (
          <Button size="sm" variant="outline" onClick={() => navigate('/orders')}>
            Ver Pedidos
          </Button>
        ),
      });
    }
    previousOrderCountRef.current = newOrdersCount;
  }, [newOrdersCount, toast, navigate]);

  const navItems = [
    { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
    { label: "Conversas", href: "/conversations", icon: MessageSquare },
    { label: "Pedidos", href: "/orders", icon: Package, badge: newOrdersCount > 0 ? newOrdersCount : undefined },
    { label: "Agente IA", href: "/agent", icon: Bot },
    { label: "Conexão", href: "/connection", icon: Smartphone },
    { label: "Planos", href: "/plans", icon: CreditCard },
  ];

  return (
    <div className="min-h-screen bg-muted/20 flex">
      {/* Sidebar Desktop */}
      <aside className="hidden lg:flex w-64 flex-col fixed inset-y-0 bg-[#0F172A] text-white z-50">
        <div className="p-6 border-b border-white/10">
          <h1 className="text-2xl font-bold font-display tracking-tight text-white flex items-center gap-2">
            <Bot className="w-8 h-8 text-primary" />
            BootNew<span className="text-primary">.ai</span>
          </h1>
        </div>

        <nav className="flex-1 p-4 space-y-2">
          {navItems.map((item) => (
            <Link key={item.href} href={item.href} className={cn(
              "flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group",
              location === item.href 
                ? "bg-primary text-white shadow-lg shadow-primary/20" 
                : "text-slate-400 hover:text-white hover:bg-white/5"
            )}>
              <item.icon className={cn("w-5 h-5", location === item.href ? "text-white" : "text-slate-400 group-hover:text-white")} />
              <span className="font-medium flex-1">{item.label}</span>
              {item.badge && (
                <span className="bg-red-500 text-white text-xs font-bold px-2 py-0.5 rounded-full min-w-[20px] text-center animate-pulse">
                  {item.badge}
                </span>
              )}
            </Link>
          ))}
        </nav>

        <div className="p-4 border-t border-white/10">
          <div className="flex items-center gap-3 px-4 py-3 mb-2">
            <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold">
              {user?.name?.[0]?.toUpperCase()}
            </div>
            <div className="flex-1 overflow-hidden">
              <p className="text-sm font-medium truncate text-white">{user?.name}</p>
              <p className="text-xs text-slate-400 truncate">{user?.plan} Plan</p>
            </div>
          </div>
          <button 
            onClick={logout}
            className="w-full flex items-center gap-3 px-4 py-2 text-slate-400 hover:text-red-400 hover:bg-red-400/10 rounded-lg transition-colors text-sm font-medium"
          >
            <LogOut className="w-4 h-4" />
            Sair da conta
          </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <div className="lg:hidden fixed top-0 left-0 right-0 h-16 bg-[#0F172A] text-white flex items-center justify-between px-4 z-50">
        <div className="flex items-center gap-2 font-display font-bold text-xl">
          <Bot className="w-6 h-6 text-primary" />
          BootNew.ai
        </div>
        <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="p-2">
          {mobileMenuOpen ? <X /> : <Menu />}
        </button>
      </div>

      {/* Mobile Menu Overlay */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-40 bg-black/50 backdrop-blur-sm pt-16" onClick={() => setMobileMenuOpen(false)}>
          <div className="bg-[#0F172A] p-4 h-full w-64 text-white" onClick={e => e.stopPropagation()}>
             <nav className="space-y-2">
              {navItems.map((item) => (
                <Link key={item.href} href={item.href} onClick={() => setMobileMenuOpen(false)} className={cn(
                  "flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200",
                  location === item.href ? "bg-primary text-white" : "text-slate-400 hover:text-white hover:bg-white/5"
                )}>
                  <item.icon className="w-5 h-5" />
                  <span className="font-medium flex-1">{item.label}</span>
                  {item.badge && (
                    <span className="bg-red-500 text-white text-xs font-bold px-2 py-0.5 rounded-full min-w-[20px] text-center animate-pulse">
                      {item.badge}
                    </span>
                  )}
                </Link>
              ))}
              <button 
                onClick={logout}
                className="w-full flex items-center gap-3 px-4 py-3 text-slate-400 hover:text-red-400 hover:bg-red-400/10 rounded-lg transition-colors mt-8"
              >
                <LogOut className="w-5 h-5" />
                Sair
              </button>
            </nav>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 lg:ml-64 pt-16 lg:pt-0">
        <div className="container mx-auto p-4 md:p-8 max-w-7xl animate-in fade-in duration-500">
          {children}
        </div>
      </main>
    </div>
  );
}
