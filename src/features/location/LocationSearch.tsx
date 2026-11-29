"use client";

import { useId, useState, type KeyboardEvent } from "react";
import type { Place } from "@/lib/air/types";
import { GEO_OPTIONS, geoProblem, roundedPlace, type GeoProblem } from "@/lib/geo";
import { useLanguage } from "@/features/i18n/LanguageProvider";
import { usePlaceSearch } from "@/features/location/usePlaceSearch";
import styles from "./LocationSearch.module.css";

interface Props {
  place: Place | null;
  onSelect: (place: Place) => void;
}

const placeText = (p: Place) => (p.admin1 ? `${p.name}, ${p.admin1}` : p.name);

/** WAI-ARIA combobox for Indian places, plus "Use my location" (rounded to ~1 km before it is used). */
export function LocationSearch({ place, onSelect }: Props) {
  const { t } = useLanguage();
  const id = useId();
  const [query, setQuery] = useState(place ? placeText(place) : "");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [geoStatus, setGeoStatus] = useState<"idle" | "busy" | GeoProblem>("idle");
  const { places, status } = usePlaceSearch(query, open);

  const choose = (p: Place) => {
    onSelect(p);
    setQuery(placeText(p));
    setOpen(false);
    setActive(-1);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" && places.length > 0) {
      e.preventDefault();
      setOpen(true);
      setActive((a) => (a + 1) % places.length);
    } else if (e.key === "ArrowUp" && places.length > 0) {
      e.preventDefault();
      setActive((a) => (a <= 0 ? places.length - 1 : a - 1));
    } else if (e.key === "Enter" && open && places[active]) {
      e.preventDefault();
      choose(places[active]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  const locate = () => {
    if (!("geolocation" in navigator)) {
      setGeoStatus("unsupported");
      return;
    }
    setGeoStatus("busy");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setGeoStatus("idle");
        choose(roundedPlace(t("myLocation"), coords.latitude, coords.longitude));
      },
      (error) => setGeoStatus(geoProblem(error.code)),
      GEO_OPTIONS,
    );
  };

  const listId = `${id}-list`;
  const showList = open && places.length > 0;
  return (
    <div className={styles.wrap}>
      <label htmlFor={`${id}-input`}>{t("searchLabel")}</label>
      <p id={`${id}-hint`} className={styles.hint}>
        {t("searchHint")}
      </p>
      <div className={styles.field}>
        <input
          id={`${id}-input`}
          className={styles.input}
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-describedby={`${id}-hint ${id}-status`}
          aria-activedescendant={showList && active >= 0 ? `${id}-opt-${active}` : undefined}
          autoComplete="off"
          value={query}
          onChange={(e) => {
            setQuery(e.currentTarget.value);
            setOpen(true);
            setActive(-1);
          }}
          onKeyDown={onKeyDown}
        />
        <ul id={listId} role="listbox" className={styles.list} hidden={!showList} aria-label={t("searchLabel")}>
          {places.map((p, i) => (
            <li
              key={`${p.lat},${p.lon},${p.name}`}
              id={`${id}-opt-${i}`}
              role="option"
              aria-selected={i === active}
              className={styles.option}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(p)}
            >
              {placeText(p)}
            </li>
          ))}
        </ul>
      </div>
      <p id={`${id}-status`} className={styles.status} role="status">
        {open && status === "done" && places.length === 0 ? t("noMatches") : null}
        {status === "error" ? t("searchFailed") : null}
        {geoStatus === "busy" ? t("locating") : null}
        {geoStatus !== "idle" && geoStatus !== "busy" ? t(`geo_${geoStatus}`) : null}
      </p>
      <button type="button" className={styles.locate} onClick={locate}>
        {t("useLocation")}
      </button>
    </div>
  );
}
