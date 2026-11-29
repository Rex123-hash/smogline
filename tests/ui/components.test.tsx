// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AskPanel } from "@/features/ask/AskPanel";
import { LanguageProvider } from "@/features/i18n/LanguageProvider";
import { LanguageToggle } from "@/features/i18n/LanguageToggle";
import { PlanTabs, tabFromHash, type PlanTab } from "@/features/plan/PlanTabs";
import { ProfileForm } from "@/features/profile/ProfileForm";
import { Timeline } from "@/features/timeline/Timeline";
import { findWindows } from "@/lib/engine/windows";
import { DEFAULT_PROFILE } from "@/lib/profile/schema";
import { delhiDay } from "../support/builders";

const wrap = (ui: ReactNode) => render(<LanguageProvider>{ui}</LanguageProvider>);

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Timeline", () => {
  const hours = delhiDay();

  it("moves between hours with the arrow keys and announces each value (roving tabindex)", async () => {
    wrap(<Timeline hours={hours} windows={findWindows(hours, 0)} />);
    const first = screen.getByRole("button", { name: "12 am, PM2.5 320, Severe" });
    expect(first).toHaveAttribute("tabindex", "0");
    act(() => first.focus());
    await userEvent.keyboard("{ArrowRight}");
    const second = screen.getByRole("button", { name: "1 am, PM2.5 330, Severe" });
    expect(second).toHaveFocus();
    expect(second).toHaveAttribute("tabindex", "0");
    expect(first).toHaveAttribute("tabindex", "-1");
    await userEvent.keyboard("{End}");
    expect(screen.getByRole("button", { name: "11 pm, PM2.5 329, Severe" })).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("button", { name: /^12 am/ })).toHaveFocus();
  });

  it("mirrors the strip in a table and names the cleanest and worst windows", () => {
    wrap(<Timeline hours={hours} windows={findWindows(hours, 0)} />);
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getAllByRole("row")).toHaveLength(25);
    expect(screen.getByText("Cleanest: 2–4 pm · PM2.5 163")).toBeInTheDocument();
    expect(screen.getByText(/^Worst: 6–9 am/)).toBeInTheDocument();
  });
});

function TabsHarness({ onChange }: { onChange: (tab: PlanTab) => void }) {
  const [active, setActive] = useState<PlanTab>("overview");
  return (
    <PlanTabs
      active={active}
      onChange={(tab) => {
        setActive(tab);
        onChange(tab);
      }}
      actions={null}
    />
  );
}

describe("PlanTabs", () => {
  it("is a keyboard tab list: arrows move between tabs and select them", async () => {
    const onChange = vi.fn();
    wrap(<TabsHarness onChange={onChange} />);
    const overview = screen.getByRole("tab", { name: "Overview" });
    expect(overview).toHaveAttribute("aria-selected", "true");
    expect(overview).toHaveAttribute("aria-controls", "panel-overview");
    expect(screen.getByRole("tab", { name: "Your day" })).toHaveAttribute("tabindex", "-1");
    act(() => overview.focus());
    await userEvent.keyboard("{ArrowRight}");
    expect(onChange).toHaveBeenLastCalledWith("day");
    await userEvent.keyboard("{End}");
    expect(onChange).toHaveBeenLastCalledWith("ask");
    await userEvent.keyboard("{ArrowLeft}");
    expect(onChange).toHaveBeenLastCalledWith("swaps");
    await userEvent.click(screen.getByRole("tab", { name: "Ask Smogline" }));
    expect(onChange).toHaveBeenLastCalledWith("ask");
  });

  it("reads the tab from the URL hash, defaulting to Overview", () => {
    expect(tabFromHash("#swaps")).toBe("swaps");
    expect(tabFromHash("#nope")).toBe("overview");
    expect(tabFromHash("")).toBe("overview");
  });
});

describe("AskPanel", () => {
  const context = { lat: 28.74, lon: 77.07, placeName: "Rohini", day: "today" as const, profile: DEFAULT_PROFILE };

  it("shows the answer and what was checked in a live region", async () => {
    const answer = {
      answer: "Go at 2 pm.",
      followUps: ["Next?"],
      checked: ["Compared 7 am with 2 pm"],
      source: "gemini",
    };
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(answer), { status: 200 })));
    wrap(<AskPanel context={context} />);
    await userEvent.type(screen.getByLabelText("Your question about the air or your plan"), "When to walk?");
    expect(screen.getByText("13/400")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Ask" }));
    expect(await screen.findByText("Go at 2 pm.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "When to walk?" })).toBeInTheDocument();
    expect(screen.getByText("Checked: Compared 7 am with 2 pm")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next?" })).toBeInTheDocument();
  });

  it("says so politely when the AI helper is busy", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 503 })));
    wrap(<AskPanel context={context} />);
    await userEvent.click(screen.getByRole("button", { name: "Is a mask needed for the school walk?" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("The AI helper is busy");
  });
});

describe("ProfileForm", () => {
  it("steps through Household, Getting around and Home, moving focus to each step heading", async () => {
    const onChange = vi.fn();
    wrap(<ProfileForm profile={DEFAULT_PROFILE} onChange={onChange} onSubmit={vi.fn()} error={null} />);
    expect(screen.getByText("Step 1 of 3")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "More Children" }));
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ members: { adults: 2, children: 3, elderly: 1 } }));
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => expect(screen.getByRole("heading", { name: "Getting around" })).toHaveFocus());
    expect(screen.getByRole("radio", { name: "Car" })).toBeChecked();
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("checkbox", { name: "We have an air purifier" })).not.toBeChecked();
  });

  it("links the error to the form and submits with Enter", () => {
    const onSubmit = vi.fn();
    wrap(
      <ProfileForm profile={DEFAULT_PROFILE} onChange={vi.fn()} onSubmit={onSubmit} error="Choose a place first." />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Choose a place first.");
    fireEvent.submit(screen.getByRole("button", { name: "Make my plan" }).closest("form")!);
    expect(onSubmit).toHaveBeenCalled();
  });
});

describe("LanguageToggle", () => {
  it("switches the interface to Hindi and sets the page language", async () => {
    wrap(<LanguageToggle />);
    await userEvent.click(screen.getByRole("button", { name: "पूरा ऐप हिंदी में देखें" }));
    expect(document.documentElement.lang).toBe("hi");
    expect(screen.getByRole("button", { name: "Switch the whole app to English" })).toHaveTextContent("English");
  });
});
