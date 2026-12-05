import WebSocket, { type RawData } from "ws";

const LIVE_API_ENDPOINT =
  "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent";

export interface VoiceTesterEvents {
  onAudioChunk: (voice: string, base64Pcm: string) => void;
  onComplete: (voice: string) => void;
  onError: (voice: string, error: string) => void;
}

export interface VoiceTesterOptions {
  endpoint?: string;
  timeoutMs?: number;
}

export class VoiceTester {
  private socket: WebSocket | undefined;
  private currentVoice: string | undefined;
  private active = false;
  private timeoutTimer: NodeJS.Timeout | undefined;
  // In-memory cache for tested voices: voice -> array of base64 chunks
  private readonly cache = new Map<string, string[]>();

  public constructor(private readonly options: VoiceTesterOptions = {}) {}

  public isTesting(): boolean {
    return this.active;
  }

  public getCurrentVoice(): string | undefined {
    return this.currentVoice;
  }

  public getCache(voice: string): readonly string[] | undefined {
    return this.cache.get(voice);
  }

  public setCache(voice: string, chunks: string[]): void {
    this.cache.set(voice, chunks);
  }

  public clearCache(): void {
    this.cache.clear();
  }

  public stop(): void {
    this.active = false;
    this.currentVoice = undefined;
    if (this.timeoutTimer) {
      clearTimeout(this.timeoutTimer);
      this.timeoutTimer = undefined;
    }
    if (this.socket) {
      const s = this.socket;
      this.socket = undefined;
      try {
        s.terminate();
      } catch {
        // ignore
      }
    }
  }

  public test(voice: string, apiKey: string, events: VoiceTesterEvents): void {
    this.stop();
    this.active = true;
    this.currentVoice = voice;

    // Fast-path: serve from cache if available
    const cached = this.cache.get(voice);
    if (cached && cached.length > 0) {
      for (const chunk of cached) {
        events.onAudioChunk(voice, chunk);
      }
      this.active = false;
      this.currentVoice = undefined;
      events.onComplete(voice);
      return;
    }

    const collectedChunks: string[] = [];
    const baseEndpoint = this.options.endpoint ?? LIVE_API_ENDPOINT;
    const url = `${baseEndpoint}?key=${encodeURIComponent(apiKey)}`;
    const socket = new WebSocket(url);
    this.socket = socket;

    this.timeoutTimer = setTimeout(() => {
      if (this.socket === socket && this.active) {
        this.stop();
        events.onError(voice, "Voice preview timed out. Check your network or API key.");
      }
    }, this.options.timeoutMs ?? 15_000);

    socket.on("open", () => {
      if (this.socket !== socket || !this.active) return;
      const setupMessage = {
        setup: {
          model: "models/gemini-3.1-flash-live-preview",
          generationConfig: {
            responseModalities: ["AUDIO"],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: {
                  voiceName: voice
                }
              }
            }
          },
          systemInstruction: {
            parts: [
              {
                text: "You are Gemini voice preview assistant. Respond immediately with a short, friendly one-sentence spoken greeting demonstrating this voice. Do not include markdown or reasoning."
              }
            ]
          }
        }
      };
      socket.send(JSON.stringify(setupMessage));
    });

    socket.on("message", (data: RawData) => {
      if (this.socket !== socket || !this.active) return;
      try {
        let jsonText: string;
        if (Array.isArray(data)) {
          jsonText = Buffer.concat(data).toString("utf8");
        } else if (data instanceof ArrayBuffer) {
          jsonText = Buffer.from(new Uint8Array(data)).toString("utf8");
        } else {
          jsonText = data.toString("utf8");
        }
        const payload = JSON.parse(jsonText) as {
          error?: { message?: string; status?: string };
          setupComplete?: boolean;
          serverContent?: {
            modelTurn?: {
              parts?: Array<{
                inlineData?: { data?: string; mimeType?: string };
                text?: string;
              }>;
            };
            turnComplete?: boolean;
          };
        };

        if (payload.error) {
          this.stop();
          events.onError(voice, payload.error.message ?? "Gemini returned an error.");
          return;
        }

        if (payload.setupComplete) {
          const turn = {
            clientContent: {
              turns: [
                {
                  role: "user",
                  parts: [
                    {
                      text: `Hello! Please say a brief one-sentence greeting to demonstrate the ${voice} voice.`
                    }
                  ]
                }
              ],
              turnComplete: true
            }
          };
          socket.send(JSON.stringify(turn));
          return;
        }

        const serverContent = payload.serverContent;
        if (serverContent?.modelTurn?.parts) {
          for (const part of serverContent.modelTurn.parts) {
            if (
              part.inlineData?.data &&
              (part.inlineData.mimeType ?? "audio/pcm").startsWith("audio/pcm")
            ) {
              collectedChunks.push(part.inlineData.data);
              events.onAudioChunk(voice, part.inlineData.data);
            }
          }
        }

        if (serverContent?.turnComplete) {
          if (collectedChunks.length > 0) {
            this.cache.set(voice, collectedChunks);
          }
          this.stop();
          events.onComplete(voice);
        }
      } catch {
        this.stop();
        events.onError(voice, "Failed to parse voice preview data.");
      }
    });

    socket.on("error", (err: Error) => {
      if (this.socket !== socket || !this.active) return;
      this.stop();
      events.onError(voice, err.message || "Connection error during voice preview.");
    });

    socket.on("close", () => {
      if (this.socket === socket && this.active) {
        if (collectedChunks.length > 0) {
          this.cache.set(voice, collectedChunks);
          this.stop();
          events.onComplete(voice);
        } else {
          this.stop();
          events.onError(voice, "Voice preview connection closed.");
        }
      }
    });
  }
}
