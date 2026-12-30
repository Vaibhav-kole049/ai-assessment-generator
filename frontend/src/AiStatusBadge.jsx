import { useEffect, useState } from "react";
import { apiFetch } from "./Api";

function AiStatusBadge() {
  const [status, setStatus] = useState(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await apiFetch(
          "http://localhost:8080/api/assessments/ai-status",
        );
        if (res.ok && active) {
          setStatus(await res.json());
        }
      } catch {
        // Non-blocking status hint
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  if (!status) return null;

  const isGemini = status.provider === "gemini";

  return (
    <div className={`ai-status-pill ${isGemini ? "gemini" : "ollama"}`}>
      <span className="ai-status-dot" />
      {isGemini ? (
        <span>
          AI Engine: <strong>Gemini Flash</strong> ({status.model})
        </span>
      ) : (
        <span>
          AI Engine: <strong>Ollama Local</strong> ({status.model}) — set{" "}
          <code>GEMINI_API_KEY</code> to switch to Gemini Flash
        </span>
      )}
    </div>
  );
}

export default AiStatusBadge;
