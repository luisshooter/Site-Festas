import Thunderstrike from "@/components/originkit/ui/thunderstrike";

// Fundo fixo (cobre sempre o viewport inteiro, independente do scroll) —
// o resto do conteúdo da página é renderizado por cima (z-10), então o
// raio continua "rodando" atrás enquanto o usuário rola até o final.
export function SiteBackground() {
  return (
    <div className="fixed inset-0 z-0">
      <Thunderstrike />
      <div className="absolute inset-0 bg-background/55" />
    </div>
  );
}
