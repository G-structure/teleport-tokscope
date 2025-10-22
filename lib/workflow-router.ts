/**
 * Workflow Router
 *
 * Dynamically register Express routes from workflow definitions
 * - Automatic API endpoint generation from workflow.api metadata
 * - Request parameter validation
 * - Rate limiting per workflow
 * - OpenAPI spec generation
 * - Workflow execution via HardenedActionGraph
 *
 * Version: 3.0
 */

import type { Request, Response, Router } from "express";
import type { Page } from "playwright";
import type { Workflow, ApiParameter } from "./workflow-schema.js";
import { WorkflowLoader } from "./workflow-loader.js";
import { validateWorkflow } from "./workflow-validator.js";
import { HardenedActionGraph } from "./hardened-action-graph.js";

// ============================================================================
// Rate Limiter (Simple Implementation)
// ============================================================================

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

class RateLimiter {
  private limits = new Map<string, RateLimitEntry>();

  check(
    key: string,
    maxRequests: number,
    windowMs: number,
  ): { allowed: boolean; resetAt: number; remaining: number } {
    const now = Date.now();
    const entry = this.limits.get(key);

    // No entry or expired window
    if (!entry || now >= entry.resetAt) {
      this.limits.set(key, {
        count: 1,
        resetAt: now + windowMs,
      });
      return {
        allowed: true,
        resetAt: now + windowMs,
        remaining: maxRequests - 1,
      };
    }

    // Check if limit exceeded
    if (entry.count >= maxRequests) {
      return {
        allowed: false,
        resetAt: entry.resetAt,
        remaining: 0,
      };
    }

    // Increment counter
    entry.count++;
    return {
      allowed: true,
      resetAt: entry.resetAt,
      remaining: maxRequests - entry.count,
    };
  }
}

// ============================================================================
// Workflow Router Class
// ============================================================================

export interface WorkflowRouterOptions {
  workflowsDir?: string;
  browserProvider?: (workflowId: string) => Promise<Page>;
  authValidator?: (req: Request) => Promise<boolean>;
  enableRateLimit?: boolean;
  enableOpenApiSpec?: boolean;
}

export class WorkflowRouter {
  private loader: WorkflowLoader;
  private workflows = new Map<string, Workflow>();
  private rateLimiter = new RateLimiter();
  private options: WorkflowRouterOptions;

  constructor(options: WorkflowRouterOptions = {}) {
    this.options = {
      workflowsDir: options.workflowsDir || "./workflows",
      enableRateLimit: options.enableRateLimit ?? true,
      enableOpenApiSpec: options.enableOpenApiSpec ?? true,
      ...options,
    };

    this.loader = new WorkflowLoader(this.options.workflowsDir);
  }

  /**
   * Initialize and register all workflow routes
   */
  async initialize(router: Router): Promise<void> {
    console.log("🔧 Initializing WorkflowRouter...");

    // Load all workflows
    this.workflows = await this.loader.loadAll();

    // Validate all workflows
    for (const [workflowId, workflow] of this.workflows.entries()) {
      try {
        validateWorkflow(workflow);
        console.log(`  ✅ ${workflowId} - validated`);
      } catch (error: any) {
        console.error(`  ❌ ${workflowId} - validation failed: ${error.message}`);
        this.workflows.delete(workflowId);
      }
    }

    // Register routes for each workflow with API metadata
    for (const [workflowId, workflow] of this.workflows.entries()) {
      if (workflow.api) {
        this.registerWorkflowRoute(router, workflowId, workflow);
      } else {
        console.log(`  ⚠️  ${workflowId} - no API metadata, skipping route registration`);
      }
    }

    // Register OpenAPI spec endpoint
    if (this.options.enableOpenApiSpec) {
      router.get("/openapi.json", (req, res) => {
        res.json(this.generateOpenApiSpec());
      });
      console.log("  ✅ OpenAPI spec available at /openapi.json");
    }

    console.log(`✅ WorkflowRouter initialized with ${this.workflows.size} workflow(s)`);
  }

  /**
   * Register Express route for a workflow
   */
  private registerWorkflowRoute(
    router: Router,
    workflowId: string,
    workflow: Workflow,
  ): void {
    if (!workflow.api) return;

    const { endpoint, method, pathParams, bodyParams, auth, rateLimit } = workflow.api;

    // Convert path params to Express route format
    // /videos/:videoId -> /videos/:videoId
    let expressRoute = endpoint;

    console.log(`  📍 Registering: ${method} ${expressRoute} -> ${workflowId}`);

    // Create route handler
    const handler = async (req: Request, res: Response) => {
      try {
        // 1. Rate limiting
        if (this.options.enableRateLimit && rateLimit) {
          const clientKey = req.ip || "anonymous";
          const rateLimitResult = this.rateLimiter.check(
            `${workflowId}:${clientKey}`,
            rateLimit.maxRequests,
            rateLimit.windowMs,
          );

          // Set rate limit headers
          res.setHeader("X-RateLimit-Limit", rateLimit.maxRequests.toString());
          res.setHeader("X-RateLimit-Remaining", rateLimitResult.remaining.toString());
          res.setHeader(
            "X-RateLimit-Reset",
            Math.ceil(rateLimitResult.resetAt / 1000).toString(),
          );

          if (!rateLimitResult.allowed) {
            return res.status(429).json({
              error: "Too Many Requests",
              message: rateLimit.message || "Rate limit exceeded",
              retryAfter: Math.ceil((rateLimitResult.resetAt - Date.now()) / 1000),
            });
          }
        }

        // 2. Authentication
        if (auth?.required && this.options.authValidator) {
          const isAuthenticated = await this.options.authValidator(req);
          if (!isAuthenticated) {
            return res.status(401).json({
              error: "Unauthorized",
              message: "Authentication required",
            });
          }
        }

        // 3. Validate request parameters
        const validationResult = this.validateRequest(
          req,
          pathParams,
          bodyParams,
        );
        if (!validationResult.valid) {
          return res.status(400).json({
            error: "Bad Request",
            message: "Invalid parameters",
            details: validationResult.errors,
          });
        }

        // 4. Build execution context variables from request
        const variables = new Map<string, any>();

        // Add path params
        for (const key in req.params) {
          variables.set(key, req.params[key]);
        }

        // Add body params
        if (method === "POST" || method === "PUT") {
          for (const key in req.body) {
            variables.set(key, req.body[key]);
          }
        }

        // Add query params
        for (const key in req.query) {
          variables.set(key, req.query[key]);
        }

        // 5. Get browser page
        if (!this.options.browserProvider) {
          throw new Error("Browser provider not configured");
        }

        const page = await this.options.browserProvider(workflowId);

        // 6. Execute workflow
        console.log(`🚀 Executing workflow: ${workflowId}`);
        const graph = new HardenedActionGraph();
        const result = await graph.execute(workflow, {
          page,
          workflow,
          variables,
          results: new Map(),
          startTime: Date.now(),
        });

        // 7. Transform output if specified
        let output: any = {};

        if (workflow.outputs) {
          for (const [outputKey, outputDef] of Object.entries(workflow.outputs)) {
            const sourceResult = result.results.get(outputDef.source);
            if (outputDef.transform) {
              // Apply transform (jmespath or jsonpath)
              // For now, simple implementation
              output[outputKey] = sourceResult;
            } else {
              output[outputKey] = sourceResult;
            }
          }
        } else {
          // Return all results
          output = Object.fromEntries(result.results);
        }

        // 8. Send response
        res.json({
          success: true,
          data: output,
          metadata: {
            workflowId,
            executedAt: new Date().toISOString(),
            duration: result.resourceStats?.totalDuration,
            actions: result.resourceStats?.totalActions,
          },
        });
      } catch (error: any) {
        console.error(`❌ Workflow execution failed: ${workflowId}`, error);

        // Check if it's a workflow validation error
        if (error.name === "WorkflowValidationError") {
          return res.status(400).json({
            error: "Workflow Error",
            message: error.message,
          });
        }

        // Generic error
        res.status(500).json({
          error: "Internal Server Error",
          message: error.message,
          workflowId,
        });
      }
    };

    // Register the route with appropriate HTTP method
    switch (method.toUpperCase()) {
      case "GET":
        router.get(expressRoute, handler);
        break;
      case "POST":
        router.post(expressRoute, handler);
        break;
      case "PUT":
        router.put(expressRoute, handler);
        break;
      case "DELETE":
        router.delete(expressRoute, handler);
        break;
      default:
        console.warn(
          `  ⚠️  Unknown HTTP method: ${method} for workflow ${workflowId}`,
        );
    }
  }

  /**
   * Validate request parameters against workflow API definition
   */
  private validateRequest(
    req: Request,
    pathParams?: ApiParameter[],
    bodyParams?: ApiParameter[],
  ): { valid: boolean; errors?: string[] } {
    const errors: string[] = [];

    // Validate path parameters
    if (pathParams) {
      for (const param of pathParams) {
        const value = req.params[param.name];

        if (param.required && (value === undefined || value === null)) {
          errors.push(`Missing required path parameter: ${param.name}`);
          continue;
        }

        if (value !== undefined) {
          const typeValid = this.validateParamType(value, param.type);
          if (!typeValid) {
            errors.push(
              `Invalid type for path parameter ${param.name}: expected ${param.type}`,
            );
          }

          // Validate number constraints
          if (param.type === "number" || param.type === "integer") {
            const numValue = Number(value);
            if (param.minimum !== undefined && numValue < param.minimum) {
              errors.push(
                `Path parameter ${param.name} must be >= ${param.minimum}`,
              );
            }
            if (param.maximum !== undefined && numValue > param.maximum) {
              errors.push(
                `Path parameter ${param.name} must be <= ${param.maximum}`,
              );
            }
          }
        }
      }
    }

    // Validate body parameters
    if (bodyParams && (req.method === "POST" || req.method === "PUT")) {
      for (const param of bodyParams) {
        const value = req.body?.[param.name];

        if (param.required && (value === undefined || value === null)) {
          errors.push(`Missing required body parameter: ${param.name}`);
          continue;
        }

        if (value !== undefined) {
          const typeValid = this.validateParamType(value, param.type);
          if (!typeValid) {
            errors.push(
              `Invalid type for body parameter ${param.name}: expected ${param.type}`,
            );
          }

          // Validate number constraints
          if (param.type === "number" || param.type === "integer") {
            if (param.minimum !== undefined && value < param.minimum) {
              errors.push(
                `Body parameter ${param.name} must be >= ${param.minimum}`,
              );
            }
            if (param.maximum !== undefined && value > param.maximum) {
              errors.push(
                `Body parameter ${param.name} must be <= ${param.maximum}`,
              );
            }
          }
        }
      }
    }

    return {
      valid: errors.length === 0,
      errors: errors.length > 0 ? errors : undefined,
    };
  }

  /**
   * Validate parameter type
   */
  private validateParamType(
    value: any,
    expectedType: string,
  ): boolean {
    switch (expectedType) {
      case "string":
        return typeof value === "string";
      case "integer":
        return Number.isInteger(Number(value));
      case "number":
        return typeof value === "number" || !isNaN(Number(value));
      case "boolean":
        return typeof value === "boolean" || value === "true" || value === "false";
      case "array":
        return Array.isArray(value);
      case "object":
        return typeof value === "object" && value !== null && !Array.isArray(value);
      default:
        return true;
    }
  }

  /**
   * Generate OpenAPI specification from registered workflows
   */
  private generateOpenApiSpec(): any {
    const spec: any = {
      openapi: "3.0.0",
      info: {
        title: "Tokscope Workflow API",
        description: "Auto-generated API from Hardened DSL workflows",
        version: "3.0.0",
      },
      servers: [
        {
          url: "/",
          description: "Current server",
        },
      ],
      paths: {},
      components: {
        schemas: {},
        securitySchemes: {},
      },
    };

    // Generate path definitions for each workflow
    for (const [workflowId, workflow] of this.workflows.entries()) {
      if (!workflow.api) continue;

      const { endpoint, method, pathParams, bodyParams, responses, auth } = workflow.api;

      // Initialize path if not exists
      if (!spec.paths[endpoint]) {
        spec.paths[endpoint] = {};
      }

      // Build operation
      const operation: any = {
        summary: workflow.metadata?.name || workflowId,
        description: workflow.metadata?.description || `Execute ${workflowId} workflow`,
        operationId: workflowId,
        tags: workflow.metadata?.tags || ["workflows"],
        parameters: [],
        responses: {},
      };

      // Add path parameters
      if (pathParams) {
        for (const param of pathParams) {
          operation.parameters.push({
            name: param.name,
            in: "path",
            required: param.required ?? false,
            description: param.description,
            schema: {
              type: param.type,
              minimum: param.minimum,
              maximum: param.maximum,
              default: param.default,
            },
          });
        }
      }

      // Add request body for POST/PUT
      if (bodyParams && (method === "POST" || method === "PUT")) {
        const properties: any = {};
        const required: string[] = [];

        for (const param of bodyParams) {
          properties[param.name] = {
            type: param.type,
            description: param.description,
            minimum: param.minimum,
            maximum: param.maximum,
            default: param.default,
          };

          if (param.required) {
            required.push(param.name);
          }
        }

        operation.requestBody = {
          required: required.length > 0,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties,
                required: required.length > 0 ? required : undefined,
              },
            },
          },
        };
      }

      // Add responses
      if (responses) {
        for (const [statusCode, responseDef] of Object.entries(responses)) {
          operation.responses[statusCode] = {
            description: responseDef.description,
            content: responseDef.schema
              ? {
                  "application/json": {
                    schema: responseDef.schema,
                  },
                }
              : undefined,
          };
        }
      } else {
        // Default responses
        operation.responses["200"] = {
          description: "Successful workflow execution",
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  success: { type: "boolean" },
                  data: { type: "object" },
                  metadata: { type: "object" },
                },
              },
            },
          },
        };
        operation.responses["400"] = {
          description: "Bad Request",
        };
        operation.responses["500"] = {
          description: "Internal Server Error",
        };
      }

      // Add authentication
      if (auth?.required) {
        operation.security = [{ [auth.type || "bearerAuth"]: [] }];

        // Add security scheme if not exists
        if (!spec.components.securitySchemes[auth.type || "bearerAuth"]) {
          spec.components.securitySchemes[auth.type || "bearerAuth"] = {
            type: "http",
            scheme: "bearer",
          };
        }
      }

      // Add operation to spec
      spec.paths[endpoint][method.toLowerCase()] = operation;
    }

    return spec;
  }

  /**
   * Reload workflows from disk
   */
  async reload(router: Router): Promise<void> {
    console.log("🔄 Reloading workflows...");
    await this.initialize(router);
  }

  /**
   * Get loaded workflows
   */
  getWorkflows(): Map<string, Workflow> {
    return this.workflows;
  }

  /**
   * Get specific workflow
   */
  getWorkflow(workflowId: string): Workflow | undefined {
    return this.workflows.get(workflowId);
  }
}

// ============================================================================
// Convenience Function
// ============================================================================

/**
 * Create and initialize a WorkflowRouter
 */
export async function createWorkflowRouter(
  router: Router,
  options?: WorkflowRouterOptions,
): Promise<WorkflowRouter> {
  const workflowRouter = new WorkflowRouter(options);
  await workflowRouter.initialize(router);
  return workflowRouter;
}
