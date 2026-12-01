import React, { useState, useRef, useEffect } from "react";
import { 
  Compass, 
  Send, 
  Sparkles, 
  Bot, 
  User, 
  RotateCcw, 
  ExternalLink, 
  Zap, 
  ShieldCheck,
  ChevronRight,
  Rocket
} from "lucide-react";
import { LogEntry, UserProfile, Product } from "../types";
import { 
  queryFirstMate, 
  SUGGESTED_QUERIES, 
  PRODUCT_SUGGESTED_QUERIES, 
  FirstMateResponse 
} from "../utils/firstMateAi";
import { useI18n } from "../i18n";

interface ChatMessage {
  id: string;
  sender: "user" | "first-mate";
  text: string;
  citedLogs?: LogEntry[];
  citedProducts?: Product[];
  timestamp: string;
}

interface FirstMateChatProps {
  publicLogs: LogEntry[];
  publicProducts?: Product[];
  userProfile: UserProfile;
  activeTab?: "achievements" | "products" | "certifications";
  onSelectLog?: (log: LogEntry) => void;
  onSelectProduct?: (product: Product) => void;
  onOpenLeaveNote: () => void;
}

export const FirstMateChat: React.FC<FirstMateChatProps> = ({
  publicLogs,
  publicProducts = [],
  userProfile,
  activeTab = "achievements",
  onSelectLog,
  onSelectProduct,
  onOpenLeaveNote,
}) => {
  const { t } = useI18n();
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "msg-init",
      sender: "first-mate",
      text: t.firstMate.greeting.replace("este perfil", userProfile.name).replace("this profile", userProfile.name),
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    },
  ]);
  const [inputValue, setInputValue] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const displayedSuggestions = activeTab === "products"
    ? [...PRODUCT_SUGGESTED_QUERIES, ...SUGGESTED_QUERIES.slice(0, 2)]
    : [...SUGGESTED_QUERIES, ...PRODUCT_SUGGESTED_QUERIES.slice(0, 2)];

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping]);

  const handleSendMessage = (textToSend?: string) => {
    const query = textToSend || inputValue;
    if (!query.trim() || isTyping) return;

    const userMsg: ChatMessage = {
      id: "user-" + Date.now(),
      sender: "user",
      text: query.trim(),
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputValue("");
    setIsTyping(true);

    // Simulate smart agent processing with slight realistic delay
    setTimeout(() => {
      const response: FirstMateResponse = queryFirstMate(
        query,
        publicLogs,
        userProfile,
        publicProducts
      );
      
      const agentMsg: ChatMessage = {
        id: "agent-" + Date.now(),
        sender: "first-mate",
        text: response.message,
        citedLogs: response.citedLogs,
        citedProducts: response.citedProducts,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };

      setMessages((prev) => [...prev, agentMsg]);
      setIsTyping(false);
    }, 400);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleResetChat = () => {
    setMessages([
      {
        id: "msg-init-" + Date.now(),
        sender: "first-mate",
        text: `Memoria reiniciada. ¿Sobre qué tecnología, logro o producto de ${userProfile.name} deseas consultar?`,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      },
    ]);
  };

  return (
    <div className="bg-panel border border-border rounded-[9px] flex flex-col h-[560px] shadow-sm overflow-hidden">
      
      {/* Agent Header */}
      <div className="px-5 py-3.5 bg-elevated border-b border-border flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-[6px] bg-accent-subtle border border-border flex items-center justify-center text-accent">
            <Compass className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-heading text-[16px] leading-[1.3] font-semibold text-text-primary">
                {t.firstMate.title}
              </h3>
              <span className="w-2 h-2 rounded-full bg-accent" />
            </div>
            <p className="text-[12px] text-text-secondary font-mono">
              {publicLogs.length} logros · {publicProducts.length} productos
            </p>
          </div>
        </div>

        <button
          onClick={handleResetChat}
          title={t.firstMate.resetConversation}
          className="p-1.5 text-text-secondary hover:text-text-primary rounded-[6px] hover:bg-accent-subtle transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Suggested Questions Pill Carousel */}
      <div className="px-4 py-2 bg-canvas border-b border-border flex items-center gap-1.5 overflow-x-auto text-[12px]">
        <span className="text-text-secondary font-mono shrink-0">{t.firstMate.suggestedQuestions}:</span>
        {displayedSuggestions.map((q) => (
          <button
            key={q}
            onClick={() => handleSendMessage(q)}
            className="px-[9px] py-[3px] rounded-full bg-elevated hover:bg-accent-subtle text-text-primary whitespace-nowrap transition-colors border border-border text-[12px]"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Messages Stream */}
      <div className="flex-1 p-4 overflow-y-auto space-y-4 text-[14px] leading-[1.5]">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex gap-3 ${msg.sender === "user" ? "justify-end" : "justify-start"}`}
          >
            {msg.sender === "first-mate" && (
              <div className="w-6 h-6 rounded-[6px] bg-accent-subtle border border-border flex items-center justify-center text-accent shrink-0 mt-0.5">
                <Bot className="w-3.5 h-3.5" />
              </div>
            )}

            <div className={`max-w-[85%] space-y-2 ${msg.sender === "user" ? "items-end" : "items-start"}`}>
              <div
                className={`p-3.5 rounded-[9px] leading-[1.5] whitespace-pre-wrap text-[14px] ${
                  msg.sender === "user"
                    ? "bg-text-primary text-text-inverse rounded-tr-[4px] font-medium"
                    : "bg-elevated border border-border text-text-primary rounded-tl-[4px]"
                }`}
              >
                {msg.text}
              </div>

              {/* Cited Products Cards */}
              {msg.citedProducts && msg.citedProducts.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <span className="text-[12px] font-mono uppercase tracking-[0.08em] text-text-secondary block font-medium">
                    Producto en Vitrina Citado:
                  </span>
                  {msg.citedProducts.map((prod) => (
                    <div
                      key={prod.id}
                      onClick={() => onSelectProduct?.(prod)}
                      className="p-2.5 bg-elevated hover:bg-accent-subtle/60 border border-border hover:border-border-strong rounded-[9px] cursor-pointer transition-all flex items-start justify-between gap-2 group"
                    >
                      <div className="flex items-start gap-2">
                        <Rocket className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                        <div>
                          <div className="flex items-center gap-1.5 text-[12px] text-text-secondary font-mono">
                            <span className="font-heading text-[14px] text-text-primary font-semibold">{prod.title}</span>
                            <span>·</span>
                            <span className="text-text-secondary font-mono">[{prod.badge || "SaaS"}]</span>
                          </div>
                          <p className="text-[13px] text-text-secondary line-clamp-1">
                            {prod.tagline}
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-text-muted group-hover:text-accent shrink-0 mt-1" />
                    </div>
                  ))}
                </div>
              )}

              {/* Cited Log Cards */}
              {msg.citedLogs && msg.citedLogs.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <span className="text-[12px] font-mono uppercase tracking-[0.08em] text-text-secondary block font-medium">
                    {t.firstMate.verifiedEvidence}:
                  </span>
                  {msg.citedLogs.map((cited) => (
                    <div
                      key={cited.id}
                      onClick={() => onSelectLog?.(cited)}
                      className="p-2.5 bg-elevated hover:bg-accent-subtle/60 border border-border hover:border-border-strong rounded-[9px] cursor-pointer transition-all flex items-start justify-between gap-2 group"
                    >
                      <div>
                        <div className="flex items-center gap-1.5 text-[12px] text-text-secondary font-mono">
                          <span className="text-text-primary font-medium">{cited.client}</span>
                          <span>·</span>
                          <span>{cited.project}</span>
                        </div>
                        <p className="font-heading text-[14px] font-semibold text-text-primary group-hover:text-accent transition-colors">
                          {cited.title}
                        </p>
                        <p className="text-[12px] text-text-secondary font-mono mt-0.5">
                          {cited.impact}
                        </p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-text-muted group-hover:text-accent shrink-0 mt-1" />
                    </div>
                  ))}
                </div>
              )}

              <span className="text-[12px] text-text-muted font-mono block px-1">
                {msg.timestamp}
              </span>
            </div>

            {msg.sender === "user" && (
              <div className="w-6 h-6 rounded-[6px] bg-elevated border border-border-strong flex items-center justify-center text-text-primary shrink-0 mt-0.5">
                <User className="w-3.5 h-3.5" />
              </div>
            )}
          </div>
        ))}

        {isTyping && (
          <div className="flex gap-3 items-center text-text-secondary italic text-[13px]">
            <div className="w-6 h-6 rounded-[6px] bg-accent-subtle border border-border flex items-center justify-center text-accent shrink-0">
              <Bot className="w-3.5 h-3.5" />
            </div>
            <span>First Mate está analizando bitácora y productos...</span>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="p-3 bg-elevated border-t border-border">
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              activeTab === "products"
                ? "Pregunta sobre arquitectura SaaS, stacks o productos..."
                : t.firstMate.placeholder
            }
            className="flex-1 bg-canvas border border-border rounded-[6px] px-3.5 py-2 text-[14px] text-text-primary placeholder-text-muted focus:outline-none focus:border-border-strong"
          />
          <button
            onClick={() => handleSendMessage()}
            disabled={!inputValue.trim() || isTyping}
            className="p-2 bg-accent hover:bg-accent-hover disabled:opacity-40 text-accent-text rounded-[6px] transition-all shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
