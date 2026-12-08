# Review Note Format

Join `@code` and `-review` without a gap to form the reserved prefix. Add `:begin` and `:end` for the two markers.

Put each marker on its own comment line. Append the same `<group-ID>/<block-ID>`, such as `cancel-01/client`, to both markers. Group IDs must be unique within the current changes. Block IDs must be unique within their group. Do not link blocks by line number.

The examples use `BEGIN` and `END` as placeholders. Replace them with the reserved markers only when generating source notes. In documents, fixtures, and protocol examples, use placeholders or split strings. Do not create text that looks like a live cleanup block.

Main block:

```text
// BEGIN cancel-01/client
// Goal: Let the user cancel requests.
// Context: Requests continue after the page closes.
// Approach: Pass a page-owned signal through the client to the transport.
// This block: Add a signal parameter at the request entry.
// Related: cancel-01/transport, cancel-01/ui.
// END cancel-01/client
```

Related block:

```text
// BEGIN cancel-01/transport
// Goal: Let the user cancel requests.
// This block: Pass the signal to fetch and preserve error propagation.
// Main note: cancel-01/client.
// Review: User cancellation must not appear as a network failure. This is not yet verified.
// END cancel-01/transport
```

Place the main block where it best explains the complete intent. Related blocks may span files. Find them by the group ID.

If the main block moves or is deleted, update its references. If the whole logical group is withdrawn, remove its notes. After a partial commit, describe the remaining scope. Do not reference a main block that was cleaned.

Use the actual language's comment wrapper:

| Language form | Each line |
| --- | --- |
| C, Swift, TypeScript line comments | `// Text` |
| Python or Shell line comments | `# Text` |
| SQL or Lua line comments | `-- Text` |
| Lisp line comments | `; Text` |
| CSS block comments | `/* Text */`, closed on every line |
| HTML or XML comments | `<!-- Text -->`, closed on every line |

Do not leave a comment wrapper open across lines. Do not nest note blocks. Note text must not contain its language's comment terminator or another comment opener.

The cleanup preview checks format only. It cannot prove that text is a real language comment. First exclude examples inside strings, template literals, and docstrings.

Explain information absent from the code. Do not merely restate assignments or function calls. Put necessary permanent constraints in separate ordinary comments. Do not remove only the markers to commit a whole temporary explanation.
