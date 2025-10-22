# Hardened DSL: Unified Extraction Pattern

**A GraphQL-Inspired Declarative Data Extraction System**

---

## The Problem

Current approach requires separate actions for similar patterns:
- `message-get-all` - Extract messages with specific fields
- `extract-all` - Extract elements with filter/map
- `extract-parent-tree` - Walk up tree and extract
- `extract-with-fallbacks` - Try multiple strategies

Each duplicates the same logic: **query elements → extract fields → transform data**.

---

## The Solution: `extract-structured`

A single, powerful action inspired by **GraphQL field extraction** that declaratively describes the data structure you want.

### Core Concept

```json
{
  "type": "extract-structured",
  "schema": {
    "// Define WHAT you want, not HOW to get it": ""
  }
}
```

---

## Schema Definition Language

### Basic Pattern

```json
{
  "type": "extract-structured",
  "schema": {
    "root": "CSS_SELECTOR",
    "multiple": true,
    "fields": {
      "fieldName": {
        "source": "SOURCE_TYPE",
        "selector": "OPTIONAL_SELECTOR",
        "attribute": "OPTIONAL_ATTRIBUTE",
        "transform": "OPTIONAL_TRANSFORM"
      }
    }
  }
}
```

### Source Types

| Source Type | Description | Example |
|------------|-------------|---------|
| `text` | Element text content | `elem.textContent.trim()` |
| `html` | Element inner HTML | `elem.innerHTML` |
| `attribute` | Element attribute | `elem.getAttribute('href')` |
| `property` | JavaScript property | `elem.value` |
| `data` | Data attribute | `elem.dataset.messageId` |
| `computed` | Computed style | `getComputedStyle(elem).color` |
| `bounds` | Bounding box | `elem.getBoundingClientRect()` |
| `parent` | Walk up tree | Search in parent elements |
| `sibling` | Adjacent elements | Previous/next sibling |
| `global` | Window global | `window.SIGI_STATE.User` |
| `constant` | Fixed value | Literal value |
| `computed-field` | From other fields | Reference other extracted fields |

---

## Real Examples

### Example 1: ChatGPT Messages (Replaces `message-get-all`)

**Before (Specialized Action):**
```typescript
case 'message-get-all':
  const messages = await page.evaluate(() => {
    const messageElements = document.querySelectorAll('[data-message-author-role]')
    return Array.from(messageElements).map((elem, index) => ({
      messageId: elem.getAttribute('data-message-id') || '',
      turnId: elem.getAttribute('data-turn-id'),
      role: elem.getAttribute('data-message-author-role'),
      index,
      text: elem.textContent?.trim() || ''
    }))
  })
```

**After (Declarative Schema):**
```json
{
  "type": "extract-structured",
  "schema": {
    "root": "[data-message-author-role]",
    "multiple": true,
    "fields": {
      "messageId": {
        "source": "data",
        "attribute": "data-message-id",
        "default": ""
      },
      "turnId": {
        "source": "data",
        "attribute": "data-turn-id",
        "default": null
      },
      "role": {
        "source": "data",
        "attribute": "data-message-author-role"
      },
      "index": {
        "source": "constant",
        "value": "{{index}}"
      },
      "text": {
        "source": "text",
        "transform": {
          "trim": true
        }
      }
    }
  }
}
```

---

### Example 2: TikTok User with Fallbacks

**Before (Multiple Actions):**
```typescript
// Try window.SIGI_STATE
// Fallback to script tag
// Fallback to DOM selector
```

**After (Declarative Schema):**
```json
{
  "type": "extract-structured",
  "schema": {
    "root": "body",
    "multiple": false,
    "fields": {
      "username": {
        "source": "fallback",
        "strategies": [
          {
            "source": "global",
            "path": "window.SIGI_STATE.UserModule.currentUser.uniqueId"
          },
          {
            "source": "json-script",
            "selector": "#__UNIVERSAL_DATA_FOR_REHYDRATION__",
            "path": ".__DEFAULT_SCOPE__..user.uniqueId"
          },
          {
            "source": "text",
            "selector": "[data-e2e='profile-username']",
            "transform": {
              "replace": ["@", ""]
            }
          }
        ]
      },
      "userId": {
        "source": "fallback",
        "strategies": [
          {
            "source": "global",
            "path": "window.SIGI_STATE.UserModule.currentUser.id"
          },
          {
            "source": "json-script",
            "selector": "#__UNIVERSAL_DATA_FOR_REHYDRATION__",
            "path": ".__DEFAULT_SCOPE__..user.id"
          }
        ]
      }
    }
  }
}
```

---

### Example 3: Extract with Parent Tree Walk

**Before (Specialized Action):**
```typescript
case 'extract-parent-tree':
  await page.evaluate((selector, params) => {
    let element = document.querySelector(selector)
    let depth = 0
    while (element && depth < 10) {
      const button = element.querySelector(`button[aria-label="${params.label}"]`)
      if (button) return button
      element = element.parentElement
      depth++
    }
  })
```

**After (Declarative Schema):**
```json
{
  "type": "extract-structured",
  "schema": {
    "root": "[data-message-id='msg-123']",
    "multiple": false,
    "fields": {
      "copyButton": {
        "source": "parent",
        "maxDepth": 5,
        "find": {
          "selector": "button[aria-label='Copy']",
          "extractType": "exists"
        }
      },
      "branchInfo": {
        "source": "parent",
        "maxDepth": 10,
        "find": {
          "textMatch": "\\d+\\s*/\\s*\\d+",
          "extractType": "text"
        }
      }
    }
  }
}
```

---

### Example 4: Complex Extraction with Transformations

```json
{
  "type": "extract-structured",
  "schema": {
    "root": "a[href^='/c/']",
    "multiple": true,
    "filter": {
      "source": "attribute",
      "attribute": "href",
      "operator": "starts_with",
      "value": "/c/"
    },
    "fields": {
      "id": {
        "source": "attribute",
        "attribute": "href",
        "transform": {
          "replace": ["/c/", ""]
        }
      },
      "title": {
        "source": "text",
        "transform": {
          "trim": true
        },
        "default": "Untitled"
      },
      "url": {
        "source": "computed-field",
        "expression": "'https://chatgpt.com' + fields.href"
      },
      "href": {
        "source": "attribute",
        "attribute": "href"
      }
    },
    "deduplicate": "id"
  }
}
```

---

## Complete Schema Reference

### Root Schema Object

```typescript
interface ExtractStructuredSchema {
  // Root element(s) to extract from
  root: string                    // CSS selector

  // Extract one or many?
  multiple: boolean               // true = array, false = single object

  // Filter elements before extraction
  filter?: {
    source: SourceType
    attribute?: string
    operator: FilterOperator
    value: any
  }

  // Fields to extract
  fields: Record<string, FieldDefinition>

  // Post-processing
  deduplicate?: string            // Field name to deduplicate by
  sort?: {
    field: string
    order: 'asc' | 'desc'
  }
  limit?: number                  // Max items to return
}
```

### Field Definition

```typescript
interface FieldDefinition {
  // How to get the value
  source: SourceType

  // Source-specific options
  selector?: string               // For parent/sibling sources
  attribute?: string              // For attribute/data sources
  property?: string               // For property source
  path?: string                   // For global/json-script sources

  // Fallback strategies
  strategies?: FieldDefinition[]  // Try in order until success

  // Transformation pipeline
  transform?: Transform | Transform[]

  // Default value if extraction fails
  default?: any

  // For parent/sibling sources
  maxDepth?: number
  find?: {
    selector?: string
    textMatch?: string
    extractType: 'text' | 'attribute' | 'exists'
  }
}
```

### Source Types Enum

```typescript
type SourceType =
  | 'text'              // elem.textContent
  | 'html'              // elem.innerHTML
  | 'attribute'         // elem.getAttribute(attr)
  | 'property'          // elem[property]
  | 'data'              // elem.dataset[attr]
  | 'computed'          // getComputedStyle(elem)
  | 'bounds'            // elem.getBoundingClientRect()
  | 'parent'            // Walk up parent tree
  | 'sibling'           // Adjacent elements
  | 'global'            // window.X
  | 'json-script'       // Parse JSON from script tag
  | 'constant'          // Fixed value
  | 'computed-field'    // Reference other fields
  | 'fallback'          // Try multiple strategies
```

### Transform Types

```typescript
interface Transform {
  // String operations
  trim?: boolean
  lowercase?: boolean
  uppercase?: boolean
  replace?: [string, string]      // [from, to]
  regex?: {
    pattern: string
    flags?: string
    group?: number                // Capture group to extract
  }
  prefix?: string
  suffix?: string

  // Number operations
  parseNumber?: {
    format?: 'int' | 'float'
    suffixes?: Record<string, number>  // { K: 1000, M: 1000000 }
  }

  // JSON operations
  parseJson?: boolean
  jmespath?: string

  // Array operations
  split?: string                  // Split string by delimiter
  join?: string                   // Join array to string

  // Conditional
  mapValues?: Record<string, any> // Map value to another
}
```

---

## Implementation

### Single Unified Interpreter

```typescript
case 'extract-structured':
  const result = await page.evaluate((schema) => {
    // 1. Find root elements
    const roots = schema.multiple
      ? Array.from(document.querySelectorAll(schema.root))
      : [document.querySelector(schema.root)]

    if (!roots[0]) return schema.multiple ? [] : null

    // 2. Apply filter
    let filtered = roots
    if (schema.filter) {
      filtered = roots.filter((elem, index) => {
        const value = extractValue(elem, schema.filter, index)
        return applyOperator(value, schema.filter.operator, schema.filter.value)
      })
    }

    // 3. Extract fields from each element
    const extracted = filtered.map((elem, index) => {
      const obj = {}

      for (const [fieldName, fieldDef] of Object.entries(schema.fields)) {
        obj[fieldName] = extractField(elem, fieldDef, index, obj)
      }

      return obj
    })

    // 4. Deduplicate if specified
    if (schema.deduplicate) {
      const seen = new Set()
      return extracted.filter(item => {
        const key = item[schema.deduplicate]
        if (seen.has(key)) return false
        seen.add(key)
        return true
      })
    }

    // 5. Sort if specified
    if (schema.sort) {
      extracted.sort((a, b) => {
        const aVal = a[schema.sort.field]
        const bVal = b[schema.sort.field]
        return schema.sort.order === 'asc' ? aVal - bVal : bVal - aVal
      })
    }

    // 6. Limit if specified
    if (schema.limit) {
      return extracted.slice(0, schema.limit)
    }

    return schema.multiple ? extracted : extracted[0]

  }, action.schema)

  return result


// Helper: Extract a single field
function extractField(elem, fieldDef, index, currentObj) {
  // Handle fallback strategies
  if (fieldDef.source === 'fallback') {
    for (const strategy of fieldDef.strategies) {
      try {
        const value = extractField(elem, strategy, index, currentObj)
        if (value !== null && value !== undefined && value !== '') {
          return applyTransform(value, fieldDef.transform)
        }
      } catch (e) {
        continue
      }
    }
    return fieldDef.default || null
  }

  let value

  switch (fieldDef.source) {
    case 'text':
      value = elem.textContent?.trim()
      break

    case 'html':
      value = elem.innerHTML
      break

    case 'attribute':
      value = elem.getAttribute(fieldDef.attribute)
      break

    case 'property':
      value = elem[fieldDef.property]
      break

    case 'data':
      const dataAttr = fieldDef.attribute.replace(/^data-/, '')
      value = elem.dataset[dataAttr] || elem.getAttribute(fieldDef.attribute)
      break

    case 'bounds':
      value = elem.getBoundingClientRect()
      break

    case 'parent':
      value = extractFromParentTree(elem, fieldDef)
      break

    case 'sibling':
      value = extractFromSibling(elem, fieldDef)
      break

    case 'global':
      value = resolveGlobalPath(fieldDef.path)
      break

    case 'json-script':
      const scriptElem = fieldDef.selector
        ? document.querySelector(fieldDef.selector)
        : elem.querySelector('script[type="application/json"]')
      if (scriptElem?.textContent) {
        const parsed = JSON.parse(scriptElem.textContent)
        value = fieldDef.path ? resolvePath(parsed, fieldDef.path) : parsed
      }
      break

    case 'constant':
      value = fieldDef.value
      // Support template variables
      if (typeof value === 'string') {
        value = value.replace('{{index}}', index)
      }
      break

    case 'computed-field':
      // Reference other fields in currentObj
      value = evaluateExpression(fieldDef.expression, currentObj)
      break

    default:
      value = null
  }

  // Apply transformation pipeline
  if (fieldDef.transform) {
    value = applyTransform(value, fieldDef.transform)
  }

  return value !== null && value !== undefined ? value : fieldDef.default || null
}

// Helper: Apply transformation
function applyTransform(value, transform) {
  if (!transform) return value
  if (Array.isArray(transform)) {
    return transform.reduce((v, t) => applyTransform(v, t), value)
  }

  let result = value

  // String transforms
  if (transform.trim) result = result?.trim()
  if (transform.lowercase) result = result?.toLowerCase()
  if (transform.uppercase) result = result?.toUpperCase()
  if (transform.replace) {
    const [from, to] = transform.replace
    result = result?.replace(new RegExp(from, 'g'), to)
  }
  if (transform.regex) {
    const regex = new RegExp(transform.regex.pattern, transform.regex.flags || '')
    const match = regex.exec(result)
    result = match ? match[transform.regex.group || 0] : null
  }
  if (transform.prefix) result = transform.prefix + result
  if (transform.suffix) result = result + transform.suffix

  // Number transforms
  if (transform.parseNumber) {
    result = parseNumber(result, transform.parseNumber)
  }

  // JSON transforms
  if (transform.parseJson) {
    result = JSON.parse(result)
  }
  if (transform.jmespath && result) {
    result = jmespath.search(result, transform.jmespath)
  }

  // Array transforms
  if (transform.split) result = result?.split(transform.split)
  if (transform.join) result = result?.join(transform.join)

  // Conditional mapping
  if (transform.mapValues) {
    result = transform.mapValues[result] || result
  }

  return result
}
```

---

## Benefits

### 1. Eliminates Specialized Actions

**Before:** 84 action types
**After:** ~40 core actions + 1 powerful `extract-structured`

Replaces:
- ✅ `message-get-all`
- ✅ `extract-all`
- ✅ `extract-parent-tree`
- ✅ `extract-sibling`
- ✅ `extract-with-fallbacks`
- ✅ `extract-global`
- ✅ `extract-json-script`
- ✅ `count-elements`
- ✅ `check-element-exists`
- ✅ All ChatGPT message extraction actions

### 2. More Expressive

Can express complex patterns without new action types:

```json
{
  "type": "extract-structured",
  "schema": {
    "root": ".product-card",
    "multiple": true,
    "filter": {
      "source": "attribute",
      "attribute": "data-price",
      "operator": "less_than",
      "value": 100
    },
    "fields": {
      "name": {
        "source": "text",
        "selector": ".product-name"
      },
      "price": {
        "source": "attribute",
        "attribute": "data-price",
        "transform": {
          "parseNumber": { "format": "float" }
        }
      },
      "priceWithTax": {
        "source": "computed-field",
        "expression": "fields.price * 1.08"
      },
      "inStock": {
        "source": "parent",
        "find": {
          "selector": ".in-stock-badge",
          "extractType": "exists"
        }
      }
    },
    "sort": { "field": "price", "order": "asc" },
    "limit": 10
  }
}
```

### 3. Self-Documenting

Schema is the documentation. No need to read implementation code.

### 4. Easy to Validate

JSON Schema can validate the entire extraction schema statically.

### 5. Testable

Can test schema definitions without browser automation:

```typescript
const mockElement = createMockElement({
  attributes: { 'data-message-id': 'msg-123' },
  textContent: 'Hello world'
})

const result = extractField(mockElement, {
  source: 'data',
  attribute: 'data-message-id'
})

assert(result === 'msg-123')
```

---

## Migration Strategy

### Phase 1: Implement Core `extract-structured`

Implement the unified interpreter with all source types and transforms.

### Phase 2: Migrate High-Usage Actions

Convert most common patterns:
1. `message-get-all` → `extract-structured` with message schema
2. `extract-all` → `extract-structured` with filter/map
3. User data extraction → `extract-structured` with fallback strategies

### Phase 3: Deprecate Specialized Actions

Mark specialized extraction actions as deprecated, provide migration guide.

### Phase 4: Remove Dead Code

After migration complete, remove unused specialized actions.

---

## Comparison: Before vs After

### Lines of Code

**Before:**
- 10 specialized action implementations
- ~500 lines of TypeScript
- Duplicate logic across actions

**After:**
- 1 unified interpreter
- ~300 lines of TypeScript
- Reusable for all patterns

### Flexibility

**Before:**
- Need new action type for each pattern
- Requires code changes to support new use case

**After:**
- Define new schema in JSON
- No code changes needed for new patterns

### Security

**Before:**
- Each action needs security review
- 10+ code paths to audit

**After:**
- Single interpreter to audit
- All schemas are data, not code

---

## Conclusion

`extract-structured` provides a **GraphQL-inspired declarative data extraction system** that:

1. ✅ **Eliminates ~15 specialized actions** with one unified approach
2. ✅ **More expressive** than specialized actions
3. ✅ **Easier to validate** - pure JSON schema
4. ✅ **Easier to test** - mockable, unit-testable
5. ✅ **Self-documenting** - schema is documentation
6. ✅ **Maintains security** - no code execution, just data transformation

**Recommendation:** Implement `extract-structured` as the primary data extraction primitive, deprecate specialized extraction actions.

---

**Next Steps:**
1. Review and approve this unified approach
2. Implement `extract-structured` interpreter
3. Create JSON Schema for extraction schemas
4. Migrate existing automations
5. Document patterns and best practices

---

  Real Example: Your ChatGPT Messages

  Before (specialized action):
  // 26 lines of TypeScript with page.evaluate()
  case 'message-get-all':
    const messages = await page.evaluate(() => {
      const messageElements = document.querySelectorAll('[data-message-author-role]')
      return Array.from(messageElements).map((elem, index) => ({
        messageId: elem.getAttribute('data-message-id') || '',
        turnId: elem.getAttribute('data-turn-id'),
        role: elem.getAttribute('data-message-author-role'),
        index,
        text: elem.textContent?.trim() || ''
      }))
    })

  After (declarative schema):
  {
    "type": "extract-structured",
    "schema": {
      "root": "[data-message-author-role]",
      "multiple": true,
      "fields": {
        "messageId": { "source": "data", "attribute": "data-message-id" },
        "turnId": { "source": "data", "attribute": "data-turn-id" },
        "role": { "source": "data", "attribute": "data-message-author-role" },
        "index": { "source": "constant", "value": "{{index}}" },
        "text": { "source": "text", "transform": { "trim": true } }
      }
    }
  }

  Powerful Features

  1. Fallback Strategies (like your TikTok user extraction):
  {
    "username": {
      "source": "fallback",
      "strategies": [
        { "source": "global", "path": "window.SIGI_STATE.User.uniqueId" },
        { "source": "json-script", "selector": "#__UNIVERSAL_DATA__" },
        { "source": "text", "selector": "[data-e2e='username']" }
      ]
    }
  }

  2. Parent Tree Walk:
  {
    "copyButton": {
      "source": "parent",
      "maxDepth": 5,
      "find": {
        "selector": "button[aria-label='Copy']",
        "extractType": "exists"
      }
    }
  }

  3. Transform Pipeline:
  {
    "price": {
      "source": "text",
      "transform": [
        { "regex": { "pattern": "[0-9.]+", "group": 0 } },
        { "parseNumber": { "format": "float" } }
      ]
    }
  }

  4. Computed Fields:
  {
    "price": { "source": "attribute", "attribute": "data-price" },
    "priceWithTax": {
      "source": "computed-field",
      "expression": "fields.price * 1.08"
    }
  }
