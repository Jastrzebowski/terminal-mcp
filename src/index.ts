#!/usr/bin/env node

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { randomUUID } from "node:crypto";

const execFileAsync = promisify(execFile);

interface TerminalSession {
  id: string;
  windowId: string;
  tabIndex: number;
  name?: string;
  created: Date;
}

class TerminalMCPServer {
  private server: Server;
  private sessions: Map<string, TerminalSession> = new Map();

  constructor() {
    this.server = new Server(
      {
        name: "terminal-mcp",
        version: "0.1.0",
      },
      {
        capabilities: {
          tools: {},
        },
      }
    );

    this.setupHandlers();
  }

  async executeAppleScript(script: string): Promise<string> {
    try {
      const { stdout, stderr } = await execFileAsync("osascript", ["-e", script]);
      if (stderr) {
        console.error("AppleScript stderr:", stderr);
      }
      return stdout.trim();
    } catch (error: any) {
      console.error("AppleScript execution error:", error);

      // Check for common permission-related errors
      if (
        error.message.includes("(-1743)") ||
        error.message.includes("not allowed assistive access") ||
        error.message.includes("not authorized") ||
        error.message.includes("System Events")
      ) {
        throw new Error(
          "Permission denied: Terminal control requires automation permissions.\n\n" +
            "To grant permission:\n" +
            "1. Open System Settings > Privacy & Security > Automation\n" +
            '2. Find "Claude" in the list\n' +
            '3. Enable "Terminal" under Claude\n' +
            "4. You may need to restart Claude after granting permission\n\n" +
            "Note: You'll see a permission prompt the first time you use this extension."
        );
      }

      // Check for Terminal not running
      if (
        error.message.includes("(-600)") ||
        error.message.includes("application isn't running") ||
        error.message.includes("Terminal")
      ) {
        throw new Error(
          "Terminal is not running. Please launch Terminal and try again."
        );
      }

      throw new Error(`AppleScript error: ${error.message}`);
    }
  }

  private setupHandlers() {
    this.server.setRequestHandler(ListToolsRequestSchema, async () => ({
      tools: [
        {
          name: "start_terminal",
          description: "Open a new Terminal window (used when Terminal is not opened)",
          inputSchema: {
            type: "object",
            properties: {
              window_name: {
                type: "string",
                description: "Optional name for the Terminal window",
              },
            },
          },
        },
        {
          name: "execute_command",
          description: "Run command and return output",
          inputSchema: {
            type: "object",
            properties: {
              command: {
                type: "string",
                description: "The shell command to execute",
              },
              session_id: {
                type: "string",
                description: "Optional session ID to run command in specific tab",
              },
              wait_for_completion: {
                type: "boolean",
                description: "Whether to wait for command completion (default: true)",
                default: true,
              },
            },
            required: ["command"],
          },
        },
        {
          name: "create_session",
          description: "Start new Terminal tab/session",
          inputSchema: {
            type: "object",
            properties: {
              name: {
                type: "string",
                description: "Optional name for the session",
              },
              working_directory: {
                type: "string",
                description: "Optional working directory to start in",
              },
            },
          },
        },
        {
          name: "get_session_output",
          description: "Get contents from specific tab/session",
          inputSchema: {
            type: "object",
            properties: {
              session_id: {
                type: "string",
                description: "Session ID to get output from",
              },
              include_history: {
                type: "boolean",
                description: "Include full scrollback history (default: false)",
                default: false,
              },
            },
            required: ["session_id"],
          },
        },
        {
          name: "list_sessions",
          description: "Show active Terminal tabs/sessions",
          inputSchema: {
            type: "object",
            properties: {},
          },
        },
        {
          name: "kill_session",
          description: "Close Terminal tab/session",
          inputSchema: {
            type: "object",
            properties: {
              session_id: {
                type: "string",
                description: "Session ID to close",
              },
            },
            required: ["session_id"],
          },
        },
        {
          name: "get_session_status",
          description: "Check if session is busy running a process",
          inputSchema: {
            type: "object",
            properties: {
              session_id: {
                type: "string",
                description: "Session ID to check status",
              },
            },
            required: ["session_id"],
          },
        },
      ],
    }));

    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;

      try {
        switch (name) {
          case "start_terminal": {
            const { window_name } = args as { window_name?: string };
            const script = `
              tell application "Terminal"
                activate
                do script ""
                ${window_name ? `set custom title of front tab of front window to "${window_name}"` : ""}
                return "Terminal started"
              end tell
            `;
            
            const result = await this.executeAppleScript(script);
            return {
              content: [
                {
                  type: "text",
                  text: result,
                },
              ],
            };
          }

          case "execute_command": {
            const { command, session_id, wait_for_completion = true } = args as { 
              command: string; 
              session_id?: string; 
              wait_for_completion?: boolean; 
            };
            
            let script: string;
            if (session_id && this.sessions.has(session_id)) {
              script = `
                tell application "Terminal"
                  do script "${command.replace(/"/g, '\\"')}" in front tab of front window
                  ${wait_for_completion ? `
                    repeat while busy of front tab of front window
                      delay 0.1
                    end repeat
                    return contents of front tab of front window
                  ` : 'return "Command executed"'}
                end tell
              `;
            } else {
              script = `
                tell application "Terminal"
                  activate
                  do script "${command.replace(/"/g, '\\"')}"
                  ${wait_for_completion ? `
                    repeat while busy of front tab of front window
                      delay 0.1
                    end repeat
                    return contents of front tab of front window
                  ` : 'return "Command executed"'}
                end tell
              `;
            }

            const result = await this.executeAppleScript(script);
            return {
              content: [
                {
                  type: "text",
                  text: result,
                },
              ],
            };
          }

          case "create_session": {
            const { name, working_directory } = args as { 
              name?: string; 
              working_directory?: string; 
            };
            const sessionId = randomUUID();
            
            let script = `
              tell application "Terminal"
                activate
                do script ""
                delay 0.5
                ${working_directory ? `do script "cd \\"${working_directory}\\"" in front tab of front window` : ""}
                ${name ? `set custom title of front tab of front window to "${name}"` : ""}
                return "Session created"
              end tell
            `;

            const result = await this.executeAppleScript(script);
            
            const session: TerminalSession = {
              id: sessionId,
              windowId: "front",
              tabIndex: 1,
              name,
              created: new Date(),
            };
            
            this.sessions.set(sessionId, session);

            return {
              content: [
                {
                  type: "text",
                  text: JSON.stringify({
                    session_id: sessionId,
                    name,
                    created: session.created.toISOString(),
                    message: result,
                  }, null, 2),
                },
              ],
            };
          }

          case "get_session_output": {
            const { session_id, include_history = false } = args as { 
              session_id: string; 
              include_history?: boolean; 
            };
            
            if (!this.sessions.has(session_id)) {
              throw new Error(`Session ${session_id} not found`);
            }

            const session = this.sessions.get(session_id)!;
            const contentProperty = include_history ? "history" : "contents";
            
            const script = `
              tell application "Terminal"
                return ${contentProperty} of front tab of front window
              end tell
            `;

            const output = await this.executeAppleScript(script);
            return {
              content: [
                {
                  type: "text",
                  text: output,
                },
              ],
            };
          }

          case "list_sessions": {
            const sessionList = Array.from(this.sessions.values()).map(session => ({
              session_id: session.id,
              window_id: session.windowId,
              tab_index: session.tabIndex,
              name: session.name,
              created: session.created.toISOString(),
            }));

            // Also get current Terminal tabs to sync state
            const script = `
              tell application "Terminal"
                set tabList to {}
                repeat with w in windows
                  repeat with t in tabs of w
                    set end of tabList to {id of t as string, custom title of t, busy of t}
                  end repeat
                end repeat
                set AppleScript's text item delimiters to "|"
                set output to ""
                repeat with tabInfo in tabList
                  set output to output & (item 1 of tabInfo) & "," & (item 2 of tabInfo) & "," & (item 3 of tabInfo) & "|"
                end repeat
                return output
              end tell
            `;

            try {
              const terminalTabs = await this.executeAppleScript(script);
              const tabs = terminalTabs
                .split("|")
                .filter((tab) => tab)
                .map((tab) => {
                  const [id, title, busy] = tab.split(",");
                  return { id, title, busy: busy === "true" };
                });

              return {
                content: [
                  {
                    type: "text",
                    text: JSON.stringify({
                      managed_sessions: sessionList,
                      all_terminal_tabs: tabs,
                    }, null, 2),
                  },
                ],
              };
            } catch (error) {
              return {
                content: [
                  {
                    type: "text",
                    text: JSON.stringify({ managed_sessions: sessionList }, null, 2),
                  },
                ],
              };
            }
          }

          case "kill_session": {
            const { session_id } = args as { session_id: string };
            
            if (!this.sessions.has(session_id)) {
              throw new Error(`Session ${session_id} not found`);
            }

            const session = this.sessions.get(session_id)!;
            
            const script = `
              tell application "Terminal"
                close front tab of front window
                return "Session closed"
              end tell
            `;

            const result = await this.executeAppleScript(script);
            this.sessions.delete(session_id);

            return {
              content: [
                {
                  type: "text",
                  text: result,
                },
              ],
            };
          }

          case "get_session_status": {
            const { session_id } = args as { session_id: string };
            
            if (!this.sessions.has(session_id)) {
              throw new Error(`Session ${session_id} not found`);
            }

            const session = this.sessions.get(session_id)!;
            
            const script = `
              tell application "Terminal"
                set tabInfo to {busy of front tab of front window, processes of front tab of front window}
                return tabInfo
              end tell
            `;

            const result = await this.executeAppleScript(script);
            const [busy, processes] = result.split(", ");

            return {
              content: [
                {
                  type: "text",
                  text: JSON.stringify({
                    session_id,
                    busy: busy === "true",
                    processes: processes ? processes.split(", ") : [],
                  }, null, 2),
                },
              ],
            };
          }

          default:
            throw new Error(`Unknown tool: ${name}`);
        }
      } catch (error: any) {
        return {
          content: [{ type: "text", text: `Error: ${error.message}` }],
          isError: true,
        };
      }
    });
  }

  async run() {
    try {
      const transport = new StdioServerTransport();
      await this.server.connect(transport);
      console.error("Terminal MCP server running on stdio");
    } catch (error) {
      console.error("Failed to start Terminal MCP server:", error);
      process.exit(1);
    }
  }
}

const server = new TerminalMCPServer();

server.run().catch((error) => {
  console.error("Terminal MCP server failed:", error);
  process.exit(1);
});
