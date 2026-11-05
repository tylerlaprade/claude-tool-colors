import type { Color, On, Register, ToolGroupCall } from "claude-code";

interface Activity {
  readonly color: Color;
  readonly present: string;
  readonly past: string;
  readonly noun: string;
}

const READING: Activity = {
  color: "ide",
  present: "reading",
  past: "read",
  noun: "file",
};
const SEARCHING: Activity = {
  color: "merged",
  present: "searching for",
  past: "searched for",
  noun: "pattern",
};
const RUNNING: Activity = {
  color: "success",
  present: "running",
  past: "ran",
  noun: "command",
};

const ACTIVITY_OF_TOOL: ReadonlyMap<string, Activity> = new Map([
  ["Bash", RUNNING],
  ["Glob", SEARCHING],
  ["Grep", SEARCHING],
  ["Read", READING],
]);

const SHELL_KEYWORDS: ReadonlySet<string> = new Set([
  "case",
  "for",
  "if",
  "select",
  "until",
  "while",
  "{",
  "(",
  "[[",
]);

const BULLET = "⏺ ";
const SPACE = " ";
const EXPAND_HINT = " (ctrl+o to expand)";

const capitalized = (text: string): string =>
  text.charAt(0).toUpperCase() + text.slice(1);

const commandOf = (input: unknown): string | undefined => {
  if (typeof input !== "object" || input === null || !("command" in input)) {
    return undefined;
  }
  return typeof input.command === "string" ? input.command : undefined;
};

const firstLineOf = (command: string): string => {
  const trimmed = command.trim();
  const [firstLine = ""] = trimmed.split("\n");
  return firstLine === trimmed ? firstLine : `${firstLine} …`;
};

const splitProgram = (
  line: string,
): { readonly program: string; readonly rest: string } => {
  const [program = ""] = line.split(" ", 1);
  const isProgram = !(SHELL_KEYWORDS.has(program) || program.includes("="));
  return isProgram
    ? { program, rest: line.slice(program.length + 1) }
    : { program: "", rest: line };
};

const statusColor = (isErrored: boolean, isRunning: boolean): Color => {
  if (isErrored) {
    return "error";
  }
  return isRunning ? "inactive" : "success";
};

const countByActivity = (
  calls: readonly ToolGroupCall[],
): ReadonlyMap<Activity, number> | undefined => {
  const counts = new Map<Activity, number>();
  for (const call of calls) {
    const activity = ACTIVITY_OF_TOOL.get(call.tool);
    if (activity === undefined) {
      return undefined;
    }
    counts.set(activity, (counts.get(activity) ?? 0) + 1);
  }
  return counts;
};

export const register: Register = (on: On) => {
  on(
    "ui.render",
    { component: "ToolUse", props: { tool: "Bash" } },
    ($, e, next) => {
      const command = commandOf(e.props.input);
      if (
        e.surface !== "terminal" ||
        e.props.isExpanded === true ||
        e.props.isInterrupted ||
        command === undefined
      ) {
        return next(e);
      }
      const { Box, Code, Text } = $.ui.resolve(e);
      const { program, rest } = splitProgram(firstLineOf(command));
      const verb = e.props.isRunning ? "Running" : "Ran";
      const gap = program === "" ? "" : SPACE;
      return (
        <Box flexDirection="row" marginTop={1}>
          <Box flexShrink={0}>
            <Text color={statusColor(e.props.isErrored, e.props.isRunning)}>
              {BULLET}
            </Text>
            <Text bold={true}>{verb}</Text>
            <Text>{SPACE}</Text>
            <Text color="success">{program}</Text>
            <Text>{gap}</Text>
          </Box>
          <Box flexGrow={1} flexShrink={1}>
            <Code language="bash" source={rest} wrap="truncate-end" />
          </Box>
        </Box>
      );
    },
  );

  on("ui.render", { component: "ToolGroup" }, ($, e, next) => {
    const counts = countByActivity(e.props.calls);
    if (
      e.surface !== "terminal" ||
      e.props.isExpanded ||
      e.props.isCallsOnly !== true ||
      counts === undefined
    ) {
      return next(e);
    }
    const { Box, Text } = $.ui.resolve(e);
    const { isActive } = e.props;
    const ellipsis = isActive ? "…" : "";
    const phrases = [...counts].map(([activity, count], index) => {
      const verb = isActive ? activity.present : activity.past;
      const noun = count === 1 ? activity.noun : `${activity.noun}s`;
      const isFirst = index === 0;
      const separator = isFirst ? "" : ", ";
      const label = isFirst ? capitalized(verb) : verb;
      return (
        <Text key={verb}>
          <Text dimColor={true}>{separator}</Text>
          <Text bold={true} color={activity.color}>
            {label}
          </Text>
          <Text dimColor={true}>{` ${count} ${noun}`}</Text>
        </Text>
      );
    });
    return (
      <Box flexDirection="row" marginTop={1}>
        <Text color={statusColor(false, isActive)}>{BULLET}</Text>
        <Text>
          {phrases}
          {ellipsis}
          <Text dimColor={true}>{EXPAND_HINT}</Text>
        </Text>
      </Box>
    );
  });
};
