import type { TimelineHour } from "@/lib/engine/types";
import { hourLabel } from "@/lib/format";

interface Props {
  hours: TimelineHour[];
  caption: string;
  describeCategory: (hour: TimelineHour) => string;
}

/** The timeline as a table, visible only to screen readers (and in print). */
export function TimelineTable({ hours, caption, describeCategory }: Props) {
  return (
    <table className="visually-hidden">
      <caption>{caption}</caption>
      <thead>
        <tr>
          <th scope="col">Hour</th>
          <th scope="col">PM2.5 (µg/m³)</th>
          <th scope="col">Category</th>
        </tr>
      </thead>
      <tbody>
        {hours.map((h) => (
          <tr key={h.hour}>
            <th scope="row">{hourLabel(h.hour)}</th>
            <td>{h.pm25 ?? "–"}</td>
            <td>{describeCategory(h)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
