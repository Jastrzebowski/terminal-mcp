# Terminal MCP Server Project Summary
## Objective
Build an MCP (Model Context Protocol) server that provides Claude with terminal access through macOS Terminal app's AppleScript interface.

## Key Findings

- Warp Terminal - first candiate to automatise. Has limited AppleScript support (only basic version query worked)
- macOS Terminal - Excellent AppleScript support with comprehensive command dictionary

Strategy: Use Terminal app as the backend, while user can still use Warp for daily work

## Technical Approach

Language: TypeScript (better MCP SDK support, async handling, AppleScript integration)
Architecture: MCP server → AppleScript → Terminal app → shell commands

## Core AppleScript Capabilities Available

- `do script` - Execute commands in Terminal tabs
- `contents` and `history` - Capture command output
- Tab management - Create/manage multiple sessions
- Process monitoring - Check running status (busy, processes)

## Planned MCP Commands

- start_terminal - Open a new Terminal, used when terminal is not opened
- execute_command - Run command and return output
- create_session - Start new Terminal tab
- get_session_output - Get contents from specific tab
- list_sessions - Show active Terminal tabs
- kill_session - Close Terminal tab

## Considerations

- Woudl Claude get the command exit code. Would it know the command failed or succeed?
- Could the history enhensed the commands?

## Project Structure

```
terminal-mcp/
├── src/
│   └── index.ts          # MCP server setup
├── package.json
└── build.json
```

### Key Dependencies

- @modelcontextprotocol/sdk
- node:child_process (for osascript)
- uuid (session management)

This will enable Claude to execute terminal commands, manage multiple sessions, and capture output through a controlled MCP interface.
