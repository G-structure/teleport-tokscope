/**
 * Hardened Action Graph - Secure Workflow Executor
 *
 * Implements 55 secure action types for browser automation
 * NO arbitrary code execution - only structured JSON data
 *
 * Version: 3.0
 * Security: Removes `custom` and `javascript` actions from v2.0
 */

import type { Page, Browser, BrowserContext } from "playwright";
import type {
  Workflow,
  ActionNode,
  ActionType,
  StructuredCondition,
  ValueRef,
  WorkflowCapabilities,
  WorkflowLimits,
} from "./workflow-schema.js";
import { extractStructured } from "./extract-structured.js";
// @ts-ignore - jmespath doesn't have TypeScript declarations
import { search as jmespath } from "jmespath";

// ============================================================================
// Types
// ============================================================================

export interface ActionResult {
  success: boolean;
  value?: any;
  error?: Error;
  duration: number;
  timestamp: number;
}

export interface ExecutionContext {
  page: Page;
  browser?: Browser;
  context?: BrowserContext;
  sessionData?: any;
  variables?: Map<string, any>;
  results?: Map<string, ActionResult>;
  interceptedData?: Map<string, any[]>; // Stores captured network data by action ID
  workflow: Workflow;
  startTime: number;
}

export interface ExecutionResult {
  success: boolean;
  results: Map<string, ActionResult>;
  resourceStats: {
    totalActions: number;
    successfulActions: number;
    failedActions: number;
    totalDuration: number;
    networkRequests: number;
  };
  error?: Error;
}

// ============================================================================
// Hardened Action Graph Executor
// ============================================================================

export class HardenedActionGraph {
  private networkRequestCount = 0;

  /**
   * Execute a workflow with security checks
   */
  async execute(
    workflow: Workflow,
    context: ExecutionContext,
  ): Promise<ExecutionResult> {
    // Initialize execution context
    context.results = new Map();
    context.variables = context.variables || new Map();
    context.interceptedData = new Map();
    context.workflow = workflow;
    context.startTime = Date.now();

    // Enforce resource limits
    const limits = workflow.limits || {};
    const maxDuration = limits.maxDuration || 300000; // 5 minutes default
    const maxActions = limits.maxActions || 100;

    if (workflow.actions.length > maxActions) {
      throw new Error(
        `Workflow exceeds maximum actions: ${workflow.actions.length} > ${maxActions}`,
      );
    }

    // Set up timeout
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(
        () => reject(new Error("Workflow execution timeout")),
        maxDuration,
      );
    });

    try {
      // Execute workflow with timeout
      await Promise.race([
        this.executeWorkflow(workflow, context),
        timeoutPromise,
      ]);

      const duration = Date.now() - context.startTime;

      return {
        success: true,
        results: context.results,
        resourceStats: {
          totalActions: workflow.actions.length,
          successfulActions: Array.from(context.results.values()).filter(
            (r) => r.success,
          ).length,
          failedActions: Array.from(context.results.values()).filter(
            (r) => !r.success,
          ).length,
          totalDuration: duration,
          networkRequests: this.networkRequestCount,
        },
      };
    } catch (error: any) {
      return {
        success: false,
        results: context.results,
        resourceStats: {
          totalActions: workflow.actions.length,
          successfulActions: Array.from(context.results.values()).filter(
            (r) => r.success,
          ).length,
          failedActions: Array.from(context.results.values()).filter(
            (r) => !r.success,
          ).length,
          totalDuration: Date.now() - context.startTime,
          networkRequests: this.networkRequestCount,
        },
        error,
      };
    }
  }

  /**
   * Execute workflow actions in dependency order
   */
  private async executeWorkflow(
    workflow: Workflow,
    context: ExecutionContext,
  ): Promise<void> {
    // Topological sort to respect dependencies
    const order = this.topologicalSort(workflow.actions);

    for (const actionId of order) {
      const action = workflow.actions.find((a) => a.id === actionId);
      if (!action) continue;

      // Check condition
      if (
        action.condition &&
        !this.evaluateCondition(action.condition, context)
      ) {
        continue;
      }

      const startTime = Date.now();

      try {
        const result = await this.executeAction(action, context);

        const actionResult: ActionResult = {
          success: true,
          value: result,
          duration: Date.now() - startTime,
          timestamp: Date.now(),
        };

        context.results!.set(action.id, actionResult);
      } catch (error: any) {
        const actionResult: ActionResult = {
          success: false,
          error,
          duration: Date.now() - startTime,
          timestamp: Date.now(),
        };

        context.results!.set(action.id, actionResult);

        // If action is required, fail workflow
        if (action.required !== false) {
          throw error;
        }
      }
    }
  }

  /**
   * Topological sort for action dependencies
   */
  private topologicalSort(actions: ActionNode[]): string[] {
    const visited = new Set<string>();
    const sorted: string[] = [];

    const visit = (id: string) => {
      if (visited.has(id)) return;
      visited.add(id);

      const action = actions.find((a) => a.id === id);
      if (action?.dependencies) {
        for (const dep of action.dependencies) {
          visit(dep);
        }
      }

      sorted.push(id);
    };

    for (const action of actions) {
      visit(action.id);
    }

    return sorted;
  }

  /**
   * Execute a single action
   */
  private async executeAction(
    action: ActionNode,
    context: ExecutionContext,
  ): Promise<any> {
    const { page } = context;

    // Validate capabilities
    this.validateCapabilities(action, context.workflow.capabilities);

    switch (action.type) {
      // ===========================================
      // Navigation & Interaction (10 actions)
      // ===========================================

      case "navigate":
        await page.goto(this.resolveValue(action.params?.url, context), {
          waitUntil: action.params?.waitUntil || "domcontentloaded",
          timeout: action.timeout,
        });
        return { url: page.url() };

      case "click":
        await page.click(this.resolveSelector(action.selector!, context), {
          timeout: action.timeout,
          ...action.params,
        });
        return { clicked: true };

      case "hover":
        await page.hover(this.resolveSelector(action.selector!, context), {
          timeout: action.timeout,
        });
        return { hovered: true };

      case "fill":
        await page.fill(
          this.resolveSelector(action.selector!, context),
          this.resolveValue(action.params?.value, context),
          {
            timeout: action.timeout,
          },
        );
        return { filled: true };

      case "type":
        await page.type(
          this.resolveSelector(action.selector!, context),
          this.resolveValue(action.params?.text, context),
          {
            delay: action.params?.delay || 50,
            timeout: action.timeout,
          },
        );
        return { typed: true };

      case "select":
        await page.selectOption(
          this.resolveSelector(action.selector!, context),
          action.params?.value,
          {
            timeout: action.timeout,
          },
        );
        return { selected: action.params?.value };

      case "press-key":
        await page.keyboard.press(action.params?.key);
        return { pressed: action.params?.key };

      case "scroll":
        if (action.params?.key) {
          await page.keyboard.press(action.params.key);
        } else {
          const params = action.params || { x: 0, y: 100 };
          await page.evaluate((p: any) => {
            window.scrollBy(p.x || 0, p.y || 0);
          }, params);
        }
        return { scrolled: true };

      case "scroll-to-visible":
        return await this.scrollToVisible(page, action, context);

      case "scroll-into-view":
        await page.evaluate(
          ({selector, params}: any) => {
            const element = document.querySelector(selector);
            if (!element) throw new Error(`Element not found: ${selector}`);
            element.scrollIntoView({
              behavior: params?.behavior || "smooth",
              block: params?.block || "start",
              inline: params?.inline || "nearest",
            });
          },
          {
            selector: this.resolveSelector(action.selector!, context),
            params: action.params || {},
          },
        );
        return { scrolled: true };

      // ===========================================
      // Waiting & Synchronization (10 actions)
      // ===========================================

      case "wait":
        await page.waitForTimeout(action.params?.timeout || 1000);
        return { waited: action.params?.timeout };

      case "wait-selector":
        await page.waitForSelector(
          this.resolveSelector(action.selector!, context),
          {
            state: action.params?.state || "visible",
            timeout: action.timeout,
          },
        );
        return { selector: action.selector };

      case "wait-visible":
        await page.waitForSelector(
          this.resolveSelector(action.selector!, context),
          {
            state: "visible",
            timeout: action.timeout,
          },
        );
        return { visible: true };

      case "wait-hidden":
        await page.waitForSelector(
          this.resolveSelector(action.selector!, context),
          {
            state: "hidden",
            timeout: action.timeout,
          },
        );
        return { hidden: true };

      case "wait-request":
        return await new Promise((resolve) => {
          const pattern =
            typeof action.params?.urlPattern === "string"
              ? new RegExp(action.params.urlPattern)
              : action.params?.urlPattern;

          page.once("request", (request) => {
            if (pattern.test(request.url())) {
              this.networkRequestCount++;
              resolve({ request: request.url() });
            }
          });
        });

      case "wait-element-count":
        await page.waitForFunction(
          ({ selector, operator, count }: any) => {
            const elements = document.querySelectorAll(selector);
            const actualCount = elements.length;

            switch (operator) {
              case "equals":
                return actualCount === count;
              case "greater_than":
                return actualCount > count;
              case "less_than":
                return actualCount < count;
              case "greater_or_equal":
                return actualCount >= count;
              case "less_or_equal":
                return actualCount <= count;
              default:
                return false;
            }
          },
          {
            selector: this.resolveSelector(action.selector!, context),
            operator: action.params?.operator || "equals",
            count: action.params?.count || 1,
          },
          { timeout: action.timeout || 30000, polling: 1000 },
        );
        return { condition_met: true };

      case "wait-text-content":
        await page.waitForFunction(
          ({ selector, operator, value }: any) => {
            const element = document.querySelector(selector);
            if (!element) return false;

            const text = element.textContent?.trim() || "";

            switch (operator) {
              case "equals":
                return text === value;
              case "contains":
                return text.includes(value);
              case "starts_with":
                return text.startsWith(value);
              case "ends_with":
                return text.endsWith(value);
              case "matches_regex":
                return new RegExp(value).test(text);
              case "not_empty":
                return text.length > 0;
              default:
                return false;
            }
          },
          {
            selector: this.resolveSelector(action.selector!, context),
            operator: action.params?.operator || "equals",
            value: action.params?.value || "",
          },
          { timeout: action.timeout || 30000, polling: 500 },
        );
        return { condition_met: true };

      case "wait-attribute":
        await page.waitForFunction(
          ({ selector, attribute, operator, value }: any) => {
            const element = document.querySelector(selector);
            if (!element) return false;

            const attrValue = element.getAttribute(attribute);
            if (!attrValue) return false;

            switch (operator) {
              case "equals":
                return attrValue === value;
              case "contains":
                return attrValue.includes(value);
              case "starts_with":
                return attrValue.startsWith(value);
              case "ends_with":
                return attrValue.endsWith(value);
              case "matches_regex":
                return new RegExp(value).test(attrValue);
              default:
                return false;
            }
          },
          {
            selector: this.resolveSelector(action.selector!, context),
            attribute: action.params?.attribute || "data-value",
            operator: action.params?.operator || "equals",
            value: action.params?.value || "",
          },
          { timeout: action.timeout || 30000, polling: 500 },
        );
        return { condition_met: true };

      case "wait-url":
        await page.waitForURL(action.params?.pattern, {
          timeout: action.timeout,
        });
        return { url: page.url() };

      case "wait-custom-condition":
        return await this.waitForCustomCondition(page, action, context);

      // ===========================================
      // Data Extraction - Unified (1 action)
      // ===========================================

      case "extract-structured":
        if (!action.schema) {
          throw new Error("extract-structured requires schema");
        }
        return await extractStructured(page, action.schema);

      // ===========================================
      // Data Extraction - Basic (5 actions)
      // ===========================================

      case "extract":
        // Special case: extract intercepted network data
        if (action.params?.source === "intercepted") {
          const pattern = action.params?.pattern;
          const allIntercepted: any[] = [];

          // Collect all intercepted data from all intercept actions
          if (context.interceptedData) {
            for (const [actionId, data] of Array.from(
              context.interceptedData.entries(),
            )) {
              allIntercepted.push(...data);
            }
          }

          // Filter by pattern if provided
          if (pattern) {
            const regex = new RegExp(pattern);
            const filtered = allIntercepted.filter((item) =>
              regex.test(item.url),
            );
            return {
              responses: filtered,
              count: filtered.length,
              pattern: pattern,
            };
          }

          return {
            responses: allIntercepted,
            count: allIntercepted.length,
          };
        }

        // Normal DOM extraction
        return await page.$eval(
          this.resolveSelector(action.selector!, context),
          (el: Element, params: any) => {
            switch (params?.type) {
              case "text":
                return el.textContent?.trim();
              case "html":
                return el.innerHTML;
              case "attribute":
                return el.getAttribute(params?.attribute);
              default:
                return el.textContent?.trim();
            }
          },
          action.params || { type: "text" },
        );

      case "extract-attribute":
        return await page.$eval(
          this.resolveSelector(action.selector!, context),
          (el, attr) => el.getAttribute(attr),
          action.params?.attribute,
        );

      case "extract-property":
        return await page.$eval(
          this.resolveSelector(action.selector!, context),
          (el, prop) => (el as any)[prop],
          action.params?.property,
        );

      case "extract-bounds":
        return await page.$eval(
          this.resolveSelector(action.selector!, context),
          (el) => {
            const rect = el.getBoundingClientRect();
            return {
              x: rect.x,
              y: rect.y,
              width: rect.width,
              height: rect.height,
              top: rect.top,
              right: rect.right,
              bottom: rect.bottom,
              left: rect.left,
            };
          },
        );

      case "extract-computed-style":
        return await page.$eval(
          this.resolveSelector(action.selector!, context),
          (el, props) => {
            const styles = window.getComputedStyle(el);
            if (!props || props.length === 0) {
              return Object.fromEntries(
                Array.from(styles).map((prop) => [
                  prop,
                  styles.getPropertyValue(prop),
                ]),
              );
            }
            return Object.fromEntries(
              props.map((prop: string) => [
                prop,
                styles.getPropertyValue(prop),
              ]),
            );
          },
          action.params?.properties || [],
        );

      // ===========================================
      // Data Extraction - System/Environment (7 actions)
      // ===========================================

      case "extract-canvas-data":
        return await page.evaluate((selector) => {
          let canvas: HTMLCanvasElement | null = null;

          if (selector) {
            canvas = document.querySelector(selector);
          } else {
            const canvases = Array.from(
              document.querySelectorAll("canvas"),
            );
            for (const c of canvases) {
              if (c.width > 100 && c.height > 100) {
                canvas = c;
                break;
              }
            }
          }

          if (!canvas) return null;

          try {
            const dataUrl = canvas.toDataURL("image/png");
            return dataUrl && dataUrl.length > 1000 ? dataUrl : null;
          } catch (e) {
            return null;
          }
        }, action.selector);

      case "extract-user-agent":
        return await page.evaluate(() => navigator.userAgent);

      case "extract-url":
        return page.url();

      case "extract-url-params":
        return await page.evaluate(() => {
          const params = new URLSearchParams(window.location.search);
          return Object.fromEntries(params.entries());
        });

      case "extract-cookies":
        const cookies = await page.context().cookies();
        if (action.params?.names) {
          return cookies.filter((c) => action.params!.names.includes(c.name));
        }
        if (action.params?.domain) {
          return cookies.filter((c) => c.domain === action.params!.domain);
        }
        return cookies;

      case "extract-local-storage":
        return await page.evaluate((keys) => {
          if (keys) {
            return Object.fromEntries(
              keys.map((key: string) => [key, localStorage.getItem(key)]),
            );
          }
          return Object.fromEntries(
            Object.keys(localStorage).map((key) => [
              key,
              localStorage.getItem(key),
            ]),
          );
        }, action.params?.keys || null);

      case "extract-session-storage":
        return await page.evaluate((keys) => {
          if (keys) {
            return Object.fromEntries(
              keys.map((key: string) => [key, sessionStorage.getItem(key)]),
            );
          }
          return Object.fromEntries(
            Object.keys(sessionStorage).map((key) => [
              key,
              sessionStorage.getItem(key),
            ]),
          );
        }, action.params?.keys || null);

      // ===========================================
      // Network & State (4 actions)
      // ===========================================

      case "intercept":
        return await this.setupNetworkIntercept(page, action, context);

      case "save-session":
        const sessionCookies = await page.context().cookies();
        const sessionLocalStorage = await page.evaluate(() => {
          return Object.fromEntries(
            Object.keys(localStorage).map((key) => [
              key,
              localStorage.getItem(key),
            ]),
          );
        });
        const sessionSessionStorage = await page.evaluate(() => {
          return Object.fromEntries(
            Object.keys(sessionStorage).map((key) => [
              key,
              sessionStorage.getItem(key),
            ]),
          );
        });
        return {
          cookies: sessionCookies,
          localStorage: sessionLocalStorage,
          sessionStorage: sessionSessionStorage,
        };

      case "load-session":
        if (action.params?.cookies) {
          await page.context().addCookies(action.params.cookies);
        }
        if (action.params?.localStorage) {
          await page.evaluate((storage) => {
            for (const [key, value] of Object.entries(storage)) {
              localStorage.setItem(key, value as string);
            }
          }, action.params.localStorage);
        }
        if (action.params?.sessionStorage) {
          await page.evaluate((storage) => {
            for (const [key, value] of Object.entries(storage)) {
              sessionStorage.setItem(key, value as string);
            }
          }, action.params.sessionStorage);
        }
        return { loaded: true };

      case "screenshot":
        const screenshotBuffer = await page.screenshot({
          fullPage: action.params?.fullPage || false,
          type: action.params?.type || "png",
        });
        return { screenshot: screenshotBuffer.toString("base64") };

      // ===========================================
      // Control Flow (4 actions)
      // ===========================================

      case "conditional":
        return await this.executeConditional(action, context);

      case "loop":
        return await this.executeLoop(action, context);

      case "loop-until":
        return await this.executeLoopUntil(action, context);

      case "parallel":
        return await this.executeParallel(action, context);

      // ===========================================
      // Form Interactions (6 actions)
      // ===========================================

      case "fill-and-dispatch":
        await page.evaluate(
          ({ selector, value, events }) => {
            const element = document.querySelector(
              selector,
            ) as HTMLInputElement;
            if (!element) throw new Error(`Element not found: ${selector}`);

            element.value = value;

            for (const eventType of events) {
              element.dispatchEvent(new Event(eventType, { bubbles: true }));
            }
          },
          {
            selector: this.resolveSelector(action.selector!, context),
            value: this.resolveValue(action.params?.value, context),
            events: action.params?.events || ["input", "change"],
          },
        );
        return { filled: true };

      case "select-option":
        await page.selectOption(
          this.resolveSelector(action.selector!, context),
          action.params?.value,
        );
        return { selected: true };

      case "check-checkbox":
        await page.check(this.resolveSelector(action.selector!, context));
        return { checked: true };

      case "radio-select":
        await page.check(this.resolveSelector(action.selector!, context));
        return { selected: true };

      case "file-upload":
        await page.setInputFiles(
          this.resolveSelector(action.selector!, context),
          action.params?.files,
        );
        return { uploaded: true };

      case "clear-input":
        await page.fill(this.resolveSelector(action.selector!, context), "");
        return { cleared: true };

      // ===========================================
      // Message/Content Actions (5 actions)
      // ===========================================

      case "message-click-action":
        await page.evaluate(
          ({ messageId, ariaLabel }) => {
            const messageElem = document.querySelector(
              `[data-message-id="${messageId}"]`,
            );
            if (!messageElem) {
              throw new Error(`Message not found: ${messageId}`);
            }

            let container = messageElem.parentElement;
            let depth = 0;
            const maxDepth = 5;

            while (container && depth < maxDepth) {
              const button = container.querySelector(
                `button[aria-label="${ariaLabel}"]`,
              );
              if (button) {
                (button as HTMLButtonElement).click();
                return;
              }
              container = container.parentElement;
              depth++;
            }

            throw new Error(
              `Button "${ariaLabel}" not found for message ${messageId}`,
            );
          },
          {
            messageId: action.params?.messageId,
            ariaLabel: action.params?.ariaLabel,
          },
        );
        return { clicked: true };

      case "message-get-rating":
        return await page.evaluate((messageId) => {
          const messageElem = document.querySelector(
            `[data-message-id="${messageId}"]`,
          );
          if (!messageElem) throw new Error("Message not found");

          let container = messageElem.parentElement;
          let depth = 0;

          while (container && depth < 5) {
            const goodBtn = container.querySelector(
              'button[aria-label="Good response"]',
            );
            const badBtn = container.querySelector(
              'button[aria-label="Bad response"]',
            );

            if (goodBtn || badBtn) {
              return {
                isGoodSelected:
                  goodBtn?.getAttribute("aria-pressed") === "true",
                isBadSelected: badBtn?.getAttribute("aria-pressed") === "true",
                hasGoodButton: goodBtn !== null,
                hasBadButton: badBtn !== null,
              };
            }

            container = container.parentElement;
            depth++;
          }

          return {
            isGoodSelected: false,
            isBadSelected: false,
            hasGoodButton: false,
            hasBadButton: false,
          };
        }, action.params?.messageId);

      case "message-edit":
        // Click edit button, fill new text, submit
        await page.evaluate(
          ({ messageId, newText }) => {
            const messageElem = document.querySelector(
              `[data-message-id="${messageId}"]`,
            );
            if (!messageElem) throw new Error("Message not found");

            let container = messageElem.parentElement;
            let depth = 0;

            while (container && depth < 5) {
              const editBtn = container.querySelector(
                'button[aria-label*="Edit"]',
              );
              if (editBtn) {
                (editBtn as HTMLButtonElement).click();
                // Wait for edit textarea to appear
                setTimeout(() => {
                  const textarea = container!.querySelector("textarea");
                  if (textarea) {
                    textarea.value = newText;
                    textarea.dispatchEvent(
                      new Event("input", { bubbles: true }),
                    );
                    // Find and click submit
                    const submitBtn = container!.querySelector(
                      'button[type="submit"]',
                    );
                    if (submitBtn) (submitBtn as HTMLButtonElement).click();
                  }
                }, 100);
                return;
              }
              container = container.parentElement;
              depth++;
            }

            throw new Error("Edit button not found");
          },
          {
            messageId: action.params?.messageId,
            newText: action.params?.newText,
          },
        );
        return { edited: true };

      case "branch-navigate":
        await page.evaluate(
          ({ messageId, direction }) => {
            const messageElem = document.querySelector(
              `[data-message-id="${messageId}"]`,
            );
            if (!messageElem) throw new Error("Message not found");

            let container = messageElem.parentElement;
            let depth = 0;

            while (container && depth < 10) {
              const buttons = Array.from(container.querySelectorAll("button"));
              const targetBtn = buttons.find((b) => {
                const label = b.getAttribute("aria-label") || "";
                return direction === "previous"
                  ? label.includes("Previous")
                  : label.includes("Next");
              });

              if (targetBtn) {
                (targetBtn as HTMLButtonElement).click();
                return;
              }

              container = container.parentElement;
              depth++;
            }

            throw new Error(`Branch ${direction} button not found`);
          },
          {
            messageId: action.params?.messageId,
            direction: action.params?.direction,
          },
        );
        return { navigated: true };

      case "branch-regenerate":
        await page.evaluate((messageId) => {
          const messageElem = document.querySelector(
            `[data-message-id="${messageId}"]`,
          );
          if (!messageElem) throw new Error("Message not found");

          let container = messageElem.parentElement;
          let depth = 0;

          while (container && depth < 10) {
            const regenBtn = container.querySelector(
              'button[aria-label*="Regenerate"]',
            );
            if (regenBtn) {
              (regenBtn as HTMLButtonElement).click();
              return;
            }
            container = container.parentElement;
            depth++;
          }

          throw new Error("Regenerate button not found");
        }, action.params?.messageId);
        return { regenerated: true };

      // ===========================================
      // Advanced Interaction Patterns (5 actions)
      // ===========================================

      case "hover-and-click":
        await page.evaluate(
          (selector) => {
            const element = document.querySelector(selector);
            if (element) {
              element.scrollIntoView({ behavior: "instant", block: "center" });
            }
          },
          this.resolveSelector(action.selector!, context),
        );

        await page.waitForTimeout(300);
        await page.hover(this.resolveSelector(action.selector!, context));
        await page.waitForTimeout(action.params?.hoverDelay || 500);

        const clickSelector = action.params?.clickSelector || action.selector;
        await page.click(this.resolveSelector(clickSelector, context), {
          force: action.params?.force,
        });
        return { clicked: true };

      case "click-with-retry":
        const maxRetries = action.params?.maxRetries || 3;
        const retryDelay = action.params?.retryDelay || 1000;
        let lastError;

        for (let i = 0; i <= maxRetries; i++) {
          try {
            if (i > 0) {
              await page.waitForTimeout(retryDelay);
            }

            await page.click(this.resolveSelector(action.selector!, context), {
              timeout: action.timeout,
              force: action.params?.force,
            });

            return { clicked: true, attempts: i + 1 };
          } catch (e) {
            lastError = e;
            if (i === maxRetries) {
              throw new Error(
                `Click failed after ${maxRetries + 1} attempts: ${(lastError as Error).message}`,
              );
            }
          }
        }
        break;

      case "click-and-wait":
        await page.click(this.resolveSelector(action.selector!, context));
        if (action.params?.waitCondition) {
          await this.waitForCustomCondition(
            page,
            {
              ...action,
              params: { condition: action.params.waitCondition },
            } as ActionNode,
            context,
          );
        }
        return { clicked: true };

      case "double-click":
        await page.dblclick(this.resolveSelector(action.selector!, context), {
          timeout: action.timeout,
        });
        return { doubleClicked: true };

      case "right-click":
        await page.click(this.resolveSelector(action.selector!, context), {
          button: "right",
          timeout: action.timeout,
        });
        return { rightClicked: true };

      // ===========================================
      // Debugging & Development (3 actions)
      // ===========================================

      case "log-debug":
        console.log(`[DEBUG] ${action.params?.message}`, action.params?.data);
        return { logged: true };

      case "take-snapshot":
        const snapshot = await page.evaluate(() => {
          return {
            html: document.documentElement.outerHTML,
            url: window.location.href,
            title: document.title,
            timestamp: Date.now(),
          };
        });
        return snapshot;

      case "get-all-selectors":
        return await page.evaluate(() => {
          const elements = document.querySelectorAll("[data-*]");
          return Array.from(elements).map((el) => ({
            tag: el.tagName,
            attributes: Array.from(el.attributes)
              .filter((attr) => attr.name.startsWith("data-"))
              .map((attr) => ({ name: attr.name, value: attr.value })),
          }));
        });

      default:
        throw new Error(`Unknown action type: ${action.type}`);
    }
  }

  // ============================================================================
  // Helper Methods
  // ============================================================================

  private resolveSelector(selector: string, context: ExecutionContext): string {
    // Replace variable references like $variableName
    return selector.replace(/\$([a-zA-Z0-9_]+)/g, (_, varName) => {
      return context.variables?.get(varName) || "";
    });
  }

  private resolveValue(value: any, context: ExecutionContext): any {
    if (typeof value !== "string") return value;

    // Replace variable references like $variableName
    return value.replace(/\$([a-zA-Z0-9_]+)/g, (_, varName) => {
      return context.variables?.get(varName) || "";
    });
  }

  private validateCapabilities(
    action: ActionNode,
    capabilities?: WorkflowCapabilities,
  ): void {
    // Check domain access for navigate actions
    if (action.type === "navigate" && capabilities?.allowedDomains) {
      const url = action.params?.url;
      if (url) {
        const domain = new URL(url).hostname;
        if (
          !capabilities.allowedDomains.some((allowed) =>
            domain.includes(allowed),
          )
        ) {
          throw new Error(`Domain not allowed: ${domain}`);
        }
      }
    }

    // Add more capability checks as needed
  }

  /**
   * Resolve a ValueRef to its actual value
   * Supports: literal, variable, result, jmespath, jsonpath, regex
   */
  private resolveValueRef(ref: ValueRef | any, context: ExecutionContext): any {
    // If not a ValueRef object, return as-is (literal value)
    if (!ref || typeof ref !== "object" || !ref.type) {
      return ref;
    }

    switch (ref.type) {
      case "literal":
        return ref.value;

      case "variable":
        return context.variables?.get(ref.name || "") ?? null;

      case "result":
        // Support dot notation for nested paths: "action-id.field.subfield"
        if (!ref.path) return null;

        const parts = ref.path.split(".");
        const actionId = parts[0];
        const actionResult = context.results?.get(actionId);

        if (!actionResult || !actionResult.success) return null;

        // Navigate nested path
        let value = actionResult.value;
        for (let i = 1; i < parts.length; i++) {
          if (value === null || value === undefined) return null;
          value = value[parts[i]];
        }
        return value;

      case "jmespath":
        // Apply JMESPath query to a result
        if (!ref.path || !ref.query) return null;

        const jmespathResult = context.results?.get(ref.path);
        if (!jmespathResult || !jmespathResult.success) return null;

        try {
          return jmespath(jmespathResult.value, ref.query);
        } catch (e) {
          console.error("JMESPath evaluation failed:", e);
          return null;
        }

      case "jsonpath":
        // JSONPath support (simplified - could use jsonpath library)
        console.warn("JSONPath not yet fully implemented, using literal value");
        return ref.value;

      case "regex":
        // Apply regex to a string value
        if (!ref.pattern || !ref.value) return null;

        const regex = new RegExp(ref.pattern, ref.flags || "");
        const match = String(ref.value).match(regex);
        return match ? match[0] : null;

      default:
        return null;
    }
  }

  /**
   * Evaluate a structured condition without eval()
   * Supports all operators defined in StructuredCondition
   */
  private evaluateCondition(
    condition: StructuredCondition | undefined,
    context: ExecutionContext,
  ): boolean {
    if (!condition) return true;

    const { operator } = condition;

    // Logical operators (recursive)
    if (operator === "and") {
      return (
        condition.conditions?.every((c) =>
          this.evaluateCondition(c, context),
        ) ?? true
      );
    }

    if (operator === "or") {
      return (
        condition.conditions?.some((c) =>
          this.evaluateCondition(c, context),
        ) ?? false
      );
    }

    if (operator === "not") {
      return !this.evaluateCondition(condition.condition, context);
    }

    // Resolve left and right values
    const left = this.resolveValueRef(condition.left, context);
    const right = this.resolveValueRef(condition.right, context);

    // Comparison operators
    switch (operator) {
      case "equals":
        return left === right;

      case "not_equals":
        return left !== right;

      case "greater_than":
        return Number(left) > Number(right);

      case "less_than":
        return Number(left) < Number(right);

      case "greater_than_or_equal":
        return Number(left) >= Number(right);

      case "less_than_or_equal":
        return Number(left) <= Number(right);

      // String operators
      case "contains":
        return String(left).includes(String(right));

      case "not_contains":
        return !String(left).includes(String(right));

      case "starts_with":
        return String(left).startsWith(String(right));

      case "ends_with":
        return String(left).endsWith(String(right));

      case "matches_regex":
        try {
          const regex = new RegExp(String(right));
          return regex.test(String(left));
        } catch (e) {
          console.error("Invalid regex:", right);
          return false;
        }

      // Null/empty checks
      case "is_null":
        return left === null || left === undefined;

      case "is_not_null":
        return left !== null && left !== undefined;

      case "is_empty":
        if (typeof left === "string") return left.length === 0;
        if (Array.isArray(left)) return left.length === 0;
        if (typeof left === "object" && left !== null)
          return Object.keys(left).length === 0;
        return left === null || left === undefined;

      case "is_not_empty":
        if (typeof left === "string") return left.length > 0;
        if (Array.isArray(left)) return left.length > 0;
        if (typeof left === "object" && left !== null)
          return Object.keys(left).length > 0;
        return left !== null && left !== undefined;

      // Collection operators
      case "in":
        if (Array.isArray(right)) {
          return right.includes(left);
        }
        return false;

      // Element existence check (DOM-based)
      case "exists":
        // This requires a selector, which would be in condition params
        // For now, we'll handle this specially in evaluateCondition calls
        return true;

      default:
        console.warn(`Unknown condition operator: ${operator}`);
        return false;
    }
  }

  private async scrollToVisible(page: Page, action: ActionNode, context: ExecutionContext): Promise<any> {
    return await page.evaluate(
      ({selector, direction}: any) => {
        const containers = document.querySelectorAll(selector);
        let currentVisibleIndex = -1;

        for (let i = 0; i < containers.length; i++) {
          const rect = containers[i].getBoundingClientRect();
          const isFullyVisible =
            rect.top >= 0 &&
            rect.bottom <= window.innerHeight &&
            rect.left >= 0 &&
            rect.right <= window.innerWidth;

          if (isFullyVisible) {
            currentVisibleIndex = i;
            break;
          }
        }

        let targetIndex = -1;
        if (direction === "next" && currentVisibleIndex >= 0) {
          targetIndex = currentVisibleIndex + 1;
        } else if (direction === "previous" && currentVisibleIndex > 0) {
          targetIndex = currentVisibleIndex - 1;
        }

        if (targetIndex >= 0 && targetIndex < containers.length) {
          const target = containers[targetIndex];
          target.scrollIntoView({
            behavior: "smooth",
            block: "start",
          });
          return { scrolled: true, index: targetIndex };
        }

        return { scrolled: false, currentIndex: currentVisibleIndex };
      },
      {
        selector: this.resolveSelector(action.selector!, context),
        direction: action.params?.direction || "next",
      },
    );
  }

  /**
   * Wait for a custom condition to become true
   * Polls the condition at regular intervals until it's true or timeout
   */
  private async waitForCustomCondition(
    page: Page,
    action: ActionNode,
    context: ExecutionContext,
  ): Promise<any> {
    const timeout = action.timeout || 30000;
    const polling = action.params?.polling || 500;
    const condition = action.params?.condition;

    if (!condition) {
      throw new Error("wait-custom-condition requires a condition parameter");
    }

    const startTime = Date.now();

    while (Date.now() - startTime < timeout) {
      // Evaluate the condition
      if (this.evaluateCondition(condition, context)) {
        return { condition_met: true, elapsed: Date.now() - startTime };
      }

      // Wait before next check
      await page.waitForTimeout(polling);
    }

    throw new Error(
      `Custom condition timeout after ${timeout}ms: ${JSON.stringify(condition)}`,
    );
  }

  /**
   * Set up network interception and store captured data in context
   * Data is stored by action ID so multiple intercept actions can coexist
   */
  private async setupNetworkIntercept(
    page: Page,
    action: ActionNode,
    context: ExecutionContext,
  ): Promise<any> {
    // Initialize captured data array for this action
    const captured: any[] = [];
    context.interceptedData!.set(action.id, captured);

    const pattern = action.params?.pattern
      ? new RegExp(action.params.pattern)
      : new RegExp(action.params?.urlPattern || ".*");

    // Set up response listener
    const handler = async (response: any) => {
      if (pattern.test(response.url())) {
        try {
          const data = await response.json();
          captured.push({
            url: response.url(),
            status: response.status(),
            headers: response.headers(),
            data: data,
            timestamp: Date.now(),
          });
          this.networkRequestCount++;
        } catch (e) {
          // Not JSON or already consumed, try to capture as text
          try {
            const text = await response.text();
            if (text) {
              captured.push({
                url: response.url(),
                status: response.status(),
                headers: response.headers(),
                text: text,
                timestamp: Date.now(),
              });
              this.networkRequestCount++;
            }
          } catch (e2) {
            // Response body already consumed or error, skip
          }
        }
      }
    };

    page.on("response", handler);

    return {
      intercepting: true,
      pattern: pattern.source,
      actionId: action.id,
    };
  }

  private async executeConditional(
    action: ActionNode,
    context: ExecutionContext,
  ): Promise<any> {
    const conditionMet = this.evaluateCondition(
      action.params?.condition,
      context,
    );

    const actionsToExecute = conditionMet
      ? action.params?.thenActions || []
      : action.params?.elseActions || [];

    const results: any[] = [];
    for (const actionId of actionsToExecute) {
      const subAction = context.workflow.actions.find((a) => a.id === actionId);
      if (subAction) {
        const result = await this.executeAction(subAction, context);
        results.push(result);
      }
    }

    return { conditionMet, results };
  }

  private async executeLoop(
    action: ActionNode,
    context: ExecutionContext,
  ): Promise<any> {
    const count = action.params?.count || 1;
    const results: any[] = [];

    for (let i = 0; i < count; i++) {
      context.variables?.set("loopIndex", i);

      for (const actionId of action.params?.actions || []) {
        const subAction = context.workflow.actions.find(
          (a) => a.id === actionId,
        );
        if (subAction) {
          const result = await this.executeAction(subAction, context);
          results.push(result);
        }
      }
    }

    return { iterations: count, results };
  }

  private async executeLoopUntil(
    action: ActionNode,
    context: ExecutionContext,
  ): Promise<any> {
    const maxIterations = action.params?.maxIterations || 100;
    let iterations = 0;
    const results: any[] = [];

    while (iterations < maxIterations) {
      for (const actionId of action.params?.actions || []) {
        const subAction = context.workflow.actions.find(
          (a) => a.id === actionId,
        );
        if (subAction) {
          const result = await this.executeAction(subAction, context);
          results.push(result);
        }
      }

      iterations++;

      if (this.evaluateCondition(action.params?.condition, context)) {
        break;
      }

      if (action.params?.delay) {
        await context.page.waitForTimeout(action.params.delay);
      }
    }

    return { iterations, completed: iterations < maxIterations, results };
  }

  private async executeParallel(
    action: ActionNode,
    context: ExecutionContext,
  ): Promise<any> {
    const actionIds = action.params?.actions || [];
    const promises = actionIds.map(async (actionId: string) => {
      const subAction = context.workflow.actions.find((a) => a.id === actionId);
      if (!subAction) return null;
      return await this.executeAction(subAction, context);
    });

    const results = await Promise.all(promises);
    return { results: results.filter((r) => r !== null) };
  }
}
