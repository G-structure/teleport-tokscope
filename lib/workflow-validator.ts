/**
 * Workflow Validator
 *
 * Validates workflow definitions using:
 * - Ajv JSON Schema validation
 * - Security constraint checking
 * - Dependency graph validation
 * - Resource limit validation
 *
 * Version: 3.0
 */

import Ajv, { type ValidateFunction } from "ajv";
import type {
  Workflow,
  ActionNode,
  ValidationResult,
  WorkflowCapabilities,
  WorkflowLimits,
} from "./workflow-schema.js";
import { workflowJsonSchema } from "./workflow-schema.js";

// ============================================================================
// Validator Class
// ============================================================================

export class WorkflowValidator {
  private ajv: Ajv;
  private validateWorkflow: ValidateFunction<Workflow>;

  constructor() {
    this.ajv = new Ajv({
      allErrors: true,
      verbose: true,
      strict: false,
    });

    // Compile the workflow schema
    this.validateWorkflow = this.ajv.compile(workflowJsonSchema) as ValidateFunction<Workflow>;
  }

  /**
   * Validate a workflow definition
   */
  validate(workflow: Workflow): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    // 1. JSON Schema validation
    const schemaValid = this.validateWorkflow(workflow);
    if (!schemaValid && this.validateWorkflow.errors) {
      for (const error of this.validateWorkflow.errors) {
        errors.push(
          `Schema validation: ${error.instancePath || "root"} ${error.message}`,
        );
      }
    }

    // 2. Security validation
    const securityResult = this.validateSecurity(workflow);
    errors.push(...securityResult.errors);
    warnings.push(...securityResult.warnings);

    // 3. Dependency validation
    const dependencyResult = this.validateDependencies(workflow);
    errors.push(...dependencyResult.errors);
    warnings.push(...dependencyResult.warnings);

    // 4. Resource limits validation
    const limitsResult = this.validateResourceLimits(workflow);
    errors.push(...limitsResult.errors);
    warnings.push(...limitsResult.warnings);

    // 5. Action-specific validation
    for (const action of workflow.actions) {
      const actionResult = this.validateAction(action, workflow);
      errors.push(...actionResult.errors);
      warnings.push(...actionResult.warnings);
    }

    return {
      valid: errors.length === 0,
      errors: errors.length > 0 ? errors : undefined,
      warnings: warnings.length > 0 ? warnings : undefined,
    };
  }

  /**
   * Validate security constraints
   */
  private validateSecurity(workflow: Workflow): {
    errors: string[];
    warnings: string[];
  } {
    const errors: string[] = [];
    const warnings: string[] = [];

    const capabilities = workflow.capabilities || {};

    // Check for navigation actions with domain restrictions
    const navigationActions = workflow.actions.filter(
      (a) => a.type === "navigate",
    );

    if (navigationActions.length > 0 && !capabilities.allowedDomains) {
      warnings.push(
        "Navigation actions present but no allowedDomains specified - workflow will accept any domain",
      );
    }

    // Validate allowed domains format
    if (capabilities.allowedDomains) {
      for (const domain of capabilities.allowedDomains) {
        if (typeof domain !== "string" || domain.trim() === "") {
          errors.push(`Invalid domain in allowedDomains: "${domain}"`);
        }
      }
    }

    // Validate allowed globals
    if (capabilities.allowedGlobals) {
      for (const global of capabilities.allowedGlobals) {
        if (typeof global !== "string" || !global.startsWith("window.")) {
          warnings.push(
            `Allowed global "${global}" should start with "window." for clarity`,
          );
        }
      }
    }

    // Check for dangerous patterns in selectors
    for (const action of workflow.actions) {
      if (action.selector) {
        const selectorResult = this.validateSelector(action.selector);
        errors.push(...selectorResult.errors);
        warnings.push(...selectorResult.warnings);
      }
    }

    // Validate file upload capabilities
    const fileUploadActions = workflow.actions.filter(
      (a) => a.type === "file-upload",
    );
    if (fileUploadActions.length > 0 && !capabilities.canSaveFiles) {
      warnings.push(
        "File upload actions present but canSaveFiles not explicitly set to true",
      );
    }

    return { errors, warnings };
  }

  /**
   * Validate selector safety (prevent XSS-like patterns)
   */
  private validateSelector(selector: string): {
    errors: string[];
    warnings: string[];
  } {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Check for script injection patterns
    if (
      selector.includes("<script") ||
      selector.includes("javascript:") ||
      selector.includes("onerror=")
    ) {
      errors.push(`Selector contains dangerous pattern: "${selector}"`);
    }

    // Check for overly broad selectors
    if (selector === "*" || selector === "body" || selector === "html") {
      warnings.push(
        `Selector "${selector}" is very broad - consider being more specific`,
      );
    }

    return { errors, warnings };
  }

  /**
   * Validate dependency graph (no cycles, valid references)
   */
  private validateDependencies(workflow: Workflow): {
    errors: string[];
    warnings: string[];
  } {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Build action ID map
    const actionIds = new Set(workflow.actions.map((a) => a.id));

    // Check all dependency references are valid
    for (const action of workflow.actions) {
      if (action.dependencies) {
        for (const depId of action.dependencies) {
          if (!actionIds.has(depId)) {
            errors.push(
              `Action "${action.id}" depends on non-existent action "${depId}"`,
            );
          }
        }
      }
    }

    // Check for circular dependencies
    const circularDeps = this.detectCircularDependencies(workflow.actions);
    if (circularDeps.length > 0) {
      for (const cycle of circularDeps) {
        errors.push(`Circular dependency detected: ${cycle.join(" -> ")}`);
      }
    }

    // Check for duplicate action IDs
    const duplicates = this.findDuplicateIds(workflow.actions);
    if (duplicates.length > 0) {
      errors.push(`Duplicate action IDs: ${duplicates.join(", ")}`);
    }

    return { errors, warnings };
  }

  /**
   * Detect circular dependencies in action graph
   */
  private detectCircularDependencies(actions: ActionNode[]): string[][] {
    const graph = new Map<string, string[]>();

    // Build adjacency list
    for (const action of actions) {
      graph.set(action.id, action.dependencies || []);
    }

    const cycles: string[][] = [];
    const visiting = new Set<string>();
    const visited = new Set<string>();

    const dfs = (nodeId: string, path: string[]): void => {
      if (visiting.has(nodeId)) {
        // Found cycle
        const cycleStart = path.indexOf(nodeId);
        cycles.push([...path.slice(cycleStart), nodeId]);
        return;
      }

      if (visited.has(nodeId)) {
        return;
      }

      visiting.add(nodeId);
      path.push(nodeId);

      const deps = graph.get(nodeId) || [];
      for (const dep of deps) {
        dfs(dep, path);
      }

      path.pop();
      visiting.delete(nodeId);
      visited.add(nodeId);
    };

    // Start DFS from each node
    for (const action of actions) {
      if (!visited.has(action.id)) {
        dfs(action.id, []);
      }
    }

    return cycles;
  }

  /**
   * Find duplicate action IDs
   */
  private findDuplicateIds(actions: ActionNode[]): string[] {
    const seen = new Set<string>();
    const duplicates = new Set<string>();

    for (const action of actions) {
      if (seen.has(action.id)) {
        duplicates.add(action.id);
      }
      seen.add(action.id);
    }

    return Array.from(duplicates);
  }

  /**
   * Validate resource limits
   */
  private validateResourceLimits(workflow: Workflow): {
    errors: string[];
    warnings: string[];
  } {
    const errors: string[] = [];
    const warnings: string[] = [];

    const limits = workflow.limits || {};

    // Check action count against maxActions
    if (limits.maxActions && workflow.actions.length > limits.maxActions) {
      errors.push(
        `Workflow has ${workflow.actions.length} actions but limit is ${limits.maxActions}`,
      );
    }

    // Warn about excessive actions
    if (workflow.actions.length > 50) {
      warnings.push(
        `Workflow has ${workflow.actions.length} actions - consider breaking into smaller workflows`,
      );
    }

    // Warn about very long durations
    if (limits.maxDuration && limits.maxDuration > 600000) {
      warnings.push(
        `maxDuration is ${limits.maxDuration}ms (${limits.maxDuration / 1000}s) - very long workflows may timeout`,
      );
    }

    // Check loop iterations
    const loopActions = workflow.actions.filter(
      (a) => a.type === "loop" || a.type === "loop-until",
    );
    for (const action of loopActions) {
      if (action.type === "loop" && action.params?.count) {
        const count = action.params.count;
        if (
          limits.maxLoopIterations &&
          count > limits.maxLoopIterations
        ) {
          errors.push(
            `Loop action "${action.id}" has ${count} iterations but limit is ${limits.maxLoopIterations}`,
          );
        }
      }
    }

    return { errors, warnings };
  }

  /**
   * Validate individual action
   */
  private validateAction(
    action: ActionNode,
    workflow: Workflow,
  ): { errors: string[]; warnings: string[] } {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Validate action has required fields based on type
    switch (action.type) {
      case "navigate":
        if (!action.params?.url) {
          errors.push(`Navigate action "${action.id}" missing url parameter`);
        }
        break;

      case "click":
      case "hover":
      case "fill":
      case "type":
        if (!action.selector) {
          errors.push(
            `Action "${action.id}" of type "${action.type}" requires a selector`,
          );
        }
        break;

      case "extract-structured":
        if (!action.schema) {
          errors.push(
            `extract-structured action "${action.id}" requires a schema`,
          );
        } else {
          // Validate extraction schema
          const schemaResult = this.validateExtractionSchema(action.schema);
          errors.push(
            ...schemaResult.errors.map((e) => `Action "${action.id}": ${e}`),
          );
          warnings.push(
            ...schemaResult.warnings.map((w) => `Action "${action.id}": ${w}`),
          );
        }
        break;

      case "wait":
        if (!action.params?.duration) {
          warnings.push(
            `Wait action "${action.id}" has no duration - will default to 1000ms`,
          );
        }
        break;

      case "loop":
        if (!action.params?.count) {
          errors.push(`Loop action "${action.id}" missing count parameter`);
        }
        if (!action.params?.actions || action.params.actions.length === 0) {
          errors.push(
            `Loop action "${action.id}" has no actions to execute`,
          );
        }
        break;

      case "conditional":
        if (!action.condition) {
          errors.push(
            `Conditional action "${action.id}" missing condition`,
          );
        }
        if (!action.params?.then) {
          warnings.push(
            `Conditional action "${action.id}" has no 'then' branch`,
          );
        }
        break;
    }

    // Validate timeout is reasonable
    if (action.timeout && action.timeout > 60000) {
      warnings.push(
        `Action "${action.id}" has very long timeout: ${action.timeout}ms`,
      );
    }

    return { errors, warnings };
  }

  /**
   * Validate extraction schema
   */
  private validateExtractionSchema(schema: any): {
    errors: string[];
    warnings: string[];
  } {
    const errors: string[] = [];
    const warnings: string[] = [];

    if (!schema.root) {
      errors.push("Extraction schema missing root selector");
    }

    if (schema.multiple === undefined) {
      warnings.push(
        "Extraction schema missing 'multiple' field - defaulting to false",
      );
    }

    if (!schema.fields || Object.keys(schema.fields).length === 0) {
      errors.push("Extraction schema has no fields defined");
    }

    // Validate field definitions
    if (schema.fields) {
      for (const [fieldName, fieldDef] of Object.entries(schema.fields)) {
        const fieldResult = this.validateFieldDefinition(
          fieldName,
          fieldDef as any,
        );
        errors.push(...fieldResult.errors);
        warnings.push(...fieldResult.warnings);
      }
    }

    return { errors, warnings };
  }

  /**
   * Validate field definition in extraction schema
   */
  private validateFieldDefinition(
    fieldName: string,
    fieldDef: any,
  ): { errors: string[]; warnings: string[] } {
    const errors: string[] = [];
    const warnings: string[] = [];

    if (!fieldDef.source) {
      errors.push(`Field "${fieldName}" missing source type`);
      return { errors, warnings };
    }

    // Validate source-specific requirements
    switch (fieldDef.source) {
      case "attribute":
      case "data":
        if (!fieldDef.attribute) {
          errors.push(
            `Field "${fieldName}" with source "${fieldDef.source}" requires attribute parameter`,
          );
        }
        break;

      case "property":
      case "computed":
        if (!fieldDef.property && fieldDef.source === "property") {
          errors.push(
            `Field "${fieldName}" with source "property" requires property parameter`,
          );
        }
        break;

      case "global":
      case "json-script":
        if (!fieldDef.path && fieldDef.source === "global") {
          errors.push(
            `Field "${fieldName}" with source "global" requires path parameter`,
          );
        }
        break;

      case "computed-field":
        if (!fieldDef.expression) {
          errors.push(
            `Field "${fieldName}" with source "computed-field" requires expression parameter`,
          );
        }
        break;

      case "constant":
        if (fieldDef.value === undefined) {
          warnings.push(
            `Field "${fieldName}" with source "constant" has no value - will be null`,
          );
        }
        break;

      case "fallback":
        if (!fieldDef.strategies || fieldDef.strategies.length === 0) {
          errors.push(
            `Field "${fieldName}" with source "fallback" requires strategies array`,
          );
        }
        break;
    }

    return { errors, warnings };
  }
}

// ============================================================================
// Convenience Functions
// ============================================================================

/**
 * Validate a workflow and throw if invalid
 */
export function validateWorkflow(workflow: Workflow): void {
  const validator = new WorkflowValidator();
  const result = validator.validate(workflow);

  if (!result.valid) {
    const errorMessage = ["Workflow validation failed:"];

    if (result.errors) {
      errorMessage.push("\nErrors:");
      for (const error of result.errors) {
        errorMessage.push(`  - ${error}`);
      }
    }

    if (result.warnings) {
      errorMessage.push("\nWarnings:");
      for (const warning of result.warnings) {
        errorMessage.push(`  - ${warning}`);
      }
    }

    throw new Error(errorMessage.join("\n"));
  }

  // Log warnings even if validation passed
  if (result.warnings && result.warnings.length > 0) {
    console.warn("⚠️  Workflow validation warnings:");
    for (const warning of result.warnings) {
      console.warn(`  - ${warning}`);
    }
  }
}

/**
 * Validate a workflow and return result
 */
export function checkWorkflow(workflow: Workflow): ValidationResult {
  const validator = new WorkflowValidator();
  return validator.validate(workflow);
}
