import assert from "node:assert/strict";
import type { Vignette } from "@loomix/schema/vignettes";

type Requirement = Vignette["requirements"][number];
type Target = Requirement["target"];

export function positiveInteger(token: string | undefined): number {
  const value = Number(token);
  assert.ok(
    token && /^[1-9]\d*$/.test(token) && Number.isSafeInteger(value),
    `Invalid positive integer: ${token}`,
  );
  return value;
}

export function targetReader(tagId: (name: string) => number | undefined) {
  return (token: string): Target => {
    if (/^\d+$/.test(token)) return { itemId: positiveInteger(token) };
    const allTagIds = token.split("&").map((name) => {
      const id = tagId(name);
      assert.ok(id !== undefined, `Unknown vignette tag: ${name}`);
      return id;
    });
    assert.equal(new Set(allTagIds).size, allTagIds.length, `Repeated vignette tag: ${token}`);
    return { allTagIds };
  };
}

type ReadTarget = ReturnType<typeof targetReader>;

export function readEcologyCreature(id: number, raw: string | null): number | null {
  if (raw === null || raw === "") return null;
  const parts = raw.split(",");
  assert.ok(
    parts.length === 4 &&
      parts.every((part) => /^(0|[1-9]\d*)$/.test(part) && Number.isSafeInteger(Number(part))) &&
      Number(parts[0]) > 0,
    `Invalid vignette ecology 288.12 (${id}): ${raw}`,
  );
  return Number(parts[0]);
}

function requirements(text: string, target: ReadTarget, display: boolean) {
  return text
    .replace(/;$/, "")
    .split(";")
    .map((clause) => {
      const [condition, examplesText, ...rest] = clause.split(":");
      assert.ok(
        !rest.length && (display || examplesText === undefined),
        `Invalid vignette clause: ${clause}`,
      );
      const [kind, ...parts] = condition.split(",").map((part) => part.trim());
      assert.ok(kind === "1" || kind === "2", `Unknown vignette requirement: ${clause}`);
      const support = kind === "2" ? target(parts.shift() ?? "") : null;
      const [subject, quantity, areaText, ...extra] = parts;
      assert.ok(subject && !extra.length, `Invalid vignette requirement: ${clause}`);
      const dimensions = areaText?.match(/^([1-9]\d*)\*([1-9]\d*)$/);
      assert.ok(areaText === undefined || dimensions, `Invalid vignette area: ${clause}`);
      const examples: Requirement["examples"] = [];
      if (examplesText !== undefined) {
        const values = examplesText.split(",").map((value) => positiveInteger(value.trim()));
        assert.equal(values.length % 2, 0, `Invalid vignette examples: ${clause}`);
        for (let index = 0; index < values.length; index += 2)
          examples.push({ itemId: values[index], quantity: values[index + 1] });
      }
      return {
        target: target(subject),
        support,
        quantity: positiveInteger(quantity),
        area: dimensions
          ? { width: positiveInteger(dimensions[1]), height: positiveInteger(dimensions[2]) }
          : null,
        examples,
      };
    });
}

export function readRequirements(
  id: number,
  configuredText: string,
  displayedText: string,
  target: ReadTarget,
): Requirement[] {
  const configured = requirements(configuredText, target, false);
  const displayed = requirements(displayedText, target, true);
  assert.equal(displayed.length, configured.length, `Vignette requirement count ${id}`);
  return configured.map(({ quantity, examples: _examples, ...shape }, index) => {
    const { quantity: shown, examples, ...displayShape } = displayed[index];
    assert.deepEqual(shape, displayShape, `Vignette requirement shape ${id}:${index}`);
    return {
      ...shape,
      quantity: { configured: quantity, displayed: shown },
      examples,
    };
  });
}

export function verifyRequirementDifferences(
  templates: readonly Pick<Vignette, "id" | "requirements">[],
  target: ReadTarget,
) {
  const differences = templates.flatMap(({ id, requirements }) =>
    requirements
      .filter(({ quantity }) => quantity.configured !== quantity.displayed)
      .map(({ target, support, area, quantity }) => ({ id, target, support, area, quantity })),
  );
  assert.deepEqual(
    differences,
    [
      {
        id: 1007,
        target: target("座椅"),
        support: null,
        area: null,
        quantity: { configured: 3, displayed: 2 },
      },
    ],
    "请复核小栖地配置与展示的数量差异",
  );
}

export function readPlacementRules(
  ids: number[],
  objectRule: string | null,
  target: ReadTarget,
  text: (id: number) => Vignette["name"] | null,
): Vignette["placementRules"] {
  assert.equal(new Set(ids).size, ids.length, "Invalid vignette placement rule list");
  const objectIds = ids.filter((id) => id !== 1 && id !== 9 && id !== 10);
  for (const id of objectIds)
    assert.ok(id >= 2 && id <= 8, `Unknown vignette placement rule ${id}`);
  assert.equal(objectIds.length, objectRule ? 1 : 0, "Vignette object rule coverage");
  return objectIds.map((ruleId) => {
    const result = { ruleId, text: text(ruleId) };
    const [mode, ...objects] = (objectRule ?? "").split(",").map((part) => part.trim());
    if (ruleId === 4 || ruleId === 5) {
      assert.ok(
        mode === "2" && objects.length === 2 && objects[1] === "水域",
        `Invalid near-water rule: ${objectRule}`,
      );
      return { ...result, kind: "near-water", target: target(objects[0]) };
    }
    assert.ok(mode === "1" && objects.length >= 2, `Invalid adjacent rule: ${objectRule}`);
    return { ...result, kind: "adjacent", targets: objects.map(target) };
  });
}
