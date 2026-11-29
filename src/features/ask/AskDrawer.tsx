"use client";

import { useEffect, useId, useRef, useState } from "react";
import { postJson } from "@/lib/api/client";
import type { AskRequest, AskResponse } from "@/lib/api/contracts";
import { useLanguage } from "@/features/i18n/LanguageProvider";
import { useFocusTrap } from "@/features/ask/useFocusTrap";
import styles from "./AskDrawer.module.css";

const MAX_CHARS = 400;
const SUGGESTIONS = {
  en: [
    "Is a mask needed for the school walk?",
    "When should we go to the park today?",
    "Is the metro worth it instead of driving?",
  ],
  hi: ["क्या स्कूल जाते समय मास्क ज़रूरी है?", "आज पार्क कब जाना ठीक रहेगा?", "क्या गाड़ी की जगह मेट्रो लेना ठीक है?"],
} as const;

interface Turn {
  q: string;
  answer: AskResponse;
}

/** "Ask Smogline": a side drawer (bottom sheet on phones) for follow-up questions, answered with the engine's tools. */
export function AskDrawer({ context, onClose }: { context: AskRequest["context"]; onClose: () => void }) {
  const { t, language } = useLanguage();
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const [question, setQuestion] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [status, setStatus] = useState<"idle" | "busy" | "error">("idle");
  useFocusTrap(panel, onClose);
  useEffect(() => field.current?.focus(), []);

  const ask = async (text: string) => {
    const q = text.trim();
    if (q.length < 3 || status === "busy") return;
    setStatus("busy");
    try {
      const history = turns.slice(-3).map((turn) => ({ q: turn.q, a: turn.answer.answer }));
      const answer = await postJson<AskResponse>("/api/ask", {
        question: q,
        history,
        context: { ...context, profile: { ...context.profile, language } },
      });
      setTurns((all) => [...all, { q, answer }]);
      setQuestion("");
      setStatus("idle");
    } catch {
      setStatus("error");
    }
  };

  const latest = turns[turns.length - 1];
  const suggestions = latest ? latest.answer.followUps : SUGGESTIONS[language];
  return (
    <div className={styles.backdrop}>
      <div ref={panel} role="dialog" aria-modal="true" aria-labelledby={`${id}-title`} className={styles.panel}>
        <div className={styles.head}>
          <h2 id={`${id}-title`}>{t("askTitle")}</h2>
          <button type="button" className={styles.close} onClick={onClose}>
            {t("askClose")}
          </button>
        </div>
        <div className={styles.answers} aria-live="polite" aria-busy={status === "busy"}>
          {turns.map((turn, i) => (
            <article key={i} className={styles.turn}>
              <p className={styles.q}>{turn.q}</p>
              <p>{turn.answer.answer}</p>
              {turn.answer.checked.length > 0 ? (
                <p className={styles.checked}>{`${t("askChecked")}: ${turn.answer.checked.join(" · ")}`}</p>
              ) : null}
              {turn.answer.source === "fallback" ? <p className={styles.checked}>{t("askNoNumbers")}</p> : null}
            </article>
          ))}
          {status === "busy" ? <p>{t("askWorking")}</p> : null}
          {status === "error" ? <p role="alert">{t("askFailed")}</p> : null}
        </div>
        <p className="smallcaps">{t("askSuggest")}</p>
        <ul className={styles.chips}>
          {suggestions.map((s) => (
            <li key={s}>
              <button type="button" className={styles.chip} onClick={() => void ask(s)}>
                {s}
              </button>
            </li>
          ))}
        </ul>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void ask(question);
          }}
          className={styles.form}
        >
          <label htmlFor={`${id}-q`}>{t("askLabel")}</label>
          <textarea
            ref={field}
            id={`${id}-q`}
            rows={2}
            maxLength={MAX_CHARS}
            value={question}
            aria-describedby={`${id}-count`}
            onChange={(e) => setQuestion(e.currentTarget.value)}
          />
          <div className={styles.formRow}>
            <span id={`${id}-count`} className="mono muted">{`${question.length}/${MAX_CHARS}`}</span>
            <button type="submit" className={styles.send} aria-disabled={status === "busy"}>
              {t("askSend")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
