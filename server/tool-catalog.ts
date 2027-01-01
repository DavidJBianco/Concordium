import { defineTool, registerCatalog, type Tool } from "artificium-server";
import type { McpServer, ServerContext } from "@modelcontextprotocol/server";
import type { z } from "zod";
import { toolOutput, checkedReply } from "./tool-outputs.js";
import { targetContext } from "./foundry-bridge.js";

export type TargetScope = NonNullable<ReturnType<typeof targetContext.getStore>>;

// The default route follows the paired GM. Snapshot its origin at dispatch so
// a later switch cannot redirect asynchronous work or a pending write.
export function toolCatalog(server: McpServer, scope: TargetScope) {
  const tools: Tool[] = [];
  function registerTool<S extends z.ZodObject>(
    name: string, options: Pick<Tool, "description" | "annotations" | "available"> & { inputSchema: S },
    run: (input: z.output<S>, context: ServerContext) => ReturnType<Tool["run"]>
  ) {
    const outputSchema = toolOutput(name);
    // Close only the MCP argument object, retaining defaults, transforms,
    // refinements and explicit dynamic fields in the shared bridge schemas.
    const inputSchema = options.inputSchema.strict();
    tools.push(defineTool({ name, ...options, inputSchema, outputSchema,
      run: async (input, context) => {
        const reply = await targetContext.run({ ...scope }, run, input as z.output<S>, context);
        return checkedReply(outputSchema, reply, options.annotations?.readOnlyHint === true);
      }
    }));
  }

  function register() {
    return registerCatalog(server, { tools, reservedTools: ["get_skill"] });
  }
  return { registerTool, register };
}

export type ToolRegistry = Pick<ReturnType<typeof toolCatalog>, "registerTool">;
