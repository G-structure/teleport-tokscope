/**
 * Extract Structured - Unified Extraction Pattern
 *
 * GraphQL-inspired declarative data extraction system
 * Replaces specialized extraction actions with single powerful interpreter
 *
 * Version: 3.0
 */

import type { Page } from "playwright";
import type { ExtractStructuredSchema } from "./workflow-schema.js";

/**
 * NOTE: All extraction logic runs in browser context via page.evaluate()
 * Helper functions are defined inline within the evaluate() call below
 */

// ============================================================================
// Main: Extract Structured Data
// ============================================================================

export async function extractStructured(
  page: Page,
  schema: ExtractStructuredSchema,
): Promise<any> {
  // Pass schema as argument to page.evaluate
  return await page.evaluate((schema) => {
    // All helper functions defined inline in browser context

    function extractFieldValue(
      elem: Element,
      fieldDef: any,
      index: number,
      currentObj: Record<string, any>,
    ): any {
      // Handle fallback strategies
      if (fieldDef.source === "fallback") {
        if (!fieldDef.strategies) {
          return fieldDef.default || null;
        }

        for (const strategy of fieldDef.strategies) {
          try {
            const value = extractFieldValue(elem, strategy, index, currentObj);
            if (value !== null && value !== undefined && value !== "") {
              return applyTransform(value, fieldDef.transform);
            }
          } catch (e) {
            continue;
          }
        }
        return fieldDef.default || null;
      }

      let value: any;

      switch (fieldDef.source) {
        case "text":
          value = elem.textContent?.trim();
          break;

        case "html":
          value = elem.innerHTML;
          break;

        case "attribute":
          value = elem.getAttribute(fieldDef.attribute!);
          break;

        case "property":
          value = (elem as any)[fieldDef.property!];
          break;

        case "data":
          const dataAttr = fieldDef.attribute!.replace(/^data-/, "");
          value =
            (elem as any).dataset[dataAttr] ||
            elem.getAttribute(fieldDef.attribute!);
          break;

        case "bounds":
          const rect = elem.getBoundingClientRect();
          value = {
            x: rect.x,
            y: rect.y,
            width: rect.width,
            height: rect.height,
            top: rect.top,
            right: rect.right,
            bottom: rect.bottom,
            left: rect.left,
          };
          break;

        case "computed":
          const styles = window.getComputedStyle(elem);
          if (fieldDef.property) {
            value = styles.getPropertyValue(fieldDef.property);
          } else {
            value = Object.fromEntries(
              Array.from(styles).map((prop) => [
                prop,
                styles.getPropertyValue(prop),
              ]),
            );
          }
          break;

        case "parent":
          value = extractFromParentTree(elem, fieldDef);
          break;

        case "sibling":
          value = extractFromSibling(elem, fieldDef);
          break;

        case "global":
          value = resolveGlobalPath(fieldDef.path!);
          break;

        case "json-script":
          value = extractFromJsonScript(elem, fieldDef);
          break;

        case "constant":
          value = fieldDef.value;
          if (typeof value === "string") {
            value = value.replace("{{index}}", String(index));
          }
          break;

        case "computed-field":
          value = evaluateComputedField(fieldDef.expression!, currentObj);
          break;

        default:
          value = null;
      }

      if (fieldDef.transform) {
        value = applyTransform(value, fieldDef.transform);
      }

      return value !== null && value !== undefined
        ? value
        : fieldDef.default || null;
    }

    function extractFromParentTree(elem: Element, fieldDef: any): any {
      let parent: Element | null = elem;
      let depth = 0;
      const maxDepth = fieldDef.maxDepth || 10;

      while (parent && depth < maxDepth) {
        if (fieldDef.find?.selector) {
          const found = parent.querySelector(fieldDef.find.selector);
          if (found) {
            switch (fieldDef.find.extractType) {
              case "exists":
                return true;
              case "text":
                return found.textContent?.trim();
              case "attribute":
                return found.getAttribute(fieldDef.attribute || "data-value");
              default:
                return found.textContent?.trim();
            }
          }
        } else if (fieldDef.find?.textMatch) {
          const regex = new RegExp(fieldDef.find.textMatch);
          if (regex.test(parent.textContent || "")) {
            return fieldDef.find.extractType === "text"
              ? parent.textContent?.trim()
              : true;
          }
        }

        parent = parent.parentElement;
        depth++;
      }

      return null;
    }

    function extractFromSibling(elem: Element, fieldDef: any): any {
      const direction = fieldDef.direction || "next";
      const sibling =
        direction === "next"
          ? elem.nextElementSibling
          : elem.previousElementSibling;

      if (!sibling) return null;

      switch (fieldDef.extractType) {
        case "text":
          return sibling.textContent?.trim();
        case "attribute":
          return sibling.getAttribute(fieldDef.attribute || "data-value");
        case "exists":
          return true;
        default:
          return sibling.textContent?.trim();
      }
    }

    function resolveGlobalPath(path: string): any {
      const parts = path.split(".").slice(1);
      let obj: any = window;

      for (const part of parts) {
        if (obj === null || obj === undefined) return null;
        obj = obj[part];
      }

      return obj;
    }

    function extractFromJsonScript(elem: Element, fieldDef: any): any {
      const scriptElem = fieldDef.selector
        ? document.querySelector(fieldDef.selector)
        : elem.querySelector('script[type="application/json"]');

      if (!scriptElem?.textContent) return null;

      try {
        const parsed = JSON.parse(scriptElem.textContent);

        if (fieldDef.path) {
          const pathParts = fieldDef.path.split(".").filter((p: string) => p);
          let val: any = parsed;

          for (const part of pathParts) {
            if (val === null || val === undefined) break;
            val = val[part];
          }

          return val;
        }

        return parsed;
      } catch (e) {
        return null;
      }
    }

    function evaluateComputedField(
      expression: string,
      obj: Record<string, any>,
    ): any {
      const expr = expression.replace(/fields\./g, "obj.");

      try {
        const func = new Function("obj", `return ${expr}`);
        return func(obj);
      } catch (e) {
        console.warn(`Failed to evaluate computed field: ${expression}`, e);
        return null;
      }
    }

    function applyTransform(value: any, transform: any): any {
      if (!transform) return value;

      if (Array.isArray(transform)) {
        return transform.reduce(
          (v: any, t: any) => applyTransform(v, t),
          value,
        );
      }

      let result = value;

      if (transform.trim && typeof result === "string") {
        result = result.trim();
      }
      if (transform.lowercase && typeof result === "string") {
        result = result.toLowerCase();
      }
      if (transform.uppercase && typeof result === "string") {
        result = result.toUpperCase();
      }
      if (transform.replace && typeof result === "string") {
        const [from, to] = transform.replace;
        result = result.replace(new RegExp(from, "g"), to);
      }
      if (transform.regex && typeof result === "string") {
        const regex = new RegExp(
          transform.regex.pattern,
          transform.regex.flags || "",
        );
        const match = regex.exec(result);
        result = match ? match[transform.regex.group || 0] : null;
      }
      if (transform.prefix && typeof result === "string") {
        result = transform.prefix + result;
      }
      if (transform.suffix && typeof result === "string") {
        result = result + transform.suffix;
      }

      if (transform.parseNumber && typeof result === "string") {
        const str = result;
        const num = parseFloat(str.replace(/[^0-9.]/g, ""));

        if (str.match(/K/i)) {
          result = num * 1000;
        } else if (str.match(/M/i)) {
          result = num * 1000000;
        } else if (str.match(/B/i)) {
          result = num * 1000000000;
        } else {
          result = num;
        }

        if (transform.parseNumber.format === "int") {
          result = Math.floor(result);
        }
      }

      if (transform.parseJson && typeof result === "string") {
        try {
          result = JSON.parse(result);
        } catch (e) {
          result = null;
        }
      }

      if (transform.split && typeof result === "string") {
        result = result.split(transform.split);
      }
      if (transform.join && Array.isArray(result)) {
        result = result.join(transform.join);
      }

      if (transform.mapValues) {
        result =
          transform.mapValues[result] !== undefined
            ? transform.mapValues[result]
            : result;
      }

      return result;
    }

    function applyOperator(
      value: any,
      operator: string,
      testValue: any,
    ): boolean {
      switch (operator) {
        case "equals":
          return value === testValue;
        case "contains":
          return typeof value === "string" && value.includes(testValue);
        case "starts_with":
          return typeof value === "string" && value.startsWith(testValue);
        case "ends_with":
          return typeof value === "string" && value.endsWith(testValue);
        case "matches_regex":
          return new RegExp(testValue).test(String(value));
        case "greater_than":
          return parseFloat(value) > parseFloat(testValue);
        case "less_than":
          return parseFloat(value) < parseFloat(testValue);
        default:
          return false;
      }
    }

    // Main extraction logic
    // 1. Find root elements
    const roots = schema.multiple
      ? Array.from(document.querySelectorAll(schema.root))
      : [document.querySelector(schema.root)];

    if (!roots[0]) return schema.multiple ? [] : null;

    // 2. Apply filter
    let filtered = roots.filter((elem): elem is Element => elem !== null);

    if (schema.filter) {
      filtered = filtered.filter((elem, index) => {
        const value = extractFieldValue(
          elem,
          {
            source: schema.filter!.source,
            attribute: schema.filter!.attribute,
          },
          index,
          {},
        );
        return applyOperator(
          value,
          schema.filter!.operator,
          schema.filter!.value,
        );
      });
    }

    // 3. Extract fields from each element
    const extracted = filtered.map((elem, index) => {
      const obj: Record<string, any> = {};

      for (const [fieldName, fieldDef] of Object.entries(schema.fields)) {
        obj[fieldName] = extractFieldValue(elem, fieldDef, index, obj);
      }

      return obj;
    });

    // 4. Deduplicate if specified
    let result = extracted;
    if (schema.deduplicate) {
      const seen = new Set();
      result = extracted.filter((item) => {
        const key = item[schema.deduplicate!];
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    }

    // 5. Sort if specified
    if (schema.sort) {
      result.sort((a, b) => {
        const aVal = a[schema.sort!.field];
        const bVal = b[schema.sort!.field];
        const order = schema.sort!.order === "asc" ? 1 : -1;
        return (aVal > bVal ? 1 : aVal < bVal ? -1 : 0) * order;
      });
    }

    // 6. Limit if specified
    if (schema.limit) {
      result = result.slice(0, schema.limit);
    }

    return schema.multiple ? result : result[0];
  }, schema);
}
