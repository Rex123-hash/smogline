import styles from "./Plan.module.css";

/** Loading state shaped like the finished plan (headline, timeline, rows), not a spinner. */
export function PlanSkeleton({ label }: { label: string }) {
  return (
    <div aria-busy="true" className={styles.skeleton}>
      <p role="status">{label}</p>
      <div className={styles.skHeadline} />
      <div className={styles.skTimeline} />
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className={styles.skRow} />
      ))}
    </div>
  );
}
