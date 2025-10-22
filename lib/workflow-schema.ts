/**
 * Workflow Schema Definitions
 *
 * TypeScript interfaces and JSON Schema for Hardened DSL Workflow System
 * Version: 3.0 - Unified Extraction Pattern
 */

import type { JSONSchemaType } from "ajv";

// ============================================================================
// Source Types for extract-structured
// ============================================================================

export type SourceType =
  | "text" // elem.textContent
  | "html" // elem.innerHTML
  | "attribute" // elem.getAttribute(attr)
  | "property" // elem[property]
  | "data" // elem.dataset[attr]
  | "computed" // getComputedStyle(elem)
  | "bounds" // elem.getBoundingClientRect()
  | "parent" // Walk up parent tree
  | "sibling" // Adjacent elements
  | "global" // window.X
  | "json-script" // Parse JSON from script tag
  | "constant" // Fixed value
  | "computed-field" // Reference other fields
  | "fallback"; // Try multiple strategies

// ============================================================================
// Transform Types
// ============================================================================

export interface Transform {
  // String operations
  trim?: boolean;
  lowercase?: boolean;
  uppercase?: boolean;
  replace?: [string, string]; // [from, to]
  regex?: {
    pattern: string;
    flags?: string;
    group?: number;
  };
  prefix?: string;
  suffix?: string;

  // Number operations
  parseNumber?: {
    format?: "int" | "float";
    suffixes?: Record<string, number>; // { K: 1000, M: 1000000 }
  };

  // JSON operations
  parseJson?: boolean;
  jmespath?: string;

  // Array operations
  split?: string;
  join?: string;

  // Conditional mapping
  mapValues?: Record<string, any>;
}

// ============================================================================
// Field Definition for extract-structured
// ============================================================================

export interface FieldDefinition {
  source: SourceType;

  // Source-specific options
  selector?: string; // For parent/sibling sources
  attribute?: string; // For attribute/data sources
  property?: string; // For property source
  path?: string; // For global/json-script sources

  // Fallback strategies (for source: 'fallback')
  strategies?: FieldDefinition[];

  // Transformation pipeline
  transform?: Transform | Transform[];

  // Default value if extraction fails
  default?: any;

  // For parent/sibling sources
  maxDepth?: number;
  direction?: "next" | "previous";
  extractType?: "text" | "attribute" | "exists";
  find?: {
    selector?: string;
    textMatch?: string;
    extractType: "text" | "attribute" | "exists";
  };

  // For computed-field source
  expression?: string;
}

// ============================================================================
// Extract Structured Schema
// ============================================================================

export interface ExtractStructuredSchema {
  // Root element(s) to extract from
  root: string; // CSS selector

  // Extract one or many?
  multiple: boolean; // true = array, false = single object

  // Filter elements before extraction
  filter?: {
    source: SourceType;
    attribute?: string;
    operator:
      | "equals"
      | "contains"
      | "starts_with"
      | "ends_with"
      | "matches_regex"
      | "greater_than"
      | "less_than";
    value: any;
  };

  // Fields to extract
  fields: Record<string, FieldDefinition>;

  // Post-processing
  deduplicate?: string; // Field name to deduplicate by
  sort?: {
    field: string;
    order: "asc" | "desc";
  };
  limit?: number; // Max items to return
}

// ============================================================================
// Structured Condition Types
// ============================================================================

export interface StructuredCondition {
  operator:
    | "equals"
    | "not_equals"
    | "greater_than"
    | "less_than"
    | "greater_than_or_equal"
    | "less_than_or_equal"
    | "contains"
    | "not_contains"
    | "starts_with"
    | "ends_with"
    | "matches_regex"
    | "is_null"
    | "is_not_null"
    | "is_empty"
    | "is_not_empty"
    | "and"
    | "or"
    | "not"
    | "exists"
    | "in";

  left?: ValueRef;
  right?: ValueRef;
  conditions?: StructuredCondition[]; // For and/or/not
  condition?: StructuredCondition; // For not
}

export interface ValueRef {
  type: "literal" | "variable" | "result" | "jmespath" | "jsonpath" | "regex";
  value?: any;
  name?: string;
  path?: string;
  query?: string;
  pattern?: string;
  flags?: string;
}

// ============================================================================
// Action Types
// ============================================================================

export type ActionType =
  // Navigation & Interaction (10)
  | "navigate"
  | "click"
  | "hover"
  | "fill"
  | "type"
  | "select"
  | "press-key"
  | "scroll"
  | "scroll-to-visible"
  | "scroll-into-view"
  // Waiting & Synchronization (10)
  | "wait"
  | "wait-selector"
  | "wait-visible"
  | "wait-hidden"
  | "wait-request"
  | "wait-element-count"
  | "wait-text-content"
  | "wait-attribute"
  | "wait-url"
  | "wait-custom-condition"
  // Data Extraction - Unified (1)
  | "extract-structured"
  // Data Extraction - Basic (5)
  | "extract"
  | "extract-attribute"
  | "extract-property"
  | "extract-bounds"
  | "extract-computed-style"
  // Data Extraction - System/Environment (7)
  | "extract-canvas-data"
  | "extract-user-agent"
  | "extract-url"
  | "extract-url-params"
  | "extract-cookies"
  | "extract-local-storage"
  | "extract-session-storage"
  // Network & State (4)
  | "intercept"
  | "save-session"
  | "load-session"
  | "screenshot"
  // Control Flow (4)
  | "conditional"
  | "loop"
  | "loop-until"
  | "parallel"
  // Form Interactions (6)
  | "fill-and-dispatch"
  | "select-option"
  | "check-checkbox"
  | "radio-select"
  | "file-upload"
  | "clear-input"
  // Message/Content Actions (5)
  | "message-click-action" // TODO: make more general
  | "message-get-rating" // TODO: make more general
  | "message-edit" // TODO: make more general
  | "branch-navigate" // TODO: make more general
  | "branch-regenerate" // TODO: make more general
  // Advanced Interaction Patterns (5)
  | "hover-and-click"
  | "click-with-retry"
  | "click-and-wait"
  | "double-click"
  | "right-click"
  // Debugging & Development (3)
  | "log-debug"
  | "take-snapshot"
  | "get-all-selectors";

// ============================================================================
// Action Node
// ============================================================================

export interface ActionNode {
  id: string;
  type: ActionType;
  selector?: string;
  params?: Record<string, any>;
  schema?: ExtractStructuredSchema; // For extract-structured action
  dependencies?: string[];
  condition?: StructuredCondition;
  timeout?: number;
  required?: boolean;
  retryOnFailure?: boolean;
  maxRetries?: number;
  description?: string;
}

// ============================================================================
// Workflow Metadata
// ============================================================================

export interface WorkflowMetadata {
  name: string;
  description?: string;
  author?: string;
  created?: string;
  version?: string;
  tags?: string[];
}

// ============================================================================
// API Metadata
// ============================================================================

export interface ApiParameter {
  name: string;
  type: "string" | "integer" | "number" | "boolean" | "array" | "object";
  required?: boolean;
  default?: any;
  minimum?: number;
  maximum?: number;
  description?: string;
}

export interface ApiMetadata {
  endpoint: string;
  method: "GET" | "POST" | "PUT" | "DELETE";
  pathParams?: ApiParameter[];
  bodyParams?: ApiParameter[];
  responses?: Record<
    string,
    {
      description: string;
      schema?: any;
    }
  >;
  auth?: {
    required: boolean;
    type?: string;
  };
  rateLimit?: {
    maxRequests: number;
    windowMs: number;
    message?: string;
  };
}

// ============================================================================
// Workflow Capabilities & Limits
// ============================================================================

export interface WorkflowCapabilities {
  allowedDomains?: string[];
  allowedGlobals?: string[];
  maxNetworkRequests?: number;
  canSaveFiles?: boolean;
  canAccessSession?: boolean;
  canAccessClipboard?: boolean;
}

export interface WorkflowLimits {
  maxActions?: number;
  maxDuration?: number;
  maxLoopIterations?: number;
  maxParentTreeDepth?: number;
}

// ============================================================================
// Workflow Output Definition
// ============================================================================

export interface WorkflowOutput {
  source: string; // Action ID to extract result from
  transform?: {
    type: "jmespath" | "jsonpath";
    query: string;
  };
}

// ============================================================================
// Complete Workflow Definition
// ============================================================================

export interface Workflow {
  version: string;
  metadata?: WorkflowMetadata;
  api?: ApiMetadata;
  capabilities?: WorkflowCapabilities;
  limits?: WorkflowLimits;
  actions: ActionNode[];
  outputs?: Record<string, WorkflowOutput>;
}

// ============================================================================
// JSON Schema for Ajv Validation
// ============================================================================

export const workflowJsonSchema: any = {
  type: "object",
  required: ["version", "actions"],
  additionalProperties: false,
  properties: {
    version: {
      type: "string",
      enum: ["2.0", "3.0"],
    },

    metadata: {
      type: "object",
      nullable: true,
      required: [],
      properties: {
        name: { type: "string", nullable: true },
        description: { type: "string", nullable: true },
        author: { type: "string", nullable: true },
        created: { type: "string", nullable: true },
        version: { type: "string", nullable: true },
        tags: {
          type: "array",
          nullable: true,
          items: { type: "string" },
        },
      },
    },

    api: {
      type: "object",
      nullable: true,
      required: ["endpoint", "method"],
      properties: {
        endpoint: { type: "string" },
        method: { type: "string", enum: ["GET", "POST", "PUT", "DELETE"] },
        pathParams: {
          type: "array",
          nullable: true,
          items: {
            type: "object",
            required: ["name", "type"],
            properties: {
              name: { type: "string" },
              type: {
                type: "string",
                enum: [
                  "string",
                  "integer",
                  "number",
                  "boolean",
                  "array",
                  "object",
                ],
              },
              required: { type: "boolean", nullable: true },
              default: { nullable: true },
              minimum: { type: "number", nullable: true },
              maximum: { type: "number", nullable: true },
              description: { type: "string", nullable: true },
            },
          },
        },
        bodyParams: {
          type: "array",
          nullable: true,
          items: {
            type: "object",
            required: ["name", "type"],
            properties: {
              name: { type: "string" },
              type: {
                type: "string",
                enum: [
                  "string",
                  "integer",
                  "number",
                  "boolean",
                  "array",
                  "object",
                ],
              },
              required: { type: "boolean", nullable: true },
              default: { nullable: true },
              minimum: { type: "number", nullable: true },
              maximum: { type: "number", nullable: true },
              description: { type: "string", nullable: true },
            },
          },
        },
        responses: {
          type: "object",
          nullable: true,
          required: [],
          additionalProperties: {
            type: "object",
            required: ["description"],
            properties: {
              description: { type: "string" },
              schema: { nullable: true },
            },
          },
        },
        auth: {
          type: "object",
          nullable: true,
          required: ["required"],
          properties: {
            required: { type: "boolean" },
            type: { type: "string", nullable: true },
          },
        },
        rateLimit: {
          type: "object",
          nullable: true,
          required: ["maxRequests", "windowMs"],
          properties: {
            maxRequests: { type: "number" },
            windowMs: { type: "number" },
            message: { type: "string", nullable: true },
          },
        },
      },
    },

    capabilities: {
      type: "object",
      nullable: true,
      required: [],
      properties: {
        allowedDomains: {
          type: "array",
          nullable: true,
          items: { type: "string" },
        },
        allowedGlobals: {
          type: "array",
          nullable: true,
          items: { type: "string" },
        },
        maxNetworkRequests: { type: "number", nullable: true },
        canSaveFiles: { type: "boolean", nullable: true },
        canAccessSession: { type: "boolean", nullable: true },
        canAccessClipboard: { type: "boolean", nullable: true },
      },
    },

    limits: {
      type: "object",
      nullable: true,
      required: [],
      properties: {
        maxActions: { type: "number", nullable: true },
        maxDuration: { type: "number", nullable: true },
        maxLoopIterations: { type: "number", nullable: true },
        maxParentTreeDepth: { type: "number", nullable: true },
      },
    },

    actions: {
      type: "array",
      minItems: 1,
      items: {
        type: "object",
        required: ["id", "type"],
        properties: {
          id: { type: "string" },
          type: { type: "string" },
          selector: { type: "string", nullable: true },
          params: { type: "object", nullable: true, required: [] },
          schema: { type: "object", nullable: true, required: [] },
          dependencies: {
            type: "array",
            nullable: true,
            items: { type: "string" },
          },
          condition: { type: "object", nullable: true, required: [] },
          timeout: { type: "number", nullable: true },
          required: { type: "boolean", nullable: true },
          retryOnFailure: { type: "boolean", nullable: true },
          maxRetries: { type: "number", nullable: true },
          description: { type: "string", nullable: true },
        },
      },
    },

    outputs: {
      type: "object",
      nullable: true,
      required: [],
      additionalProperties: {
        type: "object",
        required: ["source"],
        properties: {
          source: { type: "string" },
          transform: {
            type: "object",
            nullable: true,
            required: ["type", "query"],
            properties: {
              type: { type: "string", enum: ["jmespath", "jsonpath"] },
              query: { type: "string" },
            },
          },
        },
      },
    },
  },
};

// ============================================================================
// Validation Result
// ============================================================================

export interface ValidationResult {
  valid: boolean;
  errors?: string[];
  warnings?: string[];
}

// ============================================================================
// Workflow Source
// ============================================================================

export type WorkflowSource =
  | { type: "filesystem"; path: string }
  | { type: "gist"; url: string }
  | { type: "object"; workflow: Workflow };
