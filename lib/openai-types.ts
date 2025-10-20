/**
 * OpenAI API Type Definitions
 *
 * Minimal types needed for ChatGPT-compatible API
 */

export interface ToolCall {
  id: string;
  type: 'function';
  function: {
    name: string;
    arguments: string; // JSON string
  };
}

export interface OpenAIMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | null;
  name?: string;
  tool_calls?: ToolCall[];
  tool_call_id?: string; // For tool role messages
}

export interface Tool {
  type: 'function';
  function: {
    name: string;
    description?: string;
    parameters?: any; // JSON Schema
  };
}

export type ToolChoice = 'auto' | 'none' | { type: 'function'; function: { name: string } };

export interface ChatCompletionRequest {
  model?: string;
  messages: OpenAIMessage[];
  stream?: boolean;
  temperature?: number;
  top_p?: number;
  max_tokens?: number;
  tools?: Tool[];
  tool_choice?: ToolChoice;
  // Custom extensions
  conversation_id?: string; // Optional: force specific conversation
  branch_path?: number[];   // Optional: force specific branch path
}

export interface ChatCompletionChoice {
  index: number;
  message: {
    role: 'assistant';
    content: string | null;
    tool_calls?: ToolCall[];
  };
  finish_reason: 'stop' | 'length' | 'tool_calls' | null;
}

export interface ChatCompletionResponse {
  id: string;
  object: 'chat.completion';
  created: number;
  model: string;
  choices: ChatCompletionChoice[];
  usage: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
  // Custom metadata
  chatgpt_metadata?: {
    conversation_id: string;
    conversation_url: string;
    branch_path: number[];
    match_type: 'exact' | 'prefix' | 'new' | 'diverged';
  };
}

export interface ChatCompletionStreamChunk {
  id: string;
  object: 'chat.completion.chunk';
  created: number;
  model: string;
  choices: Array<{
    index: number;
    delta: {
      role?: 'assistant';
      content?: string;
    };
    finish_reason: 'stop' | 'length' | null;
  }>;
}

export interface OpenAIError {
  error: {
    message: string;
    type: 'invalid_request_error' | 'rate_limit_error' | 'server_error';
    param: string | null;
    code: string | null;
  };
}

export type MatchType = 'exact' | 'prefix' | 'new' | 'diverged';

export interface ConversationMatch {
  conversationId: string | null;  // null for 'new'
  branchPath: number[];           // Path to navigate to
  matchType: MatchType;
  divergencePoint?: number;       // Position where divergence occurs
  confidence: number;             // 0-1 match confidence
}

export interface QueuedRequest {
  id: string;
  request: ChatCompletionRequest;
  match: ConversationMatch;
  timestamp: number;
  resolve: (value: ChatCompletionResponse) => void;
  reject: (error: Error) => void;
}
