# Terminal MCP Server

An MCP (Model Context Protocol) server that provides Claude desktop app access to macOS Terminal through AppleScript integration.

## Features

- **Terminal Control**: Execute shell commands and manage Terminal sessions
- **Session Management**: Create, list, and manage multiple Terminal tabs
- **Output Capture**: Get command output and terminal contents
- **Process Monitoring**: Check if sessions are busy running processes
- **AppleScript Integration**: Uses Terminal app's native AppleScript interface

## Installation

```bash
npm install
npm run build
```

## Usage

The server runs as an MCP server and communicates via stdio. It's designed to be used with Claude desktop app.

### Available Commands

1. **start_terminal** - Open a new Terminal window
2. **execute_command** - Run shell commands and return output
3. **create_session** - Create a new Terminal tab/session
4. **get_session_output** - Get contents from a specific session
5. **list_sessions** - Show all active Terminal sessions
6. **kill_session** - Close a Terminal session
7. **get_session_status** - Check if a session is busy

### Command Examples

#### Execute a simple command:
```json
{
  "command": "ls -la",
  "wait_for_completion": true
}
```

#### Create a named session:
```json
{
  "name": "Development Session",
  "working_directory": "/Users/username/projects"
}
```

#### Get session output with history:
```json
{
  "session_id": "uuid-here",
  "include_history": true
}
```

## Permissions

The server requires automation permissions to control Terminal:

1. Open System Settings > Privacy & Security > Automation
2. Find "Claude" in the list
3. Enable "Terminal" under Claude
4. Restart Claude if needed

## Technical Details

- **Language**: TypeScript
- **Architecture**: MCP server → AppleScript → Terminal app → shell commands
- **Session Management**: UUID-based session tracking
- **Output Capture**: Uses Terminal's `contents` and `history` properties
- **Process Monitoring**: Leverages Terminal's `busy` and `processes` properties

## Project Structure

```
terminal-mcp/
├── src/
│   └── index.ts          # Main MCP server implementation
├── dist/                 # Compiled JavaScript
├── package.json
├── tsconfig.json
└── README.md
```

## Development

```bash
# Install dependencies
npm install

# Build TypeScript
npm run build

# Run the server
npm start

# Development mode (build + run)
npm run dev
```

## Error Handling

The server includes comprehensive error handling for:
- Permission denied scenarios
- Terminal app not running
- Invalid session IDs
- AppleScript execution errors
- Command timeout scenarios

## Considerations

- Commands are executed in the user's shell environment
- Session state is maintained in memory (not persistent across restarts)
- AppleScript execution requires Terminal app to be available
- Command output capture depends on Terminal's scrollback buffer






