import React from "react";
import { Plus, Rocket } from "lucide-react";
import { LogEntry, Product } from "../../types";
import { ProductCard } from "../ProductCard";

interface TimelineProductsTabProps {
  products: Product[];
  logs: LogEntry[];
  onOpenNewProduct?: () => void;
  onEditProduct?: (product: Product) => void;
  onDeleteProduct?: (id: string) => void;
  onToggleProductPublic?: (id: string) => void;
}

export const TimelineProductsTab: React.FC<TimelineProductsTabProps> = ({
  products,
  logs,
  onOpenNewProduct,
  onEditProduct,
  onDeleteProduct,
  onToggleProductPublic,
}) => {
  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-panel border border-border rounded-[12px] shadow-sm">
        <div>
          <h2 className="text-[22px] leading-[1.2] tracking-[-0.01em] font-heading font-semibold text-text-primary flex items-center gap-2">
            <Rocket className="w-5 h-5 text-accent shrink-0" />
            <span>Gestión de Productos & Showcase ({products.length})</span>
          </h2>
          <p className="text-sm text-text-secondary mt-1">
            Registra tus aplicaciones, librerías y SaaS, define su stack tecnológico y vincúlalas con
            tus logros de arquitectura (Metodología Google XYZ).
          </p>
        </div>

        {onOpenNewProduct && (
          <button
            type="button"
            onClick={onOpenNewProduct}
            className="px-4 py-2 bg-accent hover:bg-accent-hover text-accent-text font-semibold text-[13px] rounded-[9px] flex items-center gap-1.5 shadow-sm transition-colors self-start sm:self-auto whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>+ Nuevo Producto</span>
          </button>
        )}
      </div>

      {products.length === 0 ? (
        <div className="p-12 text-center border border-dashed border-border-strong rounded-[12px] bg-panel space-y-3">
          <Rocket className="w-9 h-9 text-accent mx-auto" />
          <p className="text-[16px] font-heading font-semibold text-text-primary">
            Aún no has registrado productos en tu bitácora
          </p>
          <p className="text-sm text-text-secondary max-w-md mx-auto leading-[1.5]">
            Muestra tus proyectos personales, SaaS, widgets y MVPs con sus capturas de pantalla,
            repositorios y viñetas de logros técnicos.
          </p>
          {onOpenNewProduct && (
            <button
              type="button"
              onClick={onOpenNewProduct}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-accent hover:bg-accent-hover text-accent-text font-semibold rounded-[9px] text-[13px] transition-colors shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>Crear Primer Producto</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-6">
          {products.map((prod) => {
            const relatedLogs = logs.filter((l) => prod.relatedAchievementIds?.includes(l.id));
            return (
              <ProductCard
                key={prod.id}
                product={prod}
                relatedLogs={relatedLogs}
                isOwner={true}
                onEdit={onEditProduct}
                onDelete={onDeleteProduct}
                onTogglePublic={onToggleProductPublic}
              />
            );
          })}
        </div>
      )}
    </div>
  );
};
