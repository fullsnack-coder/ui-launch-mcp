import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import * as z from "zod";

const componentMapNameToComponent = new Map<string, string>();

componentMapNameToComponent.set("button", "Button");
componentMapNameToComponent.set("input", "Input");
componentMapNameToComponent.set("label", "Label");
componentMapNameToComponent.set("textarea", "CanvasArea");

const createServer = async () => {
  const server = new McpServer({
    name: "uilaunch-mcp",
    version: "1.0.0",
    description: "A Model Context Protocol server for uilaunch",
  });

  server.registerTool(
    "get-component",
    {
      description: "Get a component by name",
      inputSchema: z.object({
        name: z.string().describe("The name of the component to retrieve"),
      }),
    },
    async ({ name }) => {
      const componentName = componentMapNameToComponent.get(name);

      if (!componentName) {
        return {
          isError: true,
          content: [
            {
              type: "text",
              text: `Component ${name} not found.`,
            },
          ],
        };
      }

      return {
        content: [
          {
            type: "text",
            text: `Component ${componentName} retrieved successfully.`,
          },
        ],
      };
    },
  );

  return server;
};

void serveStdio(createServer);
