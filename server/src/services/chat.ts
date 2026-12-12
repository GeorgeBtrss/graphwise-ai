import type { ChatRequest, ChatResponse } from "@graphwise/shared";

export function createChatReply(_input: ChatRequest): ChatResponse {
  return {
    reply: "Graphwise chat is not connected yet. No model is called in this phase.",
  };
}
