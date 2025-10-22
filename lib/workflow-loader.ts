/**
 * Workflow Loader
 *
 * Load workflow definitions from multiple sources:
 * - Filesystem (*.json files)
 * - GitHub Gists (with caching)
 * - Runtime objects
 *
 * Version: 3.0
 */

import * as fs from "fs";
import * as path from "path";
import type { Workflow, WorkflowSource } from "./workflow-schema.js";

// ============================================================================
// Cache for Remote Workflows
// ============================================================================

interface CacheEntry {
  workflow: Workflow;
  fetchedAt: number;
  etag?: string;
}

const workflowCache = new Map<string, CacheEntry>();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

// ============================================================================
// Workflow Loader Class
// ============================================================================

export class WorkflowLoader {
  private workflowsDir: string;

  constructor(workflowsDir: string = "./workflows") {
    this.workflowsDir = workflowsDir;
  }

  /**
   * Load workflow from various sources
   */
  async load(source: WorkflowSource): Promise<Workflow> {
    switch (source.type) {
      case "filesystem":
        return this.loadFromFilesystem(source.path);

      case "gist":
        return this.loadFromUrl(source.url);

      case "object":
        return this.normalizeWorkflow(source.workflow);

      default:
        throw new Error(`Unknown workflow source type: ${(source as any).type}`);
    }
  }

  /**
   * Load workflow from filesystem
   */
  loadFromFilesystem(workflowPath: string): Workflow {
    console.log(`📁 Loading workflow from filesystem: ${workflowPath}`);

    let fullPath: string;

    // Handle absolute vs relative paths
    if (path.isAbsolute(workflowPath)) {
      fullPath = workflowPath;
    } else {
      // Try relative to workflowsDir first
      fullPath = path.resolve(this.workflowsDir, workflowPath);

      // If not found, try relative to cwd
      if (!fs.existsSync(fullPath)) {
        fullPath = path.resolve(process.cwd(), workflowPath);
      }
    }

    if (!fs.existsSync(fullPath)) {
      throw new Error(`Workflow file not found: ${workflowPath}`);
    }

    const content = fs.readFileSync(fullPath, "utf-8");
    const workflow = JSON.parse(content) as Workflow;

    console.log(`✅ Loaded workflow: ${workflow.metadata?.name || "unnamed"}`);
    return this.normalizeWorkflow(workflow);
  }

  /**
   * Load workflow from URL (GitHub Gist or raw URL)
   * Implements caching with ETags
   */
  async loadFromUrl(url: string): Promise<Workflow> {
    console.log(`🌐 Loading workflow from URL: ${url}`);

    // Convert gist URLs to raw URLs if needed
    const rawUrl = this.convertToRawUrl(url);

    // Check cache
    const cached = workflowCache.get(rawUrl);
    if (cached && Date.now() - cached.fetchedAt < CACHE_TTL) {
      console.log(`💾 Using cached workflow (age: ${Math.round((Date.now() - cached.fetchedAt) / 1000)}s)`);
      return cached.workflow;
    }

    // Fetch from URL
    const headers: Record<string, string> = {
      "User-Agent": "Tokscope-Workflow-Loader/3.0",
    };

    // Add If-None-Match header if we have an etag
    if (cached?.etag) {
      headers["If-None-Match"] = cached.etag;
    }

    const response = await fetch(rawUrl, { headers });

    // Handle 304 Not Modified
    if (response.status === 304 && cached) {
      console.log(`✅ Workflow unchanged (304), using cache`);
      cached.fetchedAt = Date.now(); // Refresh cache timestamp
      return cached.workflow;
    }

    if (!response.ok) {
      throw new Error(
        `Failed to fetch workflow from ${url}: HTTP ${response.status}`,
      );
    }

    const content = await response.text();
    const workflow = JSON.parse(content) as Workflow;

    console.log(
      `✅ Fetched workflow: ${workflow.metadata?.name || "unnamed"} (${content.length} bytes)`,
    );

    // Cache the workflow
    workflowCache.set(rawUrl, {
      workflow: this.normalizeWorkflow(workflow),
      fetchedAt: Date.now(),
      etag: response.headers.get("etag") || undefined,
    });

    return this.normalizeWorkflow(workflow);
  }

  /**
   * Load all workflows from the workflows directory
   */
  async loadAll(): Promise<Map<string, Workflow>> {
    console.log(`📂 Loading all workflows from: ${this.workflowsDir}`);

    if (!fs.existsSync(this.workflowsDir)) {
      console.warn(`⚠️  Workflows directory not found: ${this.workflowsDir}`);
      return new Map();
    }

    const workflows = new Map<string, Workflow>();
    const files = fs
      .readdirSync(this.workflowsDir)
      .filter((f) => f.endsWith(".json"));

    for (const file of files) {
      try {
        const workflow = this.loadFromFilesystem(file);
        const id = path.basename(file, ".json");
        workflows.set(id, workflow);
        console.log(`  ✅ ${id} - ${workflow.metadata?.name || "unnamed"}`);
      } catch (error: any) {
        console.error(`  ❌ Failed to load ${file}: ${error.message}`);
      }
    }

    console.log(`📊 Loaded ${workflows.size} workflow(s)`);
    return workflows;
  }

  /**
   * Normalize workflow structure and apply version-specific transformations
   */
  private normalizeWorkflow(workflow: Workflow): Workflow {
    // Ensure version field exists
    if (!workflow.version) {
      workflow.version = "3.0";
    }

    // Version-specific normalization
    if (workflow.version === "2.0") {
      // If migrating from v2.0 to v3.0, apply transformations here
      console.log(`🔄 Normalizing v2.0 workflow to v3.0 format`);
      // Example: convert old action types to new ones
      // This is where we'd handle backwards compatibility
    }

    // Apply defaults
    if (!workflow.metadata) {
      workflow.metadata = {} as any;
    }
    workflow.capabilities = workflow.capabilities || {};
    workflow.limits = workflow.limits || {
      maxActions: 100,
      maxDuration: 300000, // 5 minutes
      maxLoopIterations: 1000,
      maxParentTreeDepth: 10,
    };

    return workflow;
  }

  /**
   * Convert GitHub gist URLs to raw content URLs
   */
  private convertToRawUrl(url: string): string {
    // Handle GitHub gist URLs
    // https://gist.github.com/user/abc123 -> https://gist.githubusercontent.com/user/abc123/raw/file.json
    if (url.includes("gist.github.com") && !url.includes("raw")) {
      // Try to convert to raw URL
      // This is a simple heuristic - may need refinement
      const match = url.match(/gist\.github\.com\/([^\/]+)\/([^\/]+)/);
      if (match) {
        const [, user, gistId] = match;
        // Fetch gist metadata to get the raw URL
        // For now, assume the first file in the gist
        console.log(
          `🔄 Converting gist URL to raw URL (using first file in gist)`,
        );
        return url.replace(
          "gist.github.com",
          "gist.githubusercontent.com",
        ).concat("/raw");
      }
    }

    // Handle raw.githubusercontent.com URLs (already raw)
    if (url.includes("raw.githubusercontent.com")) {
      return url;
    }

    // Handle github.com blob URLs
    // https://github.com/user/repo/blob/main/file.json -> https://raw.githubusercontent.com/user/repo/main/file.json
    if (url.includes("github.com") && url.includes("/blob/")) {
      return url
        .replace("github.com", "raw.githubusercontent.com")
        .replace("/blob/", "/");
    }

    // Return as-is if already a direct URL
    return url;
  }

  /**
   * Clear the workflow cache
   */
  static clearCache(): void {
    workflowCache.clear();
    console.log(`🗑️  Workflow cache cleared`);
  }

  /**
   * Get cache statistics
   */
  static getCacheStats(): {
    size: number;
    entries: Array<{ url: string; age: number }>;
  } {
    const entries = Array.from(workflowCache.entries()).map(([url, entry]) => ({
      url,
      age: Date.now() - entry.fetchedAt,
    }));

    return {
      size: workflowCache.size,
      entries,
    };
  }
}

// ============================================================================
// Convenience Functions
// ============================================================================

/**
 * Load a single workflow from any source
 */
export async function loadWorkflow(source: WorkflowSource): Promise<Workflow> {
  const loader = new WorkflowLoader();
  return loader.load(source);
}

/**
 * Load workflow from filesystem path
 */
export function loadWorkflowFromFile(filePath: string): Workflow {
  const loader = new WorkflowLoader();
  return loader.loadFromFilesystem(filePath);
}

/**
 * Load workflow from URL
 */
export async function loadWorkflowFromUrl(url: string): Promise<Workflow> {
  const loader = new WorkflowLoader();
  return loader.loadFromUrl(url);
}

/**
 * Load all workflows from directory
 */
export async function loadAllWorkflows(
  workflowsDir?: string,
): Promise<Map<string, Workflow>> {
  const loader = new WorkflowLoader(workflowsDir);
  return loader.loadAll();
}
