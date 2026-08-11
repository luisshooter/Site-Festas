"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, AlertTriangle, XCircle, Camera, ScanLine } from "lucide-react";
import { cn } from "@/lib/utils";

// NOTA HTTPS: câmera via `getUserMedia` só funciona em contexto seguro
// (HTTPS) em produção — `localhost`/`127.0.0.1` são exceção liberada pelos
// browsers em desenvolvimento. O Railway (ver `docs/ARCHITECTURE.md`) serve
// HTTPS por padrão, então isso não deveria ser um problema em produção; se
// o scanner não pedir permissão de câmera num ambiente novo, o primeiro
// suspeito é acesso via HTTP puro (ex: IP local sem TLS).
const READER_ELEMENT_ID = "admin-checkin-reader";
const RESULT_DISPLAY_MS = 2200;

type ScanOutcome = "valid" | "duplicate" | "invalid";

interface VerifyResponse {
  result: ScanOutcome;
  buyerName?: string;
  ticketTypeName?: string | null;
  checkedInAt?: string | null;
  error?: string;
}

interface FeedbackState {
  outcome: ScanOutcome;
  buyerName?: string;
  ticketTypeName?: string | null;
  checkedInAt?: string | null;
}

type CameraStatus = "starting" | "running" | "error";

/** Beep curto sintetizado via Web Audio API — sem depender de nenhum asset
 * de áudio estático. Only-valid usa um tom mais agudo/curto; duplicidade e
 * inválido usam um tom mais grave (opcional, nunca é a única pista — cor +
 * ícone + texto sempre acompanham). */
function playBeep(outcome: ScanOutcome) {
  try {
    const AudioCtx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = outcome === "valid" ? 880 : outcome === "duplicate" ? 440 : 220;
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start();
    oscillator.stop(ctx.currentTime + 0.25);
    oscillator.onended = () => ctx.close();
  } catch {
    // Áudio é só reforço opcional — nunca deve quebrar o fluxo de check-in.
  }
}

export function CheckinScanner() {
  const scannerRef = useRef<import("html5-qrcode").Html5Qrcode | null>(null);
  const busyRef = useRef(false);
  const [cameraStatus, setCameraStatus] = useState<CameraStatus>("starting");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);
  const [location, setLocation] = useState("");
  const [sessionCount, setSessionCount] = useState(0);
  // Ref espelhando `location` pra `handleDecoded` (ligado uma única vez no
  // mount, ver useEffect mais abaixo) sempre ler o valor mais recente sem
  // precisar reiniciar o scanner a cada tecla digitada. Sincronizado num
  // `useEffect` (nunca durante o render) — mutar `ref.current` direto no
  // corpo do componente quebra a regra `react-hooks/refs` do ESLint.
  const locationRef = useRef(location);
  useEffect(() => {
    locationRef.current = location;
  }, [location]);

  const handleDecoded = useCallback(async (decodedText: string) => {
    if (busyRef.current) return;
    busyRef.current = true;

    try {
      const res = await fetch("/api/tickets/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          signedPayload: decodedText,
          location: locationRef.current || undefined,
        }),
      });

      const data: VerifyResponse = await res.json();
      const outcome: ScanOutcome = res.ok && data.result ? data.result : "invalid";

      setFeedback({
        outcome,
        buyerName: data.buyerName,
        ticketTypeName: data.ticketTypeName,
        checkedInAt: data.checkedInAt,
      });
      playBeep(outcome);
      setSessionCount((n) => n + 1);
    } catch (err) {
      console.error("CheckinScanner: falha ao chamar /api/tickets/verify", err);
      setFeedback({ outcome: "invalid" });
      playBeep("invalid");
    } finally {
      window.setTimeout(() => {
        setFeedback(null);
        busyRef.current = false;
      }, RESULT_DISPLAY_MS);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function start() {
      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        if (cancelled) return;

        const scanner = new Html5Qrcode(READER_ELEMENT_ID, { verbose: false });
        scannerRef.current = scanner;

        await scanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 260, height: 260 }, aspectRatio: 1 },
          (decodedText) => {
            void handleDecoded(decodedText);
          },
          () => {
            // Callback de "nenhum QR encontrado neste frame" — disparado
            // continuamente enquanto a câmera procura um código. Não é erro.
          }
        );

        if (!cancelled) setCameraStatus("running");
      } catch (err) {
        console.error("CheckinScanner: falha ao iniciar a câmera", err);
        if (!cancelled) {
          setCameraStatus("error");
          setCameraError(
            err instanceof Error ? err.message : "Não foi possível acessar a câmera."
          );
        }
      }
    }

    start();

    return () => {
      cancelled = true;
      const scanner = scannerRef.current;
      if (scanner && scanner.isScanning) {
        scanner.stop().catch(() => {}).finally(() => scanner.clear());
      } else {
        scanner?.clear();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- handleDecoded é estável (useCallback sem deps externas mutáveis).
  }, []);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <label className="flex flex-1 flex-col gap-1.5 sm:max-w-xs">
          <span className="text-xs font-medium text-muted-foreground">
            Local / portão (opcional)
          </span>
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Ex: Portão 1"
            className="rounded-lg border border-input bg-input/10 px-3 py-2 text-sm text-foreground outline-none focus:border-ring focus:ring-3 focus:ring-ring/30"
          />
        </label>
        <p className="text-xs text-muted-foreground">
          Validados nesta sessão: <span className="font-semibold text-foreground">{sessionCount}</span>
        </p>
      </div>

      {/* `aspect-square` é obrigatório aqui: sem altura explícita, essa caixa
          só ganha altura quando o <video> do html5-qrcode é injetado (depois
          que a câmera de fato inicia) — enquanto isso (ou se a câmera falhar,
          ex: sem hardware/permissão), a caixa colapsa pra ~0px e os overlays
          de "iniciando"/"erro" (absolute inset-0) somem junto, mesmo
          existindo no DOM. */}
      <div className="relative mx-auto aspect-square w-full max-w-md overflow-hidden rounded-2xl border border-border bg-black">
        <div id={READER_ELEMENT_ID} className="w-full [&_video]:w-full [&_video]:h-full [&_video]:object-cover [&_video]:rounded-2xl" />

        {cameraStatus === "starting" ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-background/90 text-center">
            <Camera className="size-8 animate-pulse text-muted-foreground" />
            <p className="text-sm text-muted-foreground">Iniciando câmera…</p>
          </div>
        ) : null}

        {cameraStatus === "error" ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-background/95 px-6 text-center">
            <XCircle className="size-8 text-destructive" />
            <p className="text-sm font-semibold text-foreground">Câmera indisponível</p>
            <p className="text-xs text-muted-foreground">
              {cameraError} Verifique a permissão de câmera do navegador e se a página está
              sendo acessada via HTTPS.
            </p>
          </div>
        ) : null}

        {cameraStatus === "running" && !feedback ? (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="flex size-64 items-center justify-center rounded-2xl border-2 border-dashed border-white/40">
              <ScanLine className="size-8 text-white/50" />
            </div>
          </div>
        ) : null}

        {feedback ? <FeedbackOverlay feedback={feedback} /> : null}
      </div>

      <p className="text-center text-xs text-muted-foreground">
        Aponte a câmera para o QR Code do ingresso. A validação é automática — sem precisar
        tocar na tela.
      </p>
    </div>
  );
}

function FeedbackOverlay({ feedback }: { feedback: FeedbackState }) {
  const config = {
    valid: {
      className: "bg-primary text-primary-foreground",
      Icon: CheckCircle2,
      title: "Ingresso válido",
    },
    duplicate: {
      className: "bg-accent text-accent-foreground",
      Icon: AlertTriangle,
      title: "Ingresso já usado",
    },
    invalid: {
      className: "bg-destructive text-white",
      Icon: XCircle,
      title: "Ingresso inválido",
    },
  }[feedback.outcome];

  const { Icon } = config;

  return (
    <div
      role="status"
      aria-live="assertive"
      className={cn(
        "absolute inset-0 flex flex-col items-center justify-center gap-2 px-6 text-center",
        config.className
      )}
    >
      <Icon className="size-16" strokeWidth={2.5} />
      <p className="font-display text-2xl font-black uppercase">{config.title}</p>
      {feedback.buyerName ? (
        <p className="text-lg font-semibold">{feedback.buyerName}</p>
      ) : null}
      {feedback.outcome === "valid" && feedback.ticketTypeName ? (
        <p className="text-sm opacity-90">{feedback.ticketTypeName}</p>
      ) : null}
      {feedback.outcome === "duplicate" && feedback.checkedInAt ? (
        <p className="text-sm opacity-90">
          Já usado às{" "}
          {new Date(feedback.checkedInAt).toLocaleTimeString("pt-BR", {
            hour: "2-digit",
            minute: "2-digit",
            timeZone: "America/Sao_Paulo",
          })}
        </p>
      ) : null}
    </div>
  );
}
