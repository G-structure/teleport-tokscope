Storing API endpoint information in the workflow JSON makes the workflows truly self-describing and portable.
  This is a powerful pattern that enables:

  1. Self-contained workflows - Everything needed to execute is in one JSON file
  2. Automatic endpoint registration - Server discovers and registers endpoints from workflows
  3. API documentation generation - OpenAPI/Swagger specs generated from workflow metadata
  4. Version management - Different workflow versions can coexist with different endpoints

  Let me show you how to implement this:

  Enhanced Workflow Schema with API Metadata

  {
    "version": "2.0",

    "metadata": {
      "name": "TikTok For You Feed Sampling",
      "description": "Sample videos from For You feed with network interception",
      "author": "tokscope-system",
      "created": "2025-10-22T00:00:00Z"
    },

    "api": {
      "endpoint": "/sample/tiktok/foryou",
      "method": "POST",
      "pathParams": [
        {
          "name": "sessionId",
          "type": "string",
          "required": true,
          "description": "Session ID from /load-session"
        }
      ],
      "bodyParams": [
        {
          "name": "count",
          "type": "integer",
          "default": 10,
          "minimum": 1,
          "maximum": 100,
          "description": "Number of videos to sample"
        }
      ],
      "responses": {
        "200": {
          "description": "Successful sampling",
          "schema": {
            "type": "object",
            "properties": {
              "success": { "type": "boolean" },
              "videos": {
                "type": "array",
                "items": {
                  "type": "object",
                  "properties": {
                    "id": { "type": "string" },
                    "description": { "type": "string" },
                    "author": { "type": "string" },
                    "url": { "type": "string" },
                    "method": { "type": "string" }
                  }
                }
              },
              "method": { "type": "string" },
              "sampled_at": { "type": "string", "format": "date-time" }
            }
          }
        },
        "404": {
          "description": "Session not found",
          "schema": {
            "type": "object",
            "properties": {
              "error": { "type": "string" }
            }
          }
        }
      },
      "auth": {
        "required": false,
        "type": "session"
      },
      "rateLimit": {
        "maxRequests": 10,
        "windowMs": 60000,
        "message": "Too many sampling requests"
      }
    },

    "capabilities": {
      "allowedDomains": ["tiktok.com", "www.tiktok.com"],
      "maxNetworkRequests": 1000
    },

    "limits": {
      "maxActions": 100,
      "maxDuration": 300000,
      "maxLoopIterations": 25
    },

    "actions": [
      {
        "id": "nav-foryou",
        "type": "navigate",
        "params": {
          "url": "https://www.tiktok.com/foryou",
          "waitUntil": "domcontentloaded"
        },
        "dependencies": []
      },
      {
        "id": "start-intercept",
        "type": "intercept",
        "params": {
          "urlPattern": "/api/recommend/item_list/",
          "maxCaptures": 500
        },
        "dependencies": ["nav-foryou"]
      },
      {
        "id": "scroll-loop",
        "type": "loop",
        "params": {
          "count": {
            "type": "variable",
            "name": "count"
          },
          "actions": ["scroll-next", "wait-scroll"]
        },
        "dependencies": ["start-intercept"]
      },
      {
        "id": "scroll-next",
        "type": "scroll-to-visible",
        "selector": "[data-e2e='recommend-list-item-container']",
        "params": {
          "direction": "next",
          "behavior": "smooth"
        },
        "dependencies": []
      },
      {
        "id": "wait-scroll",
        "type": "wait",
        "params": { "timeout": 2000 },
        "dependencies": ["scroll-next"]
      },
      {
        "id": "extract-videos",
        "type": "extract-property",
        "selector": "body",
        "params": {
          "property": "__intercepted_data__"
        },
        "dependencies": ["scroll-loop"]
      }
    ],

    "outputs": {
      "videos": {
        "source": "extract-videos",
        "transform": {
          "type": "jmespath",
          "query": "[].{id: id, description: desc, author: author.uniqueId, url: join('', ['https://www.tiktok.com/@',
  author.uniqueId, '/video/', id]), method: `'foryou_api'`}"
        }
      }
    }
  }

  Dynamic Workflow Router

  // lib/workflow-router.ts

  import express, { Router, Request, Response } from 'express';
  import { WorkflowLoader } from './workflow-loader.js';
  import { HardenedActionGraph } from './hardened-action-graph.js';
  import { WorkflowValidator } from './workflow-validator.js';
  import rateLimit from 'express-rate-limit';

  interface WorkflowEndpoint {
    workflow: Workflow;
    handler: (req: Request, res: Response) => Promise<void>;
    rateLimiter?: any;
  }

  export class WorkflowRouter {
    private router: Router;
    private endpoints = new Map<string, WorkflowEndpoint>();
    private workflowLoader: WorkflowLoader;
    private executor: HardenedActionGraph;
    private validator: WorkflowValidator;

    constructor(
      private sessionManager: any,
      private browserManager: any
    ) {
      this.router = express.Router();
      this.workflowLoader = new WorkflowLoader();
      this.executor = new HardenedActionGraph();
      this.validator = new WorkflowValidator();
    }

    /**
     * Load workflows from directory and auto-register endpoints
     */
    async loadWorkflowsFromDirectory(dir: string): Promise<void> {
      const files = await fs.readdir(dir);

      for (const file of files) {
        if (!file.endsWith('.json')) continue;

        const workflowPath = path.join(dir, file);
        await this.registerWorkflow({
          type: 'filesystem',
          path: workflowPath
        });
      }

      console.log(`✅ Registered ${this.endpoints.size} workflow endpoints`);
    }

    /**
     * Load workflow from gist URL and register endpoint
     */
    async registerWorkflowFromGist(gistUrl: string): Promise<void> {
      await this.registerWorkflow({
        type: 'gist',
        url: gistUrl
      });
    }

    /**
     * Register a workflow and create its API endpoint
     */
    async registerWorkflow(source: WorkflowSource): Promise<void> {
      // Load and validate workflow
      const workflow = await this.workflowLoader.loadWorkflow(source);

      const validation = this.validator.validate(workflow);
      if (!validation.valid) {
        throw new Error(`Invalid workflow: ${validation.errors?.join(', ')}`);
      }

      if (!workflow.api) {
        console.warn(`⚠️  Workflow "${workflow.metadata?.name}" has no API metadata, skipping endpoint registration`);
        return;
      }

      const { endpoint, method } = workflow.api;

      // Create rate limiter if specified
      let rateLimiter;
      if (workflow.api.rateLimit) {
        rateLimiter = rateLimit({
          windowMs: workflow.api.rateLimit.windowMs,
          max: workflow.api.rateLimit.maxRequests,
          message: workflow.api.rateLimit.message
        });
      }

      // Create handler function
      const handler = this.createWorkflowHandler(workflow);

      // Register endpoint
      const endpointKey = `${method}:${endpoint}`;
      this.endpoints.set(endpointKey, { workflow, handler, rateLimiter });

      // Add route to Express router
      switch (method.toUpperCase()) {
        case 'GET':
          if (rateLimiter) {
            this.router.get(endpoint, rateLimiter, handler);
          } else {
            this.router.get(endpoint, handler);
          }
          break;
        case 'POST':
          if (rateLimiter) {
            this.router.post(endpoint, rateLimiter, handler);
          } else {
            this.router.post(endpoint, handler);
          }
          break;
        case 'PUT':
          if (rateLimiter) {
            this.router.put(endpoint, rateLimiter, handler);
          } else {
            this.router.put(endpoint, handler);
          }
          break;
        case 'DELETE':
          if (rateLimiter) {
            this.router.delete(endpoint, rateLimiter, handler);
          } else {
            this.router.delete(endpoint, handler);
          }
          break;
      }

      console.log(`📍 Registered: ${method} ${endpoint} -> ${workflow.metadata?.name}`);
    }

    /**
     * Create Express handler for a workflow
     */
    private createWorkflowHandler(workflow: Workflow) {
      return async (req: Request, res: Response) => {
        try {
          // Extract parameters based on workflow API definition
          const variables = new Map<string, any>();

          // Path parameters (e.g., :sessionId)
          if (workflow.api!.pathParams) {
            for (const param of workflow.api!.pathParams) {
              const value = req.params[param.name];
              if (param.required && !value) {
                return res.status(400).json({
                  error: `Missing required path parameter: ${param.name}`
                });
              }
              if (value) {
                variables.set(param.name, value);
              }
            }
          }

          // Body parameters
          if (workflow.api!.bodyParams) {
            for (const param of workflow.api!.bodyParams) {
              let value = req.body[param.name];

              if (value === undefined && param.default !== undefined) {
                value = param.default;
              }

              if (param.required && value === undefined) {
                return res.status(400).json({
                  error: `Missing required body parameter: ${param.name}`
                });
              }

              // Type validation
              if (value !== undefined) {
                if (param.type === 'integer' && typeof value !== 'number') {
                  return res.status(400).json({
                    error: `Parameter ${param.name} must be an integer`
                  });
                }

                // Range validation
                if (param.type === 'integer') {
                  if (param.minimum !== undefined && value < param.minimum) {
                    return res.status(400).json({
                      error: `Parameter ${param.name} must be >= ${param.minimum}`
                    });
                  }
                  if (param.maximum !== undefined && value > param.maximum) {
                    return res.status(400).json({
                      error: `Parameter ${param.name} must be <= ${param.maximum}`
                    });
                  }
                }

                variables.set(param.name, value);
              }
            }
          }

          // Get session if sessionId is provided
          const sessionId = variables.get('sessionId');
          let sessionData = null;

          if (sessionId) {
            sessionData = this.sessionManager.getSession(sessionId);
            if (!sessionData) {
              return res.status(404).json({ error: 'Session not found' });
            }
          }

          // Request browser instance
          const { browser, cdpUrl } = await this.browserManager.requestBrowserInstance(
            sessionId || `temp-${Date.now()}`
          );

          try {
            const contexts = browser.contexts();
            const context = contexts[0] || await browser.newContext();
            const page = await context.newPage();

            // Execute workflow
            const result = await this.executor.execute(workflow, {
              page,
              sessionData,
              variables
            });

            // Build response from workflow outputs
            const responseData: any = {
              success: true,
              method: 'hardened_dsl',
              workflow: workflow.metadata?.name
            };

            // Extract outputs as defined in workflow
            if (workflow.outputs) {
              for (const [outputName, outputDef] of Object.entries(workflow.outputs)) {
                let value = result.results.get(outputDef.source)?.value;

                // Apply transformation if specified
                if (outputDef.transform) {
                  const jmespath = require('jmespath');
                  value = jmespath.search(value, outputDef.transform.query);
                }

                responseData[outputName] = value;
              }
            }

            // Add metadata
            responseData.sampled_at = new Date().toISOString();
            responseData.resourceStats = result.resourceStats;

            res.json(responseData);

          } finally {
            await this.browserManager.releaseBrowserInstance(
              sessionId || `temp-${Date.now()}`
            );
          }

        } catch (error: any) {
          console.error(`❌ Workflow execution error:`, error);
          res.status(500).json({ error: error.message });
        }
      };
    }

    /**
     * Generate OpenAPI spec from registered workflows
     */
    generateOpenAPISpec(): any {
      const spec: any = {
        openapi: '3.0.0',
        info: {
          title: 'Tokscope Hardened DSL API',
          version: '1.0.0',
          description: 'Auto-generated API from workflow definitions'
        },
        paths: {}
      };

      for (const [key, endpoint] of this.endpoints) {
        const { workflow } = endpoint;
        const { api } = workflow;

        if (!api) continue;

        // Build path with parameters
        let path = api.endpoint;
        if (api.pathParams) {
          for (const param of api.pathParams) {
            path = path.replace(`:${param.name}`, `{${param.name}}`);
          }
        }

        if (!spec.paths[path]) {
          spec.paths[path] = {};
        }

        spec.paths[path][api.method.toLowerCase()] = {
          summary: workflow.metadata?.name || '',
          description: workflow.metadata?.description || '',
          parameters: [],
          responses: api.responses || {}
        };

        // Add path parameters
        if (api.pathParams) {
          for (const param of api.pathParams) {
            spec.paths[path][api.method.toLowerCase()].parameters.push({
              name: param.name,
              in: 'path',
              required: param.required,
              description: param.description,
              schema: { type: param.type }
            });
          }
        }

        // Add body parameters
        if (api.bodyParams && api.bodyParams.length > 0) {
          spec.paths[path][api.method.toLowerCase()].requestBody = {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {},
                  required: []
                }
              }
            }
          };

          for (const param of api.bodyParams) {
            spec.paths[path][api.method.toLowerCase()].requestBody.content['application/json'].schema.properties[param.name] = {
              type: param.type,
              description: param.description,
              default: param.default,
              minimum: param.minimum,
              maximum: param.maximum
            };

            if (param.required) {

  spec.paths[path][api.method.toLowerCase()].requestBody.content['application/json'].schema.required.push(param.name);
            }
          }
        }
      }

      return spec;
    }

    /**
     * Get Express router with all registered endpoints
     */
    getRouter(): Router {
      return this.router;
    }

    /**
     * List all registered endpoints
     */
    listEndpoints(): Array<{ method: string; path: string; workflow: string }> {
      return Array.from(this.endpoints.entries()).map(([key, endpoint]) => {
        const [method, path] = key.split(':');
        return {
          method,
          path,
          workflow: endpoint.workflow.metadata?.name || 'Unknown'
        };
      });
    }
  }

  Updated Server Integration

  // tokscope-enclave/server.ts

  import { WorkflowRouter } from '../dist/lib/workflow-router.js';

  const app = express();
  app.use(express.json());

  // Initialize managers (existing code)
  let sessionManager: SessionManager;
  let authSessionManager: AuthSessionManager;

  // NEW: Initialize workflow router
  let workflowRouter: WorkflowRouter;

  async function startServer(): Promise<void> {
    await initDStack();

    sessionManager = new SessionManager();
    sessionManager.initialize();

    authSessionManager = new AuthSessionManager();
    console.log('🔐 Auth session manager initialized');

    // NEW: Initialize and load workflows
    workflowRouter = new WorkflowRouter(sessionManager, {
      requestBrowserInstance,
      releaseBrowserInstance
    });

    // Load workflows from directory
    if (process.env.WORKFLOWS_DIR) {
      await workflowRouter.loadWorkflowsFromDirectory(process.env.WORKFLOWS_DIR);
    }

    // Load workflows from gist URLs (environment variables)
    const gistUrls = [
      process.env.FORYOU_WORKFLOW_URL,
      process.env.WATCH_HISTORY_WORKFLOW_URL,
      process.env.CHATGPT_WORKFLOW_URL
    ].filter(Boolean);

    for (const gistUrl of gistUrls) {
      await workflowRouter.registerWorkflowFromGist(gistUrl);
    }

    // Mount workflow router (all endpoints auto-registered)
    app.use('/api/workflows', workflowRouter.getRouter());

    // NEW: OpenAPI spec endpoint
    app.get('/api/workflows/spec', (req, res) => {
      res.json(workflowRouter.generateOpenAPISpec());
    });

    // NEW: List registered workflows
    app.get('/api/workflows/list', (req, res) => {
      res.json({
        endpoints: workflowRouter.listEndpoints()
      });
    });

    // Keep existing endpoints for backward compatibility
    app.post('/playwright/foryoupage/sample/:sessionId', async (req, res) => {
      // ... existing implementation ...
    });

    // Health endpoint (existing)
    app.get('/health', (req, res) => {
      res.json({
        status: 'healthy',
        sessions: sessionManager?.getSessionCount() || 0,
        workflows: workflowRouter?.listEndpoints().length || 0,
        uptime: (Date.now() - startTime) / 1000
      });
    });

    app.listen(PORT, () => {
      console.log(`🚀 Multi-User TCB Server running on port ${PORT}`);
      console.log(`📊 Registered ${workflowRouter.listEndpoints().length} workflow endpoints`);
      console.log(`📖 OpenAPI spec: http://localhost:${PORT}/api/workflows/spec`);
    });
  }

  startServer().catch(console.error);

  Example Workflow Files

  workflows/tiktok-foryou.json:
  {
    "version": "2.0",
    "metadata": {
      "name": "TikTok For You Feed Sampler",
      "description": "Sample videos from For You feed"
    },
    "api": {
      "endpoint": "/sample/tiktok/foryou/:sessionId",
      "method": "POST",
      "pathParams": [
        { "name": "sessionId", "type": "string", "required": true }
      ],
      "bodyParams": [
        { "name": "count", "type": "integer", "default": 10, "minimum": 1, "maximum": 100 }
      ]
    },
    "actions": [ /* ... */ ],
    "outputs": {
      "videos": {
        "source": "extract-videos",
        "transform": { /* JMESPath */ }
      }
    }
  }

  workflows/chatgpt-send-message.json:
  {
    "version": "2.0",
    "metadata": {
      "name": "ChatGPT Send Message",
      "description": "Send a message to ChatGPT and get response"
    },
    "api": {
      "endpoint": "/chatgpt/send/:sessionId",
      "method": "POST",
      "pathParams": [
        { "name": "sessionId", "type": "string", "required": true }
      ],
      "bodyParams": [
        { "name": "message", "type": "string", "required": true },
        { "name": "waitForResponse", "type": "boolean", "default": true }
      ],
      "rateLimit": {
        "maxRequests": 20,
        "windowMs": 60000
      }
    },
    "actions": [ /* ... */ ],
    "outputs": {
      "response": {
        "source": "extract-response",
        "transform": { /* ... */ }
      }
    }
  }

  Benefits of This Approach

  1. Self-Describing Workflows - Everything in one JSON file
  2. Zero Server Code - Just drop JSON files in workflows/ directory
  3. Auto-Generated Docs - OpenAPI spec created automatically
  4. Version Management - Multiple versions can coexist
  5. Hot Reload - Can add/update workflows without server restart
  6. Distribution - Workflows can be shared as gists
  7. Validation - API params validated automatically
  8. Rate Limiting - Configured per-workflow

  This makes the hardened DSL truly data-driven - the entire API surface is defined by JSON files!
