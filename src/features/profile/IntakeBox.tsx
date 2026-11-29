"use client";

import { useId, useState } from "react";
import { postJson } from "@/lib/api/client";
import type { IntakeResponse } from "@/lib/api/contracts";
import type { Profile } from "@/lib/profile/schema";
import { useLanguage } from "@/features/i18n/LanguageProvider";
import styles from "./IntakeBox.module.css";

/** "Describe your household in one line": Gemini pre-fills the form, and the user checks it before planning. */
export function IntakeBox({ onProfile }: { onProfile: (profile: Profile) => void }) {
  const { t, language } = useLanguage();
  const id = useId();
  const [text, setText] = useState("");
  const [state, setState] = useState<{ status: "idle" | "busy" | "done" | "error"; understood: string[] }>({
    status: "idle",
    understood: [],
  });

  const run = async () => {
    if (text.trim().length < 5) return;
    setState({ status: "busy", understood: [] });
    try {
      const result = await postJson<IntakeResponse>("/api/intake", { text, language });
      onProfile(result.profile);
      setState({ status: "done", understood: result.understood });
    } catch {
      setState({ status: "error", understood: [] });
    }
  };

  return (
    <section className={styles.box} aria-labelledby={`${id}-title`}>
      <h3 id={`${id}-title`}>{t("describeTitle")}</h3>
      <label htmlFor={`${id}-text`} className={styles.label}>
        {t("describeLabel")}
      </label>
      <textarea
        id={`${id}-text`}
        rows={2}
        maxLength={500}
        value={text}
        onChange={(e) => setText(e.currentTarget.value)}
        className={styles.text}
      />
      <button
        type="button"
        className={styles.button}
        onClick={() => void run()}
        disabled={state.status === "busy"}
        aria-busy={state.status === "busy"}
      >
        {state.status === "busy" ? t("describeWorking") : t("describeButton")}
      </button>
      <div role="status" aria-live="polite" className={styles.result}>
        {state.status === "done" ? (
          <>
            <p>{t("describeDone")}</p>
            <ul>
              {state.understood.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </>
        ) : null}
        {state.status === "error" ? <p>{t("describeFailed")}</p> : null}
      </div>
    </section>
  );
}
