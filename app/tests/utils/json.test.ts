import { describe, expect, it } from "vitest";

import { formatJson } from "@/utils/json";

describe("formatJson", () => {
  it.each([
    ["nested item", { id: "1", tags: ["a", "b"], address: { geo: { lat: 1.5, lng: -2 }, lines: [{ n: 1 }, []] } }],
    ["empty containers", { map: {}, list: [], nested: [{}, [[]]] }],
    ["strings with JSON syntax", { 'k{"}:,': '{"a": [1,  2]}, \\ "quoted" \\', b: "\\\\", c: "// \n\t" }],
    ["unicode", { नाम: "काठमाडौं 🏔️", nbsp: "\u00a0\u2028" }],
    ["literals", [true, false, null, 0, "", -1.25]],
    ["top level string", "a b"],
    ["top level empty object", {}],
  ])("equals JSON.stringify with 2 spaces: %s", (_, value) => {
    const expected = JSON.stringify(value, null, 2);

    expect(formatJson(JSON.stringify(value))).toBe(expected);
    expect(formatJson(JSON.stringify(value, null, "\t"))).toBe(expected);
    expect(formatJson(expected)).toBe(expected);
  });

  it.each([
    ["integers beyond 2^53", "12345678901234567890123456789012345678"],
    ["high precision decimals", "0.1234567890123456789012345678901234567"],
    ["exponents", "1e3"],
    ["signed exponents", "-1.50E+07"],
    ["trailing zeros", "1.0"],
    ["negative zero", "-0"],
    ["string escapes", String.raw`"\u0041\/\ud83d\ude00\"\\"`],
  ])("keeps %s exactly as typed", (_, literal) => {
    expect(formatJson(`{"a":${literal},"b":[${literal}]}`)).toBe(
      `{\n  "a": ${literal},\n  "b": [\n    ${literal}\n  ]\n}`,
    );
  });

  it("keeps duplicate and integer-like keys in the order typed", () => {
    expect(formatJson('{"b":1,"2":2,"1":3,"b":4}')).toBe('{\n  "b": 1,\n  "2": 2,\n  "1": 3,\n  "b": 4\n}');
  });

  it("collapses whitespace in empty containers and around the document", () => {
    expect(formatJson('\r\n { "a" : { \n } ,\t"b" : [ ] } \n\n')).toBe('{\n  "a": {},\n  "b": []\n}');
  });

  it("handles a string as large as a DynamoDB item", () => {
    const text = JSON.stringify({ a: 'x "y" \\ '.repeat(50_000) });

    expect(formatJson(text)).toBe(JSON.stringify(JSON.parse(text), null, 2));
  });

  it.each(["", "  ", "{", '{"a":1,}', "{a:1}", "{'a':1}", '{"a":01}', '{"a":1} x', '{"a":"b}', "// c\n{}"])(
    "returns null for invalid JSON: %j",
    (text) => {
      expect(formatJson(text)).toBeNull();
    },
  );
});
