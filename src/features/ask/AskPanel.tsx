"use client";

import { useId, useState } from "react";
import { postJson } from "@/lib/api/client";
import type { AskRequest, AskResponse } from "@/lib/api/contracts";
import { useLanguage } from "@/features/i18n/LanguageProvider";
import styles from "./AskPanel.module.css";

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

/** "Ask Smogline" as its own tab: a question field, suggested questions, and answers that show what was checked. */
export function AskPanel({ context }: { context: AskRequest["context"] }) {
  const { t, language } = useLanguage();
  const id = useId();
  const [question, setQuestion] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [status, setStatus] = useState<"idle" | "busy" | "error">("idle");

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
    <div className={styles.grid}>
      <div className={styles.main}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void ask(question);
          }}
          className={styles.form}
        >
          <label htmlFor={`${id}-q`}>{t("askLabel")}</label>
          <textarea
            id={`${id}-q`}
            rows={3}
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
        <div className={styles.answers} aria-live="polite" aria-busy={status === "busy"}>
          {status === "busy" ? <p className="muted">{t("askWorking")}</p> : null}
          {status === "error" ? <p role="alert">{t("askFailed")}</p> : null}
          {[...turns].reverse().map((turn, i) => (
            <article key={turns.length - i} className={styles.turn}>
              <h3 className={styles.q}>{turn.q}</h3>
              <p>{turn.answer.answer}</p>
              {turn.answer.checked.length > 0 ? (
                <p className={styles.checked}>{`${t("askChecked")}: ${turn.answer.checked.join(" · ")}`}</p>
              ) : null}
              {turn.answer.source === "fallback" ? <p className={styles.checked}>{t("askNoNumbers")}</p> : null}
            </article>
          ))}
        </div>
      </div>
      <aside className={styles.side} aria-labelledby={`${id}-suggest`}>
        <h3 id={`${id}-suggest`} className="smallcaps">
          {t("askSuggest")}
        </h3>
        <ul className={styles.chips}>
          {suggestions.map((s) => (
            <li key={s}>
              <button type="button" className={styles.chip} onClick={() => void ask(s)}>
                {s}
              </button>
            </li>
          ))}
        </ul>
        <p className={styles.note}>{t("askIntro")}</p>
      </aside>
    </div>
  );
}
