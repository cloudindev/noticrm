import { describe, expect, it } from "vitest";
import { isStage, LEAD_STAGES, OPEN_STAGES, PIPELINE_STAGES, stageColor, stageLabel, stageProbability } from "@/features/leads/constants";

describe("lead stages", () => {
  it("defines the pipeline in order with increasing probability up to WON", () => {
    expect(PIPELINE_STAGES).toEqual(["LEAD", "PROSPECTING", "QUALIFIED", "PROPOSAL", "NEGOTIATION", "WON", "LOST"]);
    const open = LEAD_STAGES.filter((s) => OPEN_STAGES.includes(s.id)).map((s) => s.probability);
    expect(open).toEqual([...open].sort((a, b) => a - b));
    expect(stageProbability("WON")).toBe(100);
    expect(stageProbability("LOST")).toBe(0);
  });

  it("open stages exclude the closed ones", () => {
    expect(OPEN_STAGES).not.toContain("WON");
    expect(OPEN_STAGES).not.toContain("LOST");
    expect(OPEN_STAGES.every((s) => PIPELINE_STAGES.includes(s))).toBe(true);
  });

  it("labels, colors and probabilities by id", () => {
    expect(stageLabel("PROPOSAL")).toBe("Propuesta enviada");
    expect(stageColor("WON")).toBe("bg-green-500");
    expect(stageProbability("NEGOTIATION")).toBe(75);
  });

  it("falls back safely for unknown ids", () => {
    expect(stageLabel("ARCHIVED")).toBe("ARCHIVED");
    expect(stageColor("ARCHIVED")).toBe("bg-zinc-400");
    expect(stageProbability("ARCHIVED")).toBe(0);
  });

  it("isStage is a strict, case-sensitive guard", () => {
    for (const s of PIPELINE_STAGES) expect(isStage(s)).toBe(true);
    expect(isStage("won")).toBe(false);
    expect(isStage("")).toBe(false);
    expect(isStage("Ganada")).toBe(false);
  });
});
