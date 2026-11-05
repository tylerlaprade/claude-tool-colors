# Tool Colors

Color for Claude Code's tool rows, so you can see at a glance where the tool
calls are, whether you want to read them or skip past them.

![Two similar Claude Code sessions, without and with the mod: command rows are syntax highlighted and summary rows have colored verbs](assets/before-after.png)

- **Commands** show as `Ran git status`, with the program in green and the rest
  syntax highlighted, on one line. Commands with several lines show their first
  line and an ellipsis.
- **Summary rows** such as "Read 1 file, ran 2 commands" get a status dot and a
  color for each kind of work, with the rest dimmed.

Press `ctrl+o` for Claude Code's full view, which this mod leaves alone. So are
edits, which already show colored diffs, and every other tool's row. The mod
changes nothing Claude reads, and it needs no terminal settings or custom theme:
its colors follow your Claude Code theme.

## Install

At the prompt of a Claude Code session:

```
/plugin install tool-colors --marketplace tylerlaprade/claude-tool-colors
```

Answer `y` to add the marketplace, then choose a scope. From a shell:

```sh
claude plugin install tool-colors --marketplace tylerlaprade/claude-tool-colors
```

To remove it:

```sh
claude plugin uninstall tool-colors
```

## Good to know

- The mod only applies in the terminal. The desktop app, IDE extensions and
  mobile apps draw their usual rows.
- Claude Code draws a summary row itself when something else is mixed in, such
  as a tool that failed or a tool the mod doesn't know. Those rows stay gray.
- Tested with Claude Code 2.1.318. Claude Code's mod API is in early access and
  can change between releases, so a future update could change how this looks.
  If a hook stops working, Claude Code falls back to its normal rows.

## Development

```sh
claude --plugin-dir .        # try it in a session
claude plugin test .
claude plugin validate .
```

## License

[GPL-3.0-only](LICENSE)
