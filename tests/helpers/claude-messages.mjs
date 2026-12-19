import { once } from "node:events";
import { createServer } from "node:http";

// Supply one deterministic tool request to Claude Code. The runtime must
// actually execute it over stdio and send the result back to this local stub.
export async function claudeMessages(t) {
  let result;
  const id = "toolu_concordium";
  const server = createServer(async (request, response) => {
    if (!request.url.startsWith("/v1/messages") || request.url.includes("count_tokens")) {
      response.writeHead(404).end();
      return;
    }
    let raw = "";
    for await (const chunk of request) raw += chunk;
    const { messages, model } = JSON.parse(raw);
    const reply = messages.flatMap(m => m.content).find(c => c.tool_use_id === id);
    const block = reply ? { type: "text", text: "" }
      : { type: "tool_use", name: "mcp__concordium__describe_capabilities", id, input: {} };
    response.writeHead(200, { "Content-Type": "text/event-stream" });
    function event(type, data = {}) {
      response.write("event: " + type + "\ndata: " + JSON.stringify({ type, ...data }) + "\n\n");
    }
    event("message_start", { message: { type: "message", id: reply ? "msg_2" : "msg_1", role: "assistant",
      model, content: [], usage: { input_tokens: 1, output_tokens: 0 } } });
    event("content_block_start", { index: 0, content_block: block });
    event("content_block_delta", { index: 0, delta: reply
      ? { type: "text_delta", text: "Done" } : { type: "input_json_delta", partial_json: "{}" } });
    event("content_block_stop", { index: 0 });
    event("message_delta", { delta: { stop_reason: reply ? "end_turn" : "tool_use" }, usage: { output_tokens: 1 } });
    event("message_stop");
    response.end();
    if (reply) result = reply;
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => { server.close(); server.closeAllConnections(); });
  return { url: "http://127.0.0.1:" + server.address().port, get result() { return result; } };
}
