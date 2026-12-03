import type { On, ToolGroupCall } from "claude-code";
import type { Engine } from "claude-code/testing";
import { expect, test } from "claude-code/testing";

const ENGINE_ROW = "engine row";
const TOOL_USE_ID_PROP = "tool_use_id";
const TWO_PATTERNS = /2 patterns/u;

const standInForEngine = (on: On): void => {
  on("ui.render", (engine, e) => {
    const { Text } = engine.ui.resolve(e);
    return <Text>{ENGINE_ROW}</Text>;
  });
};

const bashRow = (
  command: string,
  flags: {
    readonly isRunning?: boolean;
    readonly isExpanded?: boolean;
    readonly isInterrupted?: boolean;
  } = {},
) =>
  ({
    plugin: "tool-colors",
    component: "ToolUse",
    requestId: "call",
    props: {
      [TOOL_USE_ID_PROP]: "call",
      tool: "Bash",
      input: { command },
      isRunning: flags.isRunning ?? false,
      isErrored: false,
      isInterrupted: flags.isInterrupted ?? false,
      isExpanded: flags.isExpanded ?? false,
    },
  }) as const;

const call = (tool: string): ToolGroupCall => ({
  tool,
  input: {},
  isRunning: false,
  isErrored: false,
  isInterrupted: false,
});

const groupRow = (
  tools: readonly string[],
  flags: {
    readonly isActive?: boolean;
    readonly isExpanded?: boolean;
    readonly isCallsOnly?: boolean;
  } = {},
) =>
  ({
    plugin: "tool-colors",
    component: "ToolGroup",
    requestId: "group",
    props: {
      calls: tools.map(call),
      isActive: flags.isActive ?? false,
      isExpanded: flags.isExpanded ?? false,
      isCallsOnly: flags.isCallsOnly ?? true,
    },
  }) as const;

const highlightedSource = async (
  $: Engine,
  command: string,
): Promise<string | undefined> => {
  const ui = await $.ui.mount({ ...bashRow(command), surface: "terminal" });
  const code = await ui.find({ type: "Code" });
  await ui.unmount();
  return code?.text;
};

const textsOfBashRow = async (
  $: Engine,
  row: ReturnType<typeof bashRow>,
  surface: "terminal" | "desktop" = "terminal",
): Promise<string[]> => {
  const ui = await $.ui.mount({ ...row, surface });
  const texts = await ui.findAll({ type: "Text" });
  await ui.unmount();
  return texts.map((text) => text.text);
};

const textsOfGroupRow = async (
  $: Engine,
  row: ReturnType<typeof groupRow>,
  surface: "terminal" | "mobile" = "terminal",
): Promise<string[]> => {
  const ui = await $.ui.mount({ ...row, surface });
  const texts = await ui.findAll({ type: "Text" });
  await ui.unmount();
  return texts.map((text) => text.text);
};

const separatesProgramFromArguments = async (
  $: Engine,
  on: On,
): Promise<void> => {
  standInForEngine(on);
  const ui = await $.ui.mount({
    ...bashRow("git status --short"),
    surface: "terminal",
  });
  const program = await ui.find({ type: "Text", text: "git" });
  const code = await ui.find({ type: "Code" });
  await ui.unmount();
  expect(program?.props.color).toBe("success");
  expect(code?.text).toBe("status --short");
};

const highlightsKeywordsWhole = async ($: Engine, on: On): Promise<void> => {
  standInForEngine(on);
  const loop = "for f in *; do wc -c $f; done";
  const assignment = "FOO=1 make";
  expect(await highlightedSource($, loop)).toBe(loop);
  expect(await highlightedSource($, assignment)).toBe(assignment);
};

const shortensMultilineCommands = async ($: Engine, on: On): Promise<void> => {
  standInForEngine(on);
  expect(await highlightedSource($, "echo one\necho two\n")).toBe("one …");
};

const reportsRunningCommand = async ($: Engine, on: On): Promise<void> => {
  standInForEngine(on);
  const texts = await textsOfBashRow(
    $,
    bashRow("sleep 5", { isRunning: true }),
  );
  expect(texts).toContain("Running");
};

const leavesOtherBashRowsAlone = async ($: Engine, on: On): Promise<void> => {
  standInForEngine(on);
  const expanded = await textsOfBashRow($, bashRow("ls", { isExpanded: true }));
  const interrupted = await textsOfBashRow(
    $,
    bashRow("ls", { isInterrupted: true }),
  );
  const desktop = await textsOfBashRow($, bashRow("ls"), "desktop");
  expect([expanded, interrupted, desktop]).toEqual([
    [ENGINE_ROW],
    [ENGINE_ROW],
    [ENGINE_ROW],
  ]);
};

const leavesOtherGroupsAlone = async ($: Engine, on: On): Promise<void> => {
  standInForEngine(on);
  const expanded = await textsOfGroupRow(
    $,
    groupRow(["Read"], { isExpanded: true }),
  );
  const mixed = await textsOfGroupRow(
    $,
    groupRow(["Read"], { isCallsOnly: false }),
  );
  const unknown = await textsOfGroupRow($, groupRow(["SomeOtherTool"]));
  const mobile = await textsOfGroupRow($, groupRow(["Read"]), "mobile");
  expect([expanded, mixed, unknown, mobile]).toEqual([
    [ENGINE_ROW],
    [ENGINE_ROW],
    [ENGINE_ROW],
    [ENGINE_ROW],
  ]);
};

const colorsEachKindOfWork = async ($: Engine, on: On): Promise<void> => {
  standInForEngine(on);
  const ui = await $.ui.mount({
    ...groupRow(["Grep", "Glob", "Read"]),
    surface: "terminal",
  });
  const texts = await ui.findAll({ type: "Text" });
  const counted = await ui.find({ type: "Text", text: TWO_PATTERNS });
  await ui.unmount();
  const textColored = (color: string): string | undefined =>
    texts.find((text) => text.props.color === color)?.text;
  expect(textColored("merged")).toBe("Searched for");
  expect(textColored("ide")).toBe("read");
  expect(counted).toBeDefined();
};

const speaksInPresentTenseWhileLive = async (
  $: Engine,
  on: On,
): Promise<void> => {
  standInForEngine(on);
  const texts = await textsOfGroupRow(
    $,
    groupRow(["Read", "Read"], { isActive: true }),
  );
  expect(texts).toContain("Reading");
};

test(
  "a command row colors the program and highlights its arguments",
  separatesProgramFromArguments,
);
test(
  "a command that opens with a keyword or assignment is highlighted whole",
  highlightsKeywordsWhole,
);
test(
  "a command with several lines shows its first and an ellipsis",
  shortensMultilineCommands,
);
test("a running command says so", reportsRunningCommand);
test(
  "Claude Code draws expanded, interrupted and non-terminal command rows",
  leavesOtherBashRowsAlone,
);
test(
  "Claude Code draws expanded, mixed and non-terminal groups",
  leavesOtherGroupsAlone,
);
test("a group colors each kind of work", colorsEachKindOfWork);
test("a live group speaks in the present tense", speaksInPresentTenseWhileLive);
