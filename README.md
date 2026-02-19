# SCIP Elixir

Fast Elixir language support for VS Code / Cursor, powered by the [scip-elixir](https://github.com/jsvitolo/scip-elixir) LSP server.

## Features

- **Go to Definition** — Ctrl+Click or F12
- **Find References** — Shift+F12
- **Hover Documentation** — hover over any module or function
- **Rename Symbol** — F2
- **Document Symbols** — Ctrl+Shift+O
- **Workspace Symbol Search** — Ctrl+T

## How it works

scip-elixir indexes your project by tracing the Elixir compiler, storing semantic data in a fast SQLite database. It uses tree-sitter for precise position tracking.

On first activation, the extension will offer to download the scip-elixir binary automatically.

## Requirements

- Elixir >= 1.17 installed on your system
- macOS (Apple Silicon) or Linux (x86-64)

## Configuration

| Setting | Default | Description |
|---------|---------|-------------|
| `scipElixir.serverPath` | `""` | Path to the scip-elixir binary. If empty, auto-downloads or uses PATH. |

## Installation

### From Marketplace

Search for "SCIP Elixir" in the Extensions panel.

### Manual

1. Download the `.vsix` from [Releases](https://github.com/jsvitolo/vscode-scip-elixir/releases)
2. Install: `code --install-extension vscode-scip-elixir-*.vsix`

## License

MIT
