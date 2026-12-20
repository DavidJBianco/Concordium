import { once } from "node:events";
import { createServer } from "node:http";

// Script requests locally. The runtime must actually execute each over stdio
// and return its result before it receives the next request.
export async function claudeMessages(t, calls) {
  const results = [];
  const server = createServer(async (request, response) => {
    if (!request.url.startsWith("/v1/messages") || request.url.includes("count_tokens")) {
      response.writeHead(404).end();
      return;
    }
    let raw = "";
    for await (const chunk of request) raw += chunk;
    const { messages, model } = JSON.parse(raw);
    const replies = messages.flatMap(m => m.content).filter(c => c.tool_use_id?.startsWith("toolu_concordium_"));
    results.splice(0, results.length, ...replies);
    const index = replies.length;
    const call = calls[index];
    const block = call
      ? { type: "tool_use", name: "mcp__concordium__" + call.tool, id: "toolu_concordium_" + index, input: {} }
      : { type: "text", text: "" };
    response.writeHead(200, { "Content-Type": "text/event-stream" });
    function event(type, data = {}) {
      response.write("event: " + type + "\ndata: " + JSON.stringify({ type, ...data }) + "\n\n");
    }
    event("message_start", { message: { type: "message", id: "msg_" + index, role: "assistant",
      model, content: [], usage: { input_tokens: 1, output_tokens: 0 } } });
    event("content_block_start", { index: 0, content_block: block });
    event("content_block_delta", { index: 0, delta: call
      ? { type: "input_json_delta", partial_json: JSON.stringify(call.input) } : { type: "text_delta", text: "Done" } });
    event("content_block_stop", { index: 0 });
    event("message_delta", { delta: { stop_reason: call ? "tool_use" : "end_turn" }, usage: { output_tokens: 1 } });
    event("message_stop");
    response.end();
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => { server.close(); server.closeAllConnections(); });
  return { url: "http://127.0.0.1:" + server.address().port, results };
}
