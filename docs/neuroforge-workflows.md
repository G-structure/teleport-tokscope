# NeuroForge AI Overlay Workflows

## 10 Interactive Automation Patterns

---

## Introduction

This document showcases **10 real-world workflow examples** demonstrating how NeuroForge's AI overlay system guides users through browser automation creation. Each workflow illustrates the **coordinate mapping chain**, **AI decision points**, and **dynamic UI generation** that make NeuroForge unique.

### Reading This Document

Each workflow follows this structure:

1. **Scenario** — What the user wants to automate
2. **Visual Diagram** — ASCII art showing the three-layer system
3. **Coordinate Flow** — Exact transformation chain from canvas to browser
4. **Interaction Sequence** — Step-by-step user actions and AI responses
5. **AI Decision Points** — Where Claude Code SDK makes intelligent choices
6. **Generated Code** — Output automation library

### The Three-Layer System (Reminder)

```
┌─────────────────────────────────────────────────────────┐
│  Layer 1: AI Overlay Canvas (NeuroForge)                │
│  • Dynamic UI elements (buttons, inputs, annotations)   │
│  • Element highlights and selection zones               │
│  • Contextual questions from AI                         │
└─────────────────────────────────────────────────────────┘
                         ↓ (coordinate mapping)
┌─────────────────────────────────────────────────────────┐
│  Layer 2: Neko Portal Video Stream (SolidJS)            │
│  • WebRTC live browser view                             │
│  • Read-only visual representation                      │
└─────────────────────────────────────────────────────────┘
                         ↓ (CDP/Playwright)
┌─────────────────────────────────────────────────────────┐
│  Layer 3: Actual Browser (Playwright/CDP)               │
│  • Real Chromium instance                               │
│  • Element inspection and automation                    │
└─────────────────────────────────────────────────────────┘
```

---

## Workflow 1: Login Flow Identification

### Scenario
User wants to automate authentication for a SaaS dashboard. NeuroForge detects login elements through hover-based element detection with AI confirmation.

### Visual Diagram

```
Browser View (Layer 2):              AI Overlay (Layer 1):
┌─────────────────────────┐          ┌─────────────────────────┐
│                         │          │  ┌────────────────────┐ │
│  ┏━━━━━━━━━━━━━━━━━┓  │          │  │ Is this the email  │ │
│  ┃ Login to Dashboard┃  │          │  │ input field?       │ │
│  ┗━━━━━━━━━━━━━━━━━┛  │          │  │                    │ │
│                         │          │  │  [Yes]  [No]       │ │
│  Email: [____________]  │   ←──┐   │  │  [Skip This Step]  │ │
│         ↑ User hovers   │      │   │  └────────────────────┘ │
│                         │      │   │         ↓ (positioned   │
│  Password: [_________]  │      │   │          at hover loc)  │
│                         │      └───┼─────────────────────────┤
│  [ Login ]              │          │   Highlight box around  │
│                         │          │   email input (yellow)  │
└─────────────────────────┘          └─────────────────────────┘
```

### Coordinate Flow

```
[1] User Action
    User hovers over email input field
    Canvas position: (320, 180)

[2] Canvas → Display Transform
    Overlay canvas: 960x540
    Video display: 960x540 (1:1 in this case)
    Transformed: (320, 180)

[3] Display → Browser Transform
    Video: 960x540
    Remote browser: 1920x1080
    Scale factor: 2x
    Browser position: (640, 360)

[4] CDP Element Query
    await CDP.DOM.getNodeForLocation({ x: 640, y: 360 })
    Returns: {
      nodeId: 42,
      tag: 'input',
      type: 'email',
      name: 'user_email',
      placeholder: 'Enter your email'
    }

[5] AI Analysis (Claude Code SDK)
    Input: { tag: 'input', type: 'email', context: 'near login button' }
    AI Decision: "This is likely the email field for authentication"

    AI generates question:
    "Is this the email input field for login?"

[6] Dynamic UI Render
    Overlay draws at canvas position (320, 180):
    • Yellow highlight box around input (calculated from CDP bounds)
    • Popup dialog: "Is this the email input field?"
    • Buttons: [Yes] [No] [Skip This Step]

[7] User Response
    User clicks [Yes]

[8] AI Follow-up Question
    "What should I name this parameter?"
    Default: "email" (extracted from input name attribute)
    User confirms or edits

[9] Action Recording
    Save to automation graph:
    {
      step: 1,
      action: 'fill',
      selector: 'input[type="email"][name="user_email"]',
      paramName: 'email',
      intent: 'authentication',
      required: true
    }

[10] AI Continues
     "Great! Now hover over the password field..."
     Overlay shows arrow pointing down toward password input
```

### AI Decision Points

1. **Element Classification**: Determines this is an auth flow (not data entry or search)
2. **Parameter Naming**: Suggests semantic name based on HTML attributes
3. **Required vs Optional**: Marks email as required (part of critical auth path)
4. **Next Step Prediction**: Anticipates password field will follow

### Generated Code

```typescript
// Output: lib/saas-dashboard-auth.ts

export class SAASDashboardAuthClient {
  private page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  /**
   * Authenticate user with email and password
   * @param email - User email address
   * @param password - User password
   */
  async login(email: string, password: string): Promise<void> {
    // Navigate to login page
    await this.page.goto('https://dashboard.example.com/login');

    // Fill email field (detected via NeuroForge demonstration)
    await this.page.fill('input[type="email"][name="user_email"]', email);

    // Fill password field
    await this.page.fill('input[type="password"][name="user_password"]', password);

    // Click login button
    await this.page.click('button[type="submit"]');

    // Wait for navigation to complete
    await this.page.waitForURL('**/dashboard');
  }

  /**
   * Check if user is authenticated
   */
  async isAuthenticated(): Promise<boolean> {
    const url = this.page.url();
    return url.includes('/dashboard');
  }
}
```

---

## Workflow 2: Data Extraction Zones

### Scenario
User wants to scrape product information from an e-commerce site. NeuroForge uses **resizable semi-transparent boxes** to define extraction areas.

### Visual Diagram

```
Browser View (Layer 2):              AI Overlay (Layer 1):
┌─────────────────────────┐          ┌─────────────────────────┐
│  Product: iPhone 15 Pro │          │ ╔═══════════════════╗   │
│  ┏━━━━━━━━━━━━━━━━━┓  │          │ ║ TITLE ZONE        ║   │
│  ┃   [Product Img] ┃  │          │ ║ (drag to resize)  ║   │
│  ┗━━━━━━━━━━━━━━━━━┛  │          │ ╚═══════════════════╝   │
│                         │          │    ↓                    │
│  Price: $999            │          │ ╔═══════════════════╗   │
│  Color: Natural Titanium│          │ ║ PRICE ZONE        ║   │
│  Storage: 256GB         │          │ ║ [✓ Confirmed]     ║   │
│                         │          │ ╚═══════════════════╝   │
│  [Add to Cart]          │          │                         │
│                         │          │ Controls:               │
└─────────────────────────┘          │ [+ Add Zone]            │
                                     │ [✓ Done]                │
                                     └─────────────────────────┘
```

### Coordinate Flow

```
[1] User Action
    User presses Alt+Z (hotkey for "define extraction zone")
    AI: "Click and drag to define the area containing product title"

[2] Initial Click
    User clicks at canvas (200, 80)
    Browser: (400, 160)
    CDP: No query yet (waiting for drag completion)

[3] Drag to Define Zone
    User drags to canvas (500, 120)
    Overlay draws semi-transparent blue box:
    • Top-left: (200, 80)
    • Bottom-right: (500, 120)
    • Dimensions: 300x40 px on canvas

    Real browser zone:
    • Top-left: (400, 160)
    • Bottom-right: (1000, 240)
    • Dimensions: 600x80 px

[4] CDP Query on Release
    Query all elements within browser bounds:
    await CDP.DOM.getDocument()
    await CDP.DOM.querySelectorAll('[data-role="product-title"], h1, h2')

    Filter by bounding box intersection:
    Elements found:
    - <h1 class="product-name">iPhone 15 Pro</h1>
    - <span class="product-brand">Apple</span>

[5] AI Analysis
    Input: { elements: 2, primary: 'h1', text: 'iPhone 15 Pro' }
    AI Decision: "This zone contains the product title"

    AI asks: "I found 'iPhone 15 Pro' in this area. What should I call this field?"
    Suggestions: [Title] [Product Name] [Name]

[6] User Selects
    User clicks [Product Name]

[7] Zone Confirmed
    Overlay changes box color to green
    Shows checkmark: ✓ Product Name

    Zone becomes resizable:
    • Corner handles appear
    • User can adjust if needed

[8] AI Prompts Next Zone
    "Great! Now define the price zone..."
    Previous zone stays visible but dimmed

[9] Action Recording
    {
      extractionZones: [
        {
          name: 'productName',
          selector: 'h1.product-name',
          bounds: { x: 400, y: 160, w: 600, h: 80 },
          extractType: 'text',
          required: true
        }
      ]
    }

[10] User Completes Additional Zones
     Defines: price, color, storage
     Clicks [✓ Done]
```

### User Interaction Sequence

```
1. User: Presses Alt+Z
   AI: "Define extraction zone for product title"

2. User: Drags box over title area
   Overlay: Shows blue selection rectangle

3. User: Releases mouse
   AI: "I found 'iPhone 15 Pro'. What should I call this?"
   Overlay: Shows buttons [Title] [Product Name] [Name]

4. User: Clicks [Product Name]
   AI: "Perfect! Now define the price zone"
   Overlay: First zone turns green with ✓

5. User: Drags box over "$999"
   AI: "I see a price. Should I parse this as a number?"
   Overlay: [Yes - Extract as number] [No - Keep as text]

6. User: Clicks [Yes - Extract as number]
   AI: "Got it. Any more data to extract?"
   Overlay: [+ Add Another Zone] [✓ I'm Done]

7. User: Adds 2 more zones (color, storage)

8. User: Clicks [✓ I'm Done]
   AI: "Generating extraction function..."
```

### AI Decision Points

1. **Element Selection**: Chooses most semantic element (h1 over span) within zone
2. **Data Type Detection**: Recognizes "$999" as currency, offers number parsing
3. **Field Naming**: Suggests camelCase names from detected content
4. **Extraction Strategy**: Decides between `.textContent`, `.innerText`, or attribute extraction

### Generated Code

```typescript
// Output: lib/product-scraper.ts

export interface ProductData {
  productName: string;
  price: number;
  color: string;
  storage: string;
}

export class ProductScraper {
  private page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  /**
   * Extract product information from page
   * Generated from NeuroForge extraction zones
   */
  async extractProductData(): Promise<ProductData> {
    // Extract product name (Zone 1: x:400, y:160)
    const productName = await this.page.textContent('h1.product-name');
    if (!productName) throw new Error('Product name not found');

    // Extract price (Zone 2: parsed as number)
    const priceText = await this.page.textContent('.product-price');
    const price = parseFloat(priceText?.replace(/[^0-9.]/g, '') || '0');

    // Extract color (Zone 3)
    const color = await this.page.textContent('[data-attribute="color"]');

    // Extract storage (Zone 4)
    const storage = await this.page.textContent('[data-attribute="storage"]');

    return {
      productName: productName.trim(),
      price,
      color: color?.trim() || '',
      storage: storage?.trim() || ''
    };
  }

  /**
   * Extract data from multiple products on a listing page
   */
  async extractProductList(): Promise<ProductData[]> {
    const products: ProductData[] = [];

    // Find all product containers
    const productElements = await this.page.$$('.product-item');

    for (const element of productElements) {
      const productName = await element.$eval('h1.product-name', el => el.textContent);
      const priceText = await element.$eval('.product-price', el => el.textContent);
      const price = parseFloat(priceText?.replace(/[^0-9.]/g, '') || '0');

      products.push({
        productName: productName?.trim() || '',
        price,
        color: '',
        storage: ''
      });
    }

    return products;
  }
}
```

---

## Workflow 3: Form Auto-Fill Mapping

### Scenario
User wants to automate filling out a multi-field registration form. NeuroForge uses **drag-to-connect UI** to map data fields to form inputs.

### Visual Diagram

```
Browser View (Layer 2):              AI Overlay (Layer 1):
┌─────────────────────────┐          ┌─────────────────────────┐
│  Registration Form      │          │  Data Mapping:          │
│                         │          │                         │
│  First Name: [____]  ●──┼──────────┼→ ● user.firstName       │
│                         │          │                         │
│  Last Name:  [____]  ●──┼──────────┼→ ● user.lastName        │
│                         │          │                         │
│  Email:      [____]  ●──┼──────────┼→ ● user.email           │
│                         │          │                         │
│  Phone:      [____]  ●  │          │   ● user.phone          │
│                    (drag)          │   (not connected)       │
│  Country:    [▼___]  ●──┼──────────┼→ ● user.country         │
│                         │          │                         │
│  [ Submit ]             │          │  [Auto-Map Remaining]   │
└─────────────────────────┘          │  [Generate Code]        │
                                     └─────────────────────────┘
```

### Coordinate Flow

```
[1] AI Initialization
    NeuroForge scans page for form elements
    CDP query: document.querySelectorAll('input, select, textarea')

    Found 5 form fields:
    - input[name="first_name"] at (300, 100)
    - input[name="last_name"] at (300, 150)
    - input[name="email"] at (300, 200)
    - input[name="phone"] at (300, 250)
    - select[name="country"] at (300, 300)

[2] AI Creates Connection Points
    For each form field, overlay renders:
    • Circle (●) on the right side of input
    • Canvas positions calculated from browser bounds

    Example for first_name:
    Browser bounds: { x: 300, y: 100, w: 200, h: 30 }
    Connection point: (500 + 10, 115) → canvas: (255, 57)

[3] AI Suggests Data Schema
    Based on form analysis, AI proposes:
    {
      firstName: string,
      lastName: string,
      email: string,
      phone: string,
      country: string
    }

    Renders on overlay right panel at (600, 100) canvas coords

[4] User Drags Connection
    User clicks circle next to "First Name" input
    Mouse down at canvas (255, 57)

    User drags to "user.firstName" in data panel
    Mouse move to canvas (650, 80)

    Overlay renders Bezier curve connecting points:
    ctx.beginPath()
    ctx.moveTo(255, 57)
    ctx.bezierCurveTo(400, 57, 500, 80, 650, 80)
    ctx.stroke()

[5] User Releases Connection
    Mouse up at canvas (650, 80)

    AI validates connection:
    - Input type: text
    - Data type: string
    - Compatible: ✓

    Connection saved:
    {
      formField: 'input[name="first_name"]',
      dataField: 'firstName',
      connectionValid: true
    }

[6] User Continues Mapping
    Connects lastName, email, country
    Skips phone (leaves unconnected)

[7] AI Notices Unmapped Field
    "I see 'phone' is not mapped. Should I:"
    [Auto-fill with empty string]
    [Make it optional]
    [Remove from form]

[8] User Selects [Make it optional]

[9] Action Recording
    {
      formMapping: {
        'input[name="first_name"]': { param: 'firstName', required: true },
        'input[name="last_name"]': { param: 'lastName', required: true },
        'input[name="email"]': { param: 'email', required: true },
        'input[name="phone"]': { param: 'phone', required: false },
        'select[name="country"]': { param: 'country', required: true }
      }
    }
```

### User Interaction Sequence

```
1. User: Navigates to registration page, presses Alt+M (map form)
   AI: "I found 5 form fields. Let me suggest a data structure..."
   Overlay: Shows form fields (left) and data structure (right)

2. AI: "Drag from each form field to connect it to your data"
   Overlay: Renders connection points (●) next to each input

3. User: Drags from "First Name" input to "firstName" data field
   Overlay: Shows live Bezier curve following mouse

4. User: Releases on "firstName"
   AI: "✓ Connected: first_name → firstName"
   Overlay: Curve turns green and solidifies

5. User: Connects 3 more fields (lastName, email, country)

6. User: Skips phone field

7. AI: "Phone field is unmapped. What should I do?"
   Overlay: [Auto-fill empty] [Optional] [Remove]

8. User: Clicks [Optional]
   AI: "Got it. Ready to generate form-filling code?"

9. User: Clicks [Generate Code]
   AI: "Creating FormFiller class..."
```

### AI Decision Points

1. **Form Detection**: Identifies <form> boundary and groups related inputs
2. **Data Type Inference**: Matches input types to TypeScript types (email→string, number→number)
3. **Required Field Detection**: Checks for `required` attribute and form validation
4. **Parameter Naming**: Converts snake_case input names to camelCase params

### Generated Code

```typescript
// Output: lib/registration-form-filler.ts

export interface RegistrationData {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;  // Optional (user specified)
  country: string;
}

export class RegistrationFormFiller {
  private page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  /**
   * Fill registration form with provided data
   * Mapping generated via NeuroForge drag-to-connect interface
   */
  async fillRegistrationForm(data: RegistrationData): Promise<void> {
    // Fill first name (required)
    await this.page.fill('input[name="first_name"]', data.firstName);

    // Fill last name (required)
    await this.page.fill('input[name="last_name"]', data.lastName);

    // Fill email (required)
    await this.page.fill('input[name="email"]', data.email);

    // Fill phone (optional)
    if (data.phone) {
      await this.page.fill('input[name="phone"]', data.phone);
    }

    // Select country (required)
    await this.page.selectOption('select[name="country"]', data.country);
  }

  /**
   * Submit the registration form
   */
  async submitRegistration(data: RegistrationData): Promise<void> {
    await this.fillRegistrationForm(data);
    await this.page.click('button[type="submit"]');

    // Wait for success indicator
    await this.page.waitForSelector('.registration-success', { timeout: 10000 });
  }

  /**
   * Validate form fields before submission
   */
  async validateForm(data: RegistrationData): Promise<{ valid: boolean; errors: string[] }> {
    const errors: string[] = [];

    if (!data.firstName) errors.push('First name is required');
    if (!data.lastName) errors.push('Last name is required');
    if (!data.email || !data.email.includes('@')) errors.push('Valid email is required');
    if (!data.country) errors.push('Country is required');

    return {
      valid: errors.length === 0,
      errors
    };
  }
}
```

---

## Workflow 4: Navigation Flow Graph

### Scenario
User demonstrates clicking through a multi-page checkout flow. NeuroForge visualizes the navigation as a **node-based graph** that updates in real-time.

### Visual Diagram

```
Browser View (Layer 2):              AI Overlay (Layer 1):
┌─────────────────────────┐          ┌─────────────────────────┐
│  Shopping Cart          │          │   Navigation Graph:     │
│                         │          │                         │
│  Items: 3               │          │   ┌──────────┐          │
│  Total: $297            │          │   │  Cart    │          │
│                         │          │   │ (current)│          │
│  [Checkout] ← clicked   │          │   └────┬─────┘          │
│                         │          │        │                │
└─────────────────────────┘          │        ▼                │
                                     │   ┌──────────┐          │
After click:                         │   │ Shipping │          │
┌─────────────────────────┐          │   │  Info    │          │
│  Shipping Information   │          │   └────┬─────┘          │
│                         │          │        │                │
│  Address: [_________]   │          │        ▼                │
│  City:    [_________]   │          │   ┌──────────┐          │
│                         │          │   │ Payment  │          │
│  [Continue to Payment]  │          │   │ (predict)│          │
│                         │          │   └──────────┘          │
└─────────────────────────┘          │                         │
                                     │   [Finish Recording]    │
                                     └─────────────────────────┘
```

### Coordinate Flow

```
[1] Initial Page Load
    URL: /cart
    AI detects page context via URL and <h1>Shopping Cart</h1>

    Overlay renders first node:
    Canvas position: (650, 100)
    Node content: "Cart (current)"
    Style: Green border (active state)

[2] User Clicks Checkout Button
    Canvas click: (380, 220)
    Browser: (760, 440)

    CDP query at (760, 440):
    Element: <button class="checkout-btn">Checkout</button>

[3] AI Detects Click Action
    Before click, AI captures:
    - Current URL: /cart
    - Current page title: "Shopping Cart"
    - Click target: button.checkout-btn

    Execute click via Playwright:
    await page.click('button.checkout-btn')

[4] AI Detects Navigation
    URL changed: /cart → /checkout/shipping
    Page title changed: "Shipping Information"

    Overlay updates graph:
    - Dim previous node (Cart)
    - Draw arrow from Cart to new node
    - Create new node at (650, 200): "Shipping Info (current)"
    - Animate transition (fade in)

[5] Action Recording
    {
      step: 1,
      fromPage: '/cart',
      action: 'click',
      selector: 'button.checkout-btn',
      toPage: '/checkout/shipping',
      navigationType: 'SPA' // or 'full-page-load'
    }

[6] AI Predicts Next Step
    Analyzes shipping page:
    - Found "Continue to Payment" button
    - Assumes payment page follows

    Overlay renders predicted node:
    Canvas position: (650, 300)
    Style: Dashed border (predicted, not visited)
    Content: "Payment (predicted)"

[7] User Fills Shipping Form
    AI watches form interactions, doesn't add to nav graph
    (Form filling handled by separate workflow)

[8] User Clicks Continue
    Canvas click: (420, 280)
    Browser: (840, 560)

    Confirmed element: button[type="submit"]

[9] Navigation to Payment Page
    URL: /checkout/shipping → /checkout/payment

    Overlay updates:
    - Predicted node becomes confirmed (solid border)
    - Turns green (current page)
    - Previous node (Shipping) dims

[10] User Completes Flow
     Clicks [Finish Recording]

     AI generates navigation function with all steps
```

### User Interaction Sequence

```
1. User: On /cart page, presses Alt+N (navigation recording)
   AI: "I'll track your navigation path. Just browse normally."
   Overlay: Shows first node "Cart"

2. User: Clicks [Checkout]
   AI: "Navigated to Shipping page. I'll add this to the flow."
   Overlay: Animates arrow from Cart → Shipping
   Sound: Soft "pop" notification

3. AI: "I see a 'Continue to Payment' button. Is this the next step?"
   Overlay: Shows predicted Payment node with dashed border

4. User: Fills shipping form (AI observes but doesn't interrupt)

5. User: Clicks [Continue to Payment]
   AI: "Perfect! Prediction confirmed."
   Overlay: Dashed border becomes solid, node turns green

6. User: Arrives at payment page
   AI: "I detect this might be the final step. Should I:"
   Overlay: [Add another step] [This is the end]

7. User: Clicks [This is the end]

8. AI: "Great! I recorded a 3-step checkout flow:"
   Overlay: Shows complete graph with all nodes connected

   AI: "Should I generate:"
   [Navigation helper] [Complete checkout automation] [Both]

9. User: Clicks [Complete checkout automation]

10. AI: "Generating CheckoutAutomation class with all steps..."
```

### AI Decision Points

1. **Navigation Detection**: Distinguishes SPA transitions (URL hash) from full page loads
2. **Step Prediction**: Analyzes buttons/links to predict next page
3. **Flow Termination**: Detects end of flow (no more navigation, confirmation page)
4. **Error Handling**: Identifies alternate paths (e.g., validation errors)

### Generated Code

```typescript
// Output: lib/checkout-automation.ts

export interface CheckoutData {
  shipping: {
    address: string;
    city: string;
    zip: string;
  };
  payment: {
    cardNumber: string;
    expiry: string;
    cvv: string;
  };
}

export class CheckoutAutomation {
  private page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  /**
   * Complete checkout flow from cart to confirmation
   * Navigation flow recorded via NeuroForge:
   *   Cart → Shipping Info → Payment → Confirmation
   */
  async completeCheckout(data: CheckoutData): Promise<string> {
    // Step 1: Start from cart page
    await this.navigateToCart();

    // Step 2: Proceed to shipping
    await this.proceedToShipping();

    // Step 3: Fill and submit shipping info
    await this.fillShippingInfo(data.shipping);

    // Step 4: Fill and submit payment
    await this.fillPaymentInfo(data.payment);

    // Step 5: Get confirmation
    const orderNumber = await this.getOrderConfirmation();

    return orderNumber;
  }

  private async navigateToCart(): Promise<void> {
    if (!this.page.url().includes('/cart')) {
      await this.page.goto('/cart');
    }
    await this.page.waitForSelector('button.checkout-btn');
  }

  private async proceedToShipping(): Promise<void> {
    await this.page.click('button.checkout-btn');
    await this.page.waitForURL('**/checkout/shipping');
  }

  private async fillShippingInfo(shipping: CheckoutData['shipping']): Promise<void> {
    await this.page.fill('input[name="address"]', shipping.address);
    await this.page.fill('input[name="city"]', shipping.city);
    await this.page.fill('input[name="zip"]', shipping.zip);

    await this.page.click('button[type="submit"]');
    await this.page.waitForURL('**/checkout/payment');
  }

  private async fillPaymentInfo(payment: CheckoutData['payment']): Promise<void> {
    await this.page.fill('input[name="card_number"]', payment.cardNumber);
    await this.page.fill('input[name="expiry"]', payment.expiry);
    await this.page.fill('input[name="cvv"]', payment.cvv);

    await this.page.click('button[type="submit"]');
    await this.page.waitForURL('**/checkout/confirmation');
  }

  private async getOrderConfirmation(): Promise<string> {
    const orderElement = await this.page.waitForSelector('.order-number');
    const orderNumber = await orderElement.textContent();
    return orderNumber?.trim() || '';
  }

  /**
   * Navigate to specific step in checkout flow
   */
  async goToStep(step: 'cart' | 'shipping' | 'payment'): Promise<void> {
    const stepUrls = {
      cart: '/cart',
      shipping: '/checkout/shipping',
      payment: '/checkout/payment'
    };

    await this.page.goto(stepUrls[step]);
  }
}
```

---

## Workflow 5: List/Table Column Selector

### Scenario
User wants to extract specific columns from a data table. NeuroForge highlights columns on hover and associates them with header names.

### Visual Diagram

```
Browser View (Layer 2):              AI Overlay (Layer 1):
┌─────────────────────────────┐      ┌─────────────────────────┐
│  Employee Directory         │      │  Selected Columns:      │
│  ┏━━━━━┳━━━━━━┳━━━━━━┳━━━━┓│      │                         │
│  ┃ Name┃ Email┃ Dept ┃ ... ┃│      │  ✓ Name                 │
│  ┣━━━━━╋━━━━━━╋━━━━━━╋━━━━┫│      │  ✓ Email                │
│  ┃ John┃ j@.. ┃ Eng  ┃ ... ┃│      │  ☐ Department           │
│  ┃ Sara┃ s@.. ┃ Sales┃ ... ┃│      │  ☐ Start Date           │
│  ┃ Mike┃ m@.. ┃ Eng  ┃ ... ┃│      │                         │
│  ┗━━━━━┻━━━━━━┻━━━━━━┻━━━━┛│      │  Column hover:          │
│     ↑                       │      │  ┌──────────────────┐   │
│  (user hovers               │      │  │ "Name"           │   │
│   over Email column)        │      │  │ 15 rows detected │   │
│                             │      │  │                  │   │
└─────────────────────────────┘      │  │ [Select Column]  │   │
                                     │  └──────────────────┘   │
   Overlay shows vertical            │                         │
   highlight over entire column      │  [Extract Table]        │
   (semi-transparent blue)           └─────────────────────────┘
```

### Coordinate Flow

```
[1] User Activates Column Selector
    Presses Alt+T (table extraction mode)

    AI scans page:
    CDP query: document.querySelector('table')
    Found table at browser (200, 150)

[2] AI Analyzes Table Structure
    Extract headers:
    - th elements: ["Name", "Email", "Department", "Start Date"]
    - Column count: 4
    - Row count: 15

    Overlay renders table outline:
    Browser bounds: (200, 150, 800, 450)
    Canvas bounds: (100, 75, 400, 225)

[3] User Hovers Over Email Column
    Mouse position canvas: (220, 100)
    Browser: (440, 200)

    CDP query: Get element at position
    Element: <td>j@example.com</td>

    AI calculates column index:
    - Cell is in column 2 (0-indexed: Email)
    - Header: <th>Email</th>

[4] Overlay Highlights Entire Column
    Get all cells in column 2:
    Browser x-range: (400-500)

    Draw vertical highlight:
    Canvas coordinates:
    for (let row = 0; row < 15; row++) {
      const cellBounds = getCellBounds(row, 1)
      const canvasBounds = browserToCanvas(cellBounds)
      ctx.fillRect(canvasBounds.x, canvasBounds.y,
                   canvasBounds.w, canvasBounds.h)
    }

    Style: rgba(0, 100, 255, 0.2) // Semi-transparent blue

[5] AI Shows Column Info Popup
    Popup position: Canvas (220, 60) // Above cursor

    Content:
    - Column name: "Email"
    - Rows detected: 15
    - Sample values: ["j@example.com", "s@example.com", ...]
    - Suggested type: string (email format)

    Button: [Select Column]

[6] User Clicks [Select Column]
    Column added to selection:

    Highlight color changes: Blue → Green
    Checkbox in right panel: ☐ Email → ✓ Email

[7] Action Recording
    {
      table: {
        selector: 'table.employee-directory',
        columns: [
          {
            index: 1,
            header: 'Email',
            selector: 'td:nth-child(2)',
            dataType: 'string',
            format: 'email'
          }
        ]
      }
    }

[8] User Selects Name Column
    Hovers over column 1, clicks [Select Column]

    Now 2 columns selected:
    - Name (index 0)
    - Email (index 1)

[9] AI Asks About Extraction Mode
    "How should I extract this data?"

    Overlay shows options:
    [First N rows] → Input: ___ rows
    [All rows]
    [Until condition] → "Stop when..."

[10] User Selects [All rows]

     AI: "Ready to generate table extractor?"
     [Generate Code]
```

### User Interaction Sequence

```
1. User: On page with table, presses Alt+T
   AI: "I found a table with 4 columns and 15 rows"
   Overlay: Draws outline around table

2. AI: "Hover over columns to select them for extraction"
   Overlay: Table outline pulses gently

3. User: Hovers over "Email" column
   Overlay: Highlights entire column in blue
   Popup: "Email column, 15 rows, [Select Column]"

4. User: Clicks [Select Column]
   Overlay: Column turns green, ✓ appears in sidebar

5. User: Hovers over "Name" column
   Overlay: Highlights Name column in blue

6. User: Clicks [Select Column]
   Overlay: Name column also turns green

7. AI: "2 columns selected. Any more?"
   User: Clicks elsewhere (no more selections)

8. AI: "How many rows should I extract?"
   Overlay: [First 10] [First 50] [All] [Custom]

9. User: Clicks [All]

10. AI: "Generating TableExtractor for Name and Email columns..."
```

### AI Decision Points

1. **Table Detection**: Finds <table> or CSS Grid structures that act as tables
2. **Column Association**: Maps cells to headers using DOM hierarchy
3. **Data Type Inference**: Analyzes cell content (email format, numbers, dates)
4. **Extraction Strategy**: Decides between static extraction vs paginated scrolling

### Generated Code

```typescript
// Output: lib/employee-table-extractor.ts

export interface EmployeeRow {
  name: string;
  email: string;
}

export class EmployeeTableExtractor {
  private page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  /**
   * Extract Name and Email columns from employee table
   * Column selection via NeuroForge column selector
   */
  async extractEmployees(): Promise<EmployeeRow[]> {
    const employees: EmployeeRow[] = [];

    // Wait for table to load
    await this.page.waitForSelector('table.employee-directory');

    // Extract all rows
    const rows = await this.page.$$('table.employee-directory tbody tr');

    for (const row of rows) {
      // Extract Name (column 1)
      const nameCell = await row.$('td:nth-child(1)');
      const name = await nameCell?.textContent();

      // Extract Email (column 2)
      const emailCell = await row.$('td:nth-child(2)');
      const email = await emailCell?.textContent();

      if (name && email) {
        employees.push({
          name: name.trim(),
          email: email.trim()
        });
      }
    }

    return employees;
  }

  /**
   * Extract with pagination support
   */
  async extractAllPages(): Promise<EmployeeRow[]> {
    const allEmployees: EmployeeRow[] = [];
    let hasNextPage = true;

    while (hasNextPage) {
      // Extract current page
      const pageEmployees = await this.extractEmployees();
      allEmployees.push(...pageEmployees);

      // Check for next page button
      const nextButton = await this.page.$('button.next-page:not([disabled])');

      if (nextButton) {
        await nextButton.click();
        await this.page.waitForTimeout(1000); // Wait for table reload
      } else {
        hasNextPage = false;
      }
    }

    return allEmployees;
  }

  /**
   * Extract and export to CSV
   */
  async exportToCSV(filename: string): Promise<void> {
    const employees = await this.extractEmployees();

    const csv = [
      'Name,Email', // Header
      ...employees.map(emp => `"${emp.name}","${emp.email}"`)
    ].join('\n');

    await fs.writeFile(filename, csv, 'utf-8');
  }
}
```

---

## Workflow 6: Multi-Step Wizard Detector

### Scenario
User demonstrates a multi-step form wizard (e.g., account setup with 5 steps). NeuroForge detects the step structure and creates a progress-aware automation.

### Visual Diagram

```
Browser View (Layer 2):              AI Overlay (Layer 1):
┌─────────────────────────────┐      ┌─────────────────────────┐
│  Account Setup - Step 2/5   │      │   Wizard Progress:      │
│  ●━━●━━○━━○━━○              │      │                         │
│  1  2  3  4  5              │      │   ● Step 1: Profile     │
│                             │      │   ● Step 2: Company ✓   │
│  Company Information        │      │   ○ Step 3: Preferences │
│                             │      │   ○ Step 4: Team        │
│  Company: [___________]     │      │   ○ Step 5: Confirm     │
│  Industry: [▼_________]     │      │                         │
│  Size: [▼_____________]     │      │  Current Step:          │
│                             │      │  "Company Information"  │
│  [Back] [Continue] ←clicked │      │                         │
└─────────────────────────────┘      │  Detected:              │
                                     │  • 5 total steps        │
After Continue:                      │  • Progress indicator   │
┌─────────────────────────────┐      │  • Back/Continue btns   │
│  Account Setup - Step 3/5   │      │                         │
│  ●━━●━━●━━○━━○              │      │  [Generate Wizard API]  │
│  1  2  3  4  5              │      └─────────────────────────┘
│                             │
│  Preferences                │
│  ...                        │
└─────────────────────────────┘
```

### Coordinate Flow

```
[1] User Starts Wizard
    URL: /setup/step/1
    AI detects wizard structure:
    - Progress indicator: div.progress (shows "1/5")
    - Step title: "Profile Information"
    - Navigation buttons: [Continue]

    Overlay renders step tracker:
    Canvas: (650, 80)
    Draws 5 circles representing steps
    Step 1 filled (current)

[2] User Fills Step 1 Form
    AI records form interactions:
    - input[name="full_name"]
    - input[name="username"]
    - input[name="bio"]

    (Form filling handled separately)

[3] User Clicks Continue
    Canvas click: (500, 350)
    Browser: (1000, 700)

    CDP element: button.wizard-continue

    AI captures before-click state:
    - Current step: 1
    - Form data entered
    - URL: /setup/step/1

[4] Navigation to Step 2
    URL changes: /setup/step/1 → /setup/step/2
    Progress indicator: "2/5"
    Step title: "Company Information"

    AI updates overlay:
    - Fill circle 1 (completed)
    - Fill circle 2 (current)
    - Leave circles 3-5 empty

[5] Action Recording
    {
      wizard: {
        totalSteps: 5,
        currentStep: 2,
        steps: [
          {
            stepNumber: 1,
            title: "Profile Information",
            url: "/setup/step/1",
            fields: ["full_name", "username", "bio"],
            navigationButton: "button.wizard-continue"
          },
          {
            stepNumber: 2,
            title: "Company Information",
            url: "/setup/step/2",
            fields: ["company", "industry", "size"],
            hasBackButton: true
          }
        ]
      }
    }

[6] AI Detects Step Pattern
    Analyzes navigation structure:
    - URLs follow pattern: /setup/step/{n}
    - Progress format: "{current}/{total}"
    - Continue button always: button.wizard-continue
    - Back button appears from step 2+

    AI asks: "I see this is a 5-step wizard. Should I:"
    [Complete all steps] [Stop at current step]

[7] User Selects [Complete all steps]

    AI: "I'll watch as you complete the remaining steps"
    Overlay: Shows checkmark on Step 2

[8] User Completes Steps 3-5
    AI tracks each step:
    - Step 3: Preferences (checkboxes, radio buttons)
    - Step 4: Team (add team members)
    - Step 5: Confirmation (review screen)

    Overlay updates progress circles in real-time

[9] Final Step Completed
    URL: /setup/complete
    AI detects completion:
    - No more Continue button
    - Success message: "Setup complete!"

    Overlay shows all 5 circles filled with checkmarks

[10] Code Generation
     AI: "Generating WizardAutomation with 5-step flow..."
```

### User Interaction Sequence

```
1. User: On /setup/step/1, presses Alt+W (wizard mode)
   AI: "I detect a multi-step wizard (5 steps total)"
   Overlay: Shows progress tracker with 5 dots

2. User: Fills out profile form

3. User: Clicks [Continue]
   AI: "Step 1 complete. Moving to step 2..."
   Overlay: Dot 1 gets checkmark, Dot 2 lights up

4. User: Fills company info

5. User: Clicks [Continue]
   AI: "Step 2 complete. 3 more to go."
   Overlay: Dot 2 gets checkmark, Dot 3 lights up

6. AI: "I'm learning the wizard pattern. Should I generate code now or wait for all steps?"
   Overlay: [Generate Now] [Wait for Completion]

7. User: Clicks [Wait for Completion]

8. User: Completes steps 3, 4, 5

9. AI: "All steps completed! I recorded:"
   Overlay: Shows list:
   • Step 1: 3 fields
   • Step 2: 3 fields
   • Step 3: 5 preferences
   • Step 4: Team setup
   • Step 5: Confirmation

10. User: Clicks [Generate Wizard API]
    AI: "Creating WizardAutomation class..."
```

### AI Decision Points

1. **Wizard Detection**: Identifies multi-step flow vs single form
2. **Progress Tracking**: Parses progress indicators (text, dots, bars)
3. **Step Dependency**: Determines if steps can be skipped or must be sequential
4. **Validation**: Detects client-side validation that prevents progression

### Generated Code

```typescript
// Output: lib/account-setup-wizard.ts

export interface SetupData {
  step1: {
    fullName: string;
    username: string;
    bio: string;
  };
  step2: {
    company: string;
    industry: string;
    size: string;
  };
  step3: {
    preferences: string[];
  };
  step4: {
    teamMembers: Array<{ email: string; role: string }>;
  };
}

export class AccountSetupWizard {
  private page: Page;
  private currentStep: number = 0;

  constructor(page: Page) {
    this.page = page;
  }

  /**
   * Complete entire 5-step wizard
   * Wizard structure detected via NeuroForge
   */
  async completeWizard(data: SetupData): Promise<void> {
    await this.goToStep(1);
    await this.fillStep1(data.step1);
    await this.continue();

    await this.fillStep2(data.step2);
    await this.continue();

    await this.fillStep3(data.step3);
    await this.continue();

    await this.fillStep4(data.step4);
    await this.continue();

    await this.confirmStep5();
  }

  /**
   * Navigate to specific wizard step
   */
  async goToStep(stepNumber: number): Promise<void> {
    await this.page.goto(`/setup/step/${stepNumber}`);
    await this.waitForStep(stepNumber);
    this.currentStep = stepNumber;
  }

  private async waitForStep(stepNumber: number): Promise<void> {
    // Wait for progress indicator to show correct step
    await this.page.waitForSelector(`.step-indicator:has-text("${stepNumber}/5")`);
  }

  private async fillStep1(data: SetupData['step1']): Promise<void> {
    await this.page.fill('input[name="full_name"]', data.fullName);
    await this.page.fill('input[name="username"]', data.username);
    await this.page.fill('textarea[name="bio"]', data.bio);
  }

  private async fillStep2(data: SetupData['step2']): Promise<void> {
    await this.page.fill('input[name="company"]', data.company);
    await this.page.selectOption('select[name="industry"]', data.industry);
    await this.page.selectOption('select[name="size"]', data.size);
  }

  private async fillStep3(data: SetupData['step3']): Promise<void> {
    for (const pref of data.preferences) {
      await this.page.check(`input[value="${pref}"]`);
    }
  }

  private async fillStep4(data: SetupData['step4']): Promise<void> {
    for (const member of data.teamMembers) {
      await this.page.click('button.add-team-member');
      await this.page.fill('input[name="member_email"]', member.email);
      await this.page.selectOption('select[name="member_role"]', member.role);
      await this.page.click('button.save-member');
    }
  }

  private async confirmStep5(): Promise<void> {
    // Review page - just click confirm
    await this.page.click('button.confirm-setup');
    await this.page.waitForURL('**/setup/complete');
  }

  /**
   * Navigate forward/backward in wizard
   */
  async continue(): Promise<void> {
    await this.page.click('button.wizard-continue');
    this.currentStep++;
    await this.waitForStep(this.currentStep);
  }

  async back(): Promise<void> {
    await this.page.click('button.wizard-back');
    this.currentStep--;
    await this.waitForStep(this.currentStep);
  }

  /**
   * Get current wizard progress
   */
  async getProgress(): Promise<{ current: number; total: number }> {
    const progressText = await this.page.textContent('.step-indicator');
    const [current, total] = progressText!.split('/').map(Number);
    return { current, total };
  }
}
```

---

## Workflow 7: Search & Filter Pattern

### Scenario
User demonstrates searching and filtering results on an e-commerce site. NeuroForge identifies the search input, filter controls, and result container.

### Visual Diagram

```
Browser View (Layer 2):              AI Overlay (Layer 1):
┌─────────────────────────────┐      ┌─────────────────────────┐
│  Search: [laptops____] 🔍   │      │  Search Pattern:        │
│         ↑ user typed         │      │                         │
│  Filters:                   │      │  ① Search Input         │
│  □ In Stock                 │      │     input[name="q"]     │
│  □ Free Shipping            │      │     ✓ Detected          │
│  Price: $0 ━━━━●━━ $2000   │      │                         │
│                    ↑ dragged│      │  ② Filter: In Stock     │
│  Results (24 items):        │      │     input[type=checkbox]│
│  ┌──────────────────────┐  │      │     ✓ Detected          │
│  │ Product 1            │  │      │                         │
│  │ $899                 │  │      │  ③ Results Container    │
│  └──────────────────────┘  │      │     div.search-results  │
│  ┌──────────────────────┐  │      │     ✓ Detected          │
│  │ Product 2            │  │      │                         │
│  │ $1,299               │  │      │  Pattern: Search+Filter │
│  └──────────────────────┘  │      │                         │
└─────────────────────────────┘      │  [Generate Searcher]    │
                                     └─────────────────────────┘
```

### Coordinate Flow

```
[1] User Types in Search Box
    Canvas focus on input: (250, 60)
    Browser: (500, 120)

    CDP element: input[name="q"][type="search"]

    User types: "laptops"
    AI observes keystrokes via CDP

[2] AI Detects Search Action
    Input event detected:
    - Element: input[name="q"]
    - Value: "laptops"
    - Associated button: button[type="submit"] with 🔍

    Overlay renders label:
    Canvas: (250, 40)
    Text: "① Search Input ✓"

[3] User Clicks Search Button (or presses Enter)
    Canvas click: (350, 60)
    Browser: (700, 120)

    AI captures:
    - Search term: "laptops"
    - Submit method: button click
    - Wait condition: results container updates

[4] Results Appear
    AI detects DOM changes:
    - Container: div.search-results
    - Item count: 24
    - Item selector: div.product-card

    Overlay draws box around results:
    Browser bounds: (100, 400, 900, 800)
    Canvas bounds: (50, 200, 450, 400)

    Label: "③ Results Container ✓"

[5] User Checks "In Stock" Filter
    Canvas click on checkbox: (170, 150)
    Browser: (340, 300)

    CDP element: input[type="checkbox"][name="in_stock"]

    AI observes:
    - Checkbox checked
    - Results container re-rendered
    - New item count: 18

[6] AI Identifies Filter Pattern
    Detected relationship:
    - Filter change → Results update
    - Filter type: Boolean checkbox
    - Effect: Reduces results from 24 to 18

    Overlay label: "② Filter: In Stock ✓"

[7] User Adjusts Price Slider
    Canvas drag: (380, 180) → (320, 180)
    Browser: (760, 360) → (640, 360)

    CDP element: input[type="range"][name="max_price"]
    Value changed: 2000 → 1500

    Results update: 18 → 12 items

[8] AI Detects Range Filter
    Filter type: Range slider
    - Min: 0
    - Max: 2000
    - Current: 1500
    - Associated label: "Price"

[9] Action Recording
    {
      searchPattern: {
        searchInput: {
          selector: 'input[name="q"]',
          submitButton: 'button[type="submit"]'
        },
        filters: [
          {
            name: 'inStock',
            type: 'checkbox',
            selector: 'input[name="in_stock"]',
            label: 'In Stock'
          },
          {
            name: 'maxPrice',
            type: 'range',
            selector: 'input[name="max_price"]',
            min: 0,
            max: 2000
          }
        ],
        resultsContainer: 'div.search-results',
        resultItemSelector: 'div.product-card'
      }
    }

[10] Code Generation
     AI: "Creating SearchClient with filters..."
```

### User Interaction Sequence

```
1. User: On e-commerce site, presses Alt+S (search pattern mode)
   AI: "I'll watch for search and filter interactions"

2. User: Types "laptops" in search box
   AI: "Detected search input"
   Overlay: Highlights search box with "① Search Input"

3. User: Presses Enter
   AI: "Search submitted. Watching for results..."

4. Results load (24 products)
   AI: "Found 24 results in div.search-results"
   Overlay: Draws box around results container

5. User: Checks "In Stock" checkbox
   AI: "Filter detected: In Stock → 18 results"
   Overlay: Labels checkbox "② Filter: In Stock"

6. User: Drags price slider to $1500
   AI: "Range filter: maxPrice = $1500 → 12 results"
   Overlay: Labels slider "③ Filter: Price"

7. AI: "I've detected a search pattern with 2 filters. Should I:"
   Overlay: [Generate search function] [Add more filters] [Reset]

8. User: Clicks [Generate search function]

9. AI: "What should I name this searcher?"
   Default: "ProductSearcher"
   User: Confirms

10. AI: "Generating ProductSearcher class..."
```

### AI Decision Points

1. **Search Detection**: Distinguishes search vs navigation inputs
2. **Filter Association**: Connects filter controls to result updates
3. **Result Parsing**: Determines result item structure for data extraction
4. **Wait Conditions**: Decides how to wait for results (network idle, DOM mutation)

### Generated Code

```typescript
// Output: lib/product-searcher.ts

export interface SearchFilters {
  inStock?: boolean;
  maxPrice?: number;
}

export interface ProductResult {
  title: string;
  price: number;
  inStock: boolean;
  url: string;
}

export class ProductSearcher {
  private page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  /**
   * Search products with optional filters
   * Search pattern detected via NeuroForge
   */
  async search(query: string, filters?: SearchFilters): Promise<ProductResult[]> {
    // Enter search query
    await this.page.fill('input[name="q"]', query);
    await this.page.click('button[type="submit"]');

    // Wait for results to load
    await this.page.waitForSelector('div.search-results');
    await this.page.waitForTimeout(500); // Allow initial render

    // Apply filters if provided
    if (filters) {
      await this.applyFilters(filters);
    }

    // Extract results
    return await this.extractResults();
  }

  private async applyFilters(filters: SearchFilters): Promise<void> {
    if (filters.inStock !== undefined) {
      const checkbox = await this.page.$('input[name="in_stock"]');
      const isChecked = await checkbox?.isChecked();

      if (isChecked !== filters.inStock) {
        await checkbox?.click();
        await this.waitForResultsUpdate();
      }
    }

    if (filters.maxPrice !== undefined) {
      // Set range slider value
      await this.page.evaluate((price) => {
        const slider = document.querySelector('input[name="max_price"]') as HTMLInputElement;
        if (slider) {
          slider.value = price.toString();
          slider.dispatchEvent(new Event('input', { bubbles: true }));
          slider.dispatchEvent(new Event('change', { bubbles: true }));
        }
      }, filters.maxPrice);

      await this.waitForResultsUpdate();
    }
  }

  private async waitForResultsUpdate(): Promise<void> {
    // Wait for results container to update
    await this.page.waitForTimeout(300);
    await this.page.waitForSelector('div.search-results div.product-card');
  }

  private async extractResults(): Promise<ProductResult[]> {
    const results: ProductResult[] = [];

    const productCards = await this.page.$$('div.product-card');

    for (const card of productCards) {
      const title = await card.$eval('h3.product-title', el => el.textContent);
      const priceText = await card.$eval('.product-price', el => el.textContent);
      const price = parseFloat(priceText?.replace(/[^0-9.]/g, '') || '0');
      const inStockBadge = await card.$('.in-stock-badge');
      const inStock = inStockBadge !== null;
      const url = await card.$eval('a.product-link', el => el.getAttribute('href'));

      results.push({
        title: title?.trim() || '',
        price,
        inStock,
        url: url || ''
      });
    }

    return results;
  }

  /**
   * Get total result count
   */
  async getResultCount(): Promise<number> {
    const countElement = await this.page.$('.results-count');
    const countText = await countElement?.textContent();
    return parseInt(countText?.replace(/[^0-9]/g, '') || '0');
  }

  /**
   * Clear all filters
   */
  async clearFilters(): Promise<void> {
    // Uncheck all checkboxes
    await this.page.$$eval('input[type="checkbox"]', checkboxes => {
      checkboxes.forEach(cb => (cb as HTMLInputElement).checked = false);
    });

    // Reset range sliders to max
    await this.page.$$eval('input[type="range"]', sliders => {
      sliders.forEach(slider => {
        const input = slider as HTMLInputElement;
        input.value = input.max;
      });
    });

    await this.waitForResultsUpdate();
  }
}
```

---

## Workflow 8: Infinite Scroll Handler

### Scenario
User demonstrates scrolling through an infinite-loading feed (e.g., social media timeline). NeuroForge detects the scroll trigger and creates a paginated extraction function.

### Visual Diagram

```
Browser View (Layer 2):              AI Overlay (Layer 1):
┌─────────────────────────────┐      ┌─────────────────────────┐
│  Social Feed                │      │  Scroll Pattern:        │
│                             │      │                         │
│  [Post 1]                   │      │  Trigger Zone:          │
│  [Post 2]                   │      │  ╔═══════════════════╗  │
│  [Post 3]                   │      │  ║  Scroll to load   ║  │
│  [Post 4]                   │      │  ║  more posts...    ║  │
│  [Post 5]                   │      │  ╚═══════════════════╝  │
│  ╔═══════════════════════╗  │      │      ↑ 200px from     │
│  ║ Loading more posts... ║  │      │        bottom          │
│  ╚═══════════════════════╝  │      │                         │
│         ↑ user scrolled     │      │  Detected:              │
│         to bottom           │      │  • 5 posts loaded       │
│                             │      │  • Scroll threshold     │
└─────────────────────────────┘      │  • Load indicator       │
                                     │                         │
After scroll:                        │  Posts collected: 15    │
New posts appear:                    │  Scroll events: 3       │
│  [Post 6]                   │      │                         │
│  [Post 7]                   │      │  [Stop & Generate]      │
│  ...                        │      └─────────────────────────┘
```

### Coordinate Flow

```
[1] User Activates Scroll Mode
    Presses Alt+I (infinite scroll mode)

    AI analyzes page:
    - Detects feed container: div.feed
    - Initial post count: 5
    - Post selector: div.post-item

[2] AI Monitors Scroll Position
    Sets up scroll listener:

    const scrollTop = await page.evaluate(() => window.scrollY)
    const viewportHeight = await page.evaluate(() => window.innerHeight)
    const documentHeight = await page.evaluate(() => document.body.scrollHeight)

    Initial state:
    - scrollTop: 0
    - viewportHeight: 1080
    - documentHeight: 2500
    - Distance to bottom: 2500 - 1080 = 1420px

[3] User Scrolls Down
    Canvas scroll not tracked (native browser scroll)

    AI detects scroll via CDP:
    New scrollTop: 1200
    Distance to bottom: 2500 - 1200 - 1080 = 220px

    Overlay renders trigger zone:
    Browser position: Bottom 200px of viewport
    Canvas position: (0, 425, 960, 540) // Bottom of canvas

    Style: Dashed border box with text "Trigger Zone"

[4] Trigger Threshold Crossed
    scrollTop: 1300
    Distance to bottom: < 200px

    AI detects:
    - New element appeared: div.loading-spinner
    - Network activity: XHR request to /api/feed?page=2

    Overlay flash: "Loading detected..."

[5] New Posts Load
    DOM mutation detected:
    - New elements: 5 div.post-item added
    - Total post count: 5 → 10
    - Loading spinner removed

    Document height increased: 2500 → 3500

[6] AI Records Scroll Event
    {
      scrollEvents: [
        {
          triggerDistance: 200, // pixels from bottom
          loadingIndicator: 'div.loading-spinner',
          newItemsLoaded: 5,
          apiEndpoint: '/api/feed?page=2',
          totalItems: 10
        }
      ]
    }

[7] User Continues Scrolling
    Scrolls to bottom again

    Second load triggered:
    - Page 3 loads
    - 5 more posts added
    - Total: 15 posts

    Overlay updates: "Posts collected: 15"

[8] User Stops Scrolling
    Clicks [Stop & Generate]

    AI asks: "How should I handle infinite scroll in the API?"
    [Load N batches] → Input: ___
    [Load until condition] → "Stop when..."
    [Load all available]

[9] User Selects [Load N batches]
    Input: 10 batches

    AI: "I'll generate a function that loads 10 batches"

[10] Code Generation
     Parameters detected:
     - Trigger distance: 200px
     - Batch size: ~5 posts per scroll
     - Total to load: 10 batches = ~50 posts
```

### User Interaction Sequence

```
1. User: On social feed page, presses Alt+I
   AI: "I'll track infinite scroll behavior"
   Overlay: Shows "Watching for scroll..."

2. User: Scrolls down naturally

3. User reaches bottom (200px threshold)
   AI: "Load trigger detected!"
   Overlay: Highlights trigger zone at bottom

4. New posts load (5 added)
   AI: "5 new posts loaded. Total: 10"
   Overlay: Counter updates "Posts: 10"

5. User: Scrolls to bottom again

6. More posts load
   AI: "Another batch loaded. Total: 15"
   Overlay: "Posts: 15, Scrolls: 2"

7. User: Scrolls one more time (total: 20 posts)

8. AI: "I've detected the scroll pattern:"
   Overlay: Shows summary:
   • Trigger: 200px from bottom
   • Batch size: ~5 posts
   • Total collected: 20

9. User: Clicks [Stop & Generate]

10. AI: "How many batches should the API load?"
    User: Enters "10"
    AI: "Generating InfiniteScrollLoader..."
```

### AI Decision Points

1. **Trigger Detection**: Identifies scroll threshold vs intersection observer vs "Load More" button
2. **Batch Size**: Calculates average items per load
3. **Stop Condition**: Determines when to stop (max items, no more data, timeout)
4. **Loading Indicator**: Finds spinner/placeholder element to wait for

### Generated Code

```typescript
// Output: lib/infinite-scroll-loader.ts

export interface FeedPost {
  id: string;
  content: string;
  author: string;
  timestamp: Date;
}

export class InfiniteScrollLoader {
  private page: Page;
  private readonly TRIGGER_THRESHOLD = 200; // pixels from bottom
  private readonly MAX_SCROLL_ATTEMPTS = 50;

  constructor(page: Page) {
    this.page = page;
  }

  /**
   * Load posts by scrolling through infinite feed
   * Scroll pattern detected via NeuroForge
   * @param maxBatches - Number of scroll batches to load (default: 10)
   */
  async loadPosts(maxBatches: number = 10): Promise<FeedPost[]> {
    const posts: FeedPost[] = [];
    let batchesLoaded = 0;
    let previousHeight = 0;

    while (batchesLoaded < maxBatches) {
      // Get current posts
      const currentPosts = await this.extractVisiblePosts();
      posts.push(...currentPosts);

      // Scroll to trigger next batch
      const hasMore = await this.scrollToTrigger();

      if (!hasMore) {
        console.log('No more content to load');
        break;
      }

      // Wait for new content
      await this.waitForNewContent(previousHeight);

      previousHeight = await this.getDocumentHeight();
      batchesLoaded++;

      console.log(`Loaded batch ${batchesLoaded}/${maxBatches}, total posts: ${posts.length}`);
    }

    // Deduplicate posts by ID
    return this.deduplicatePosts(posts);
  }

  private async scrollToTrigger(): Promise<boolean> {
    const metrics = await this.page.evaluate(() => {
      const scrollTop = window.scrollY;
      const viewportHeight = window.innerHeight;
      const documentHeight = document.body.scrollHeight;
      const distanceToBottom = documentHeight - scrollTop - viewportHeight;

      return { scrollTop, viewportHeight, documentHeight, distanceToBottom };
    });

    // Check if already at bottom
    if (metrics.distanceToBottom < 10) {
      return false; // Can't scroll further
    }

    // Scroll to trigger threshold (200px from bottom)
    const targetScroll = metrics.documentHeight - metrics.viewportHeight - this.TRIGGER_THRESHOLD;

    await this.page.evaluate((scroll) => {
      window.scrollTo({ top: scroll, behavior: 'smooth' });
    }, targetScroll);

    return true;
  }

  private async waitForNewContent(previousHeight: number): Promise<void> {
    try {
      // Wait for loading indicator to appear
      await this.page.waitForSelector('div.loading-spinner', { timeout: 2000 });

      // Wait for loading indicator to disappear
      await this.page.waitForSelector('div.loading-spinner', {
        state: 'hidden',
        timeout: 10000
      });

      // Wait for document height to increase
      await this.page.waitForFunction(
        (prevHeight) => document.body.scrollHeight > prevHeight,
        previousHeight,
        { timeout: 10000 }
      );

      // Additional wait for content to settle
      await this.page.waitForTimeout(500);
    } catch (error) {
      console.warn('Timeout waiting for new content');
    }
  }

  private async extractVisiblePosts(): Promise<FeedPost[]> {
    return await this.page.$$eval('div.post-item', (elements) => {
      return elements.map((el) => {
        const id = el.getAttribute('data-post-id') || '';
        const content = el.querySelector('.post-content')?.textContent?.trim() || '';
        const author = el.querySelector('.post-author')?.textContent?.trim() || '';
        const timestampStr = el.querySelector('.post-timestamp')?.getAttribute('datetime') || '';

        return {
          id,
          content,
          author,
          timestamp: new Date(timestampStr)
        };
      });
    });
  }

  private async getDocumentHeight(): Promise<number> {
    return await this.page.evaluate(() => document.body.scrollHeight);
  }

  private deduplicatePosts(posts: FeedPost[]): FeedPost[] {
    const seen = new Set<string>();
    return posts.filter(post => {
      if (seen.has(post.id)) return false;
      seen.add(post.id);
      return true;
    });
  }

  /**
   * Load all available posts (scroll until no more content)
   */
  async loadAllPosts(): Promise<FeedPost[]> {
    return await this.loadPosts(this.MAX_SCROLL_ATTEMPTS);
  }
}
```

---

## Workflow 9: Error Handling Flow

### Scenario
User demonstrates form submission with validation errors. NeuroForge detects error states and generates error-aware automation with retry logic.

### Visual Diagram

```
Browser View (Layer 2):              AI Overlay (Layer 1):
┌─────────────────────────────┐      ┌─────────────────────────┐
│  Contact Form               │      │  Error Flow Detected:   │
│                             │      │                         │
│  Name: [_____________]      │      │  ① Required field error │
│  ⚠ Name is required         │      │     div.error-message   │
│      ↑ error message        │      │     ✓ Captured          │
│                             │      │                         │
│  Email: [invalid@___]       │      │  ② Validation error     │
│  ⚠ Invalid email format     │      │     "Invalid email..."  │
│      ↑ validation error     │      │     ✓ Captured          │
│                             │      │                         │
│  Message: [Hello____]       │      │  ③ Error recovery       │
│                             │      │     Fill valid data     │
│  [Submit] ← clicked with    │      │     → Retry submit      │
│           errors            │      │     ✓ Success           │
└─────────────────────────────┘      │                         │
                                     │  Pattern: Validate →    │
After correction:                    │           Retry →       │
┌─────────────────────────────┐      │           Success       │
│  ✓ Form submitted!          │      │                         │
│  Thank you for contacting us│      │  [Generate Error-Safe   │
└─────────────────────────────┘      │   Form Submitter]       │
                                     └─────────────────────────┘
```

### Coordinate Flow

```
[1] User Fills Form Incompletely
    Name: "" (empty)
    Email: "invalid@" (invalid format)
    Message: "Hello"

    AI observes form state via CDP:
    const formData = {
      name: { value: '', valid: false },
      email: { value: 'invalid@', valid: false },
      message: { value: 'Hello', valid: true }
    }

[2] User Clicks Submit
    Canvas click: (350, 420)
    Browser: (700, 840)

    CDP element: button[type="submit"]

    AI executes click via Playwright

[3] Client-Side Validation Fires
    DOM mutations detected:
    - New elements: 2x div.error-message
    - Error 1 position: (200, 120) browser coords
    - Error 2 position: (200, 220) browser coords

    Error extraction:
    error1 = {
      field: 'input[name="name"]',
      message: 'Name is required',
      selector: '.error-message:nth-of-type(1)'
    }

    error2 = {
      field: 'input[name="email"]',
      message: 'Invalid email format',
      selector: '.error-message:nth-of-type(2)'
    }

[4] AI Highlights Errors
    Overlay draws red boxes:

    For error1:
    Browser bounds: (190, 115, 300, 25)
    Canvas bounds: (95, 57, 150, 12)
    ctx.strokeStyle = 'red'
    ctx.lineWidth = 2
    ctx.strokeRect(95, 57, 150, 12)

    Label: "⚠ Error 1: Name required"

[5] AI Detects Error Pattern
    Pattern identified:
    - Error container: div.error-message
    - Error style: Red text with ⚠ icon
    - Associated input: Previous sibling
    - Validation type: Client-side (synchronous)

[6] User Corrects Errors
    Fills name: "John Doe"
    Fixes email: "john@example.com"

    AI observes error messages disappear:
    - DOM mutation: 2 error divs removed
    - Form state now valid

[7] User Resubmits
    Clicks Submit again

    AI watches for:
    - Success message
    - Navigation
    - Server response

[8] Success State Detected
    New element appeared:
    div.success-message: "✓ Form submitted!"

    URL unchanged (no navigation)
    Form cleared (all inputs empty)

[9] Action Recording
    {
      errorHandling: {
        errorSelector: 'div.error-message',
        errorFields: [
          {
            field: 'input[name="name"]',
            errorType: 'required',
            errorMessage: 'Name is required'
          },
          {
            field: 'input[name="email"]',
            errorType: 'format',
            errorMessage: 'Invalid email format'
          }
        ],
        successIndicator: 'div.success-message',
        retryable: true
      }
    }

[10] Code Generation
     AI: "Generating error-aware form submitter with validation..."
```

### User Interaction Sequence

```
1. User: On contact form, presses Alt+E (error flow mode)
   AI: "I'll watch for error handling patterns"

2. User: Intentionally submits form with errors
   (Empty name, invalid email)

3. User: Clicks [Submit]
   Validation errors appear

4. AI: "I detected 2 validation errors!"
   Overlay: Highlights error messages in red

5. AI: "Error 1: Name is required (field: name)"
   AI: "Error 2: Invalid email format (field: email)"
   Overlay: Shows error list with field associations

6. User: Corrects the errors
   Fills "John Doe" and "john@example.com"

7. Errors disappear
   AI: "Errors cleared. Form is now valid."

8. User: Clicks [Submit] again

9. Success message appears
   AI: "Success! Form submitted correctly."
   Overlay: Shows green checkmark

10. AI: "I learned the error/success pattern. Generate code?"
    User: Clicks [Generate Error-Safe Form Submitter]
    AI: "Creating FormSubmitter with validation and retry..."
```

### AI Decision Points

1. **Error Detection**: Identifies error messages by style, position, content
2. **Field Association**: Maps errors to specific form fields
3. **Validation Type**: Distinguishes client-side vs server-side validation
4. **Retry Strategy**: Determines if errors are retryable (validation) vs fatal (server error)

### Generated Code

```typescript
// Output: lib/contact-form-submitter.ts

export interface ContactFormData {
  name: string;
  email: string;
  message: string;
}

export interface ValidationError {
  field: string;
  message: string;
}

export interface SubmissionResult {
  success: boolean;
  errors?: ValidationError[];
  message?: string;
}

export class ContactFormSubmitter {
  private page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  /**
   * Submit contact form with error handling
   * Error patterns detected via NeuroForge
   */
  async submitForm(data: ContactFormData): Promise<SubmissionResult> {
    // Fill form fields
    await this.page.fill('input[name="name"]', data.name);
    await this.page.fill('input[name="email"]', data.email);
    await this.page.fill('textarea[name="message"]', data.message);

    // Submit form
    await this.page.click('button[type="submit"]');

    // Wait for response (either errors or success)
    await this.page.waitForTimeout(1000);

    // Check for validation errors
    const errors = await this.getValidationErrors();

    if (errors.length > 0) {
      return {
        success: false,
        errors
      };
    }

    // Check for success message
    const successMessage = await this.page.textContent('div.success-message');

    if (successMessage) {
      return {
        success: true,
        message: successMessage
      };
    }

    // Unexpected state
    throw new Error('Form submission resulted in unexpected state');
  }

  /**
   * Submit with automatic retry on validation errors
   */
  async submitWithRetry(
    data: ContactFormData,
    maxRetries: number = 3
  ): Promise<SubmissionResult> {
    let attempt = 0;
    let lastResult: SubmissionResult;

    while (attempt < maxRetries) {
      lastResult = await this.submitForm(data);

      if (lastResult.success) {
        return lastResult;
      }

      // Log validation errors
      console.warn(`Attempt ${attempt + 1} failed with errors:`, lastResult.errors);

      // If errors are fixable, we could implement auto-correction here
      // For now, just retry with same data
      attempt++;

      if (attempt < maxRetries) {
        await this.page.waitForTimeout(1000); // Wait before retry
      }
    }

    return lastResult!;
  }

  /**
   * Validate form before submission
   */
  async validateForm(data: ContactFormData): Promise<ValidationError[]> {
    const errors: ValidationError[] = [];

    // Client-side validation rules (learned from demonstration)
    if (!data.name || data.name.trim() === '') {
      errors.push({
        field: 'name',
        message: 'Name is required'
      });
    }

    if (!data.email || !this.isValidEmail(data.email)) {
      errors.push({
        field: 'email',
        message: 'Invalid email format'
      });
    }

    return errors;
  }

  private async getValidationErrors(): Promise<ValidationError[]> {
    const errorElements = await this.page.$$('div.error-message');
    const errors: ValidationError[] = [];

    for (const errorEl of errorElements) {
      const message = await errorEl.textContent();

      // Find associated input field (previous sibling pattern)
      const field = await errorEl.evaluateHandle((el) => {
        const input = el.previousElementSibling as HTMLInputElement;
        return input?.name || '';
      });

      const fieldName = await field.jsonValue();

      if (message && fieldName) {
        errors.push({
          field: fieldName as string,
          message: message.trim()
        });
      }
    }

    return errors;
  }

  private isValidEmail(email: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  /**
   * Clear all form fields
   */
  async clearForm(): Promise<void> {
    await this.page.fill('input[name="name"]', '');
    await this.page.fill('input[name="email"]', '');
    await this.page.fill('textarea[name="message"]', '');
  }

  /**
   * Check if form is currently showing errors
   */
  async hasErrors(): Promise<boolean> {
    const errorCount = await this.page.$$eval(
      'div.error-message',
      (elements) => elements.length
    );
    return errorCount > 0;
  }
}
```

---

## Workflow 10: Pagination Pattern

### Scenario
User demonstrates navigating through paginated results. NeuroForge detects pagination controls and creates a batch extraction function.

### Visual Diagram

```
Browser View (Layer 2):              AI Overlay (Layer 1):
┌─────────────────────────────┐      ┌─────────────────────────┐
│  Search Results (Page 2/10) │      │  Pagination Detected:   │
│                             │      │                         │
│  [Result 11]                │      │  Type: Numbered pages   │
│  [Result 12]                │      │  Current: 2 / 10        │
│  ...                        │      │  Per page: 10 results   │
│  [Result 20]                │      │                         │
│                             │      │  Controls:              │
│  Pages:                     │      │  ┌──────────────────┐   │
│  [< Prev] 1 [2] 3 4 5       │      │  │ ◄ Prev │ 2 │ Next►│   │
│  ... 10 [Next >]            │      │  └──────────────────┘   │
│         ↑ user clicked      │      │                         │
└─────────────────────────────┘      │  Strategy:              │
                                     │  • Click "Next" button  │
After click to Page 3:               │  • Extract each page    │
┌─────────────────────────────┐      │  • 10 pages total       │
│  Search Results (Page 3/10) │      │                         │
│  [Result 21]                │      │  Pages scraped: 2       │
│  ...                        │      │                         │
└─────────────────────────────┘      │  [Extract All Pages]    │
                                     └─────────────────────────┘
```

### Coordinate Flow

```
[1] User on Paginated Results Page
    URL: /search?query=laptops&page=1

    AI scans for pagination controls:
    CDP query: querySelector pagination selectors

    Found:
    - Container: div.pagination
    - Current page: button.page-active (text: "1")
    - Next button: button.next-page
    - Total pages: Text "Page 1 of 10"

[2] AI Analyzes Pagination Structure
    Pattern: Numbered buttons with Prev/Next

    Pagination data:
    {
      type: 'numbered',
      currentPage: 1,
      totalPages: 10,
      prevButton: 'button.prev-page',
      nextButton: 'button.next-page',
      pageButtons: 'button.page-number',
      resultsPerPage: 10
    }

[3] AI Renders Pagination Info
    Overlay draws control diagram:
    Canvas: (650, 400)

    Shows:
    - Current page indicator
    - Total pages
    - Navigation strategy (Next button)

[4] User Clicks Next
    Canvas click: (580, 500)
    Browser: (1160, 1000)

    CDP element: button.next-page

    AI captures:
    - Current page before: 1
    - Click target: button.next-page
    - Expected page after: 2

[5] Navigation to Page 2
    URL changes: /search?query=laptops&page=1
             → /search?query=laptops&page=2

    OR (for JS pagination):
    URL stays same, but page-active updates

    AI detects page change:
    - page-active now on button with text "2"
    - Results container updated
    - New results: Items 11-20

[6] Coordinate Tracking
    AI doesn't need pixel coordinates for pagination
    Uses logical navigation (button clicks)

    But still tracks for visual feedback:
    Highlight Next button:
    Browser bounds: (1150, 990, 80, 30)
    Canvas bounds: (575, 495, 40, 15)

    Green pulse animation on click

[7] Results Extraction
    AI extracts page 2 results:
    const results = await page.$$eval('.result-item', items =>
      items.map(item => ({
        title: item.querySelector('h3')?.textContent,
        url: item.querySelector('a')?.href
      }))
    )

    Results count: 10

[8] Action Recording
    {
      pagination: {
        type: 'numbered',
        totalPages: 10,
        resultsPerPage: 10,
        navigation: {
          method: 'click',
          nextButton: 'button.next-page',
          prevButton: 'button.prev-page'
        },
        pageIndicator: '.page-active',
        urlPattern: '/search?query=laptops&page={page}'
      }
    }

[9] User Continues to Page 3
    Clicks Next again

    AI: "I see the pattern. Should I:"
    [Extract all 10 pages] → Auto-paginate
    [Stop at current page] → Manual control
    [Custom range] → Pages 1-5

[10] User Selects [Extract all 10 pages]

     AI: "Generating PaginationExtractor with auto-pagination..."
```

### User Interaction Sequence

```
1. User: On search results page 1, presses Alt+P (pagination mode)
   AI: "I found paginated results: 10 pages total"
   Overlay: Shows pagination diagram

2. AI: "Current page: 1 of 10, showing 10 results per page"
   Overlay: Highlights pagination controls

3. User: Clicks [Next >] button
   Overlay: Animates green pulse on Next button

4. Page 2 loads
   AI: "Navigated to page 2. Extracting results..."
   Overlay: Updates "Pages scraped: 1 → 2"

5. AI: "I detected the pagination pattern:"
   Overlay: Shows:
   • Type: Numbered pagination
   • Navigation: Next button
   • URL pattern: ?page={n}

6. AI: "Should I extract all pages automatically?"
   Overlay: [Extract All 10] [Stop Here] [Custom Range]

7. User: Clicks [Extract All 10]

8. AI: "Starting automated extraction..."
   Overlay: Progress bar shows 2/10 pages

9. AI navigates through all pages (automatic)
   Overlay: Progress updates in real-time

10. AI: "Extraction complete! 100 results from 10 pages"
    User: Clicks [Generate Pagination API]
    AI: "Creating PaginationExtractor..."
```

### AI Decision Points

1. **Pagination Type**: Numbered buttons vs infinite scroll vs "Load More" button
2. **Navigation Strategy**: Click Next vs Direct page jump vs URL manipulation
3. **Stop Condition**: Disabled Next button vs page count vs no more results
4. **URL Pattern**: Detect if page is in URL or JS state

### Generated Code

```typescript
// Output: lib/pagination-extractor.ts

export interface SearchResult {
  title: string;
  url: string;
  description: string;
}

export interface PaginationInfo {
  currentPage: number;
  totalPages: number;
  resultsPerPage: number;
  totalResults: number;
}

export class PaginationExtractor {
  private page: Page;
  private readonly RESULTS_PER_PAGE = 10;

  constructor(page: Page) {
    this.page = page;
  }

  /**
   * Extract results from all pages
   * Pagination pattern detected via NeuroForge
   */
  async extractAllPages(): Promise<SearchResult[]> {
    const allResults: SearchResult[] = [];
    const paginationInfo = await this.getPaginationInfo();

    for (let pageNum = 1; pageNum <= paginationInfo.totalPages; pageNum++) {
      console.log(`Extracting page ${pageNum}/${paginationInfo.totalPages}`);

      // Navigate to page if not already there
      if (pageNum > 1) {
        await this.goToPage(pageNum);
      }

      // Extract results from current page
      const pageResults = await this.extractCurrentPage();
      allResults.push(...pageResults);

      console.log(`Extracted ${pageResults.length} results from page ${pageNum}`);
    }

    return allResults;
  }

  /**
   * Extract specific page range
   */
  async extractPages(startPage: number, endPage: number): Promise<SearchResult[]> {
    const results: SearchResult[] = [];

    for (let pageNum = startPage; pageNum <= endPage; pageNum++) {
      await this.goToPage(pageNum);
      const pageResults = await this.extractCurrentPage();
      results.push(...pageResults);
    }

    return results;
  }

  /**
   * Navigate to specific page number
   */
  async goToPage(pageNumber: number): Promise<void> {
    // Check if direct URL navigation is possible
    const currentUrl = this.page.url();

    if (currentUrl.includes('page=')) {
      // URL-based pagination
      const newUrl = currentUrl.replace(/page=\d+/, `page=${pageNumber}`);
      await this.page.goto(newUrl);
    } else {
      // Click-based pagination
      const currentPage = await this.getCurrentPage();

      if (pageNumber > currentPage) {
        // Click Next button repeatedly
        for (let i = currentPage; i < pageNumber; i++) {
          await this.clickNext();
        }
      } else if (pageNumber < currentPage) {
        // Click Prev button repeatedly
        for (let i = currentPage; i > pageNumber; i--) {
          await this.clickPrev();
        }
      }
    }

    // Wait for results to load
    await this.page.waitForSelector('.result-item');
    await this.page.waitForTimeout(500);
  }

  private async clickNext(): Promise<void> {
    await this.page.click('button.next-page');
    await this.waitForPageLoad();
  }

  private async clickPrev(): Promise<void> {
    await this.page.click('button.prev-page');
    await this.waitForPageLoad();
  }

  private async waitForPageLoad(): Promise<void> {
    // Wait for results container to update
    await this.page.waitForTimeout(500);
    await this.page.waitForSelector('.result-item');
  }

  private async extractCurrentPage(): Promise<SearchResult[]> {
    return await this.page.$$eval('.result-item', (elements) => {
      return elements.map((el) => ({
        title: el.querySelector('h3')?.textContent?.trim() || '',
        url: el.querySelector('a')?.href || '',
        description: el.querySelector('.description')?.textContent?.trim() || ''
      }));
    });
  }

  async getPaginationInfo(): Promise<PaginationInfo> {
    const currentPage = await this.getCurrentPage();
    const totalPages = await this.getTotalPages();
    const resultsOnPage = await this.page.$$eval('.result-item', els => els.length);

    return {
      currentPage,
      totalPages,
      resultsPerPage: resultsOnPage,
      totalResults: totalPages * this.RESULTS_PER_PAGE
    };
  }

  private async getCurrentPage(): Promise<number> {
    const pageText = await this.page.textContent('button.page-active');
    return parseInt(pageText || '1');
  }

  private async getTotalPages(): Promise<number> {
    // Try to find "Page X of Y" text
    const paginationText = await this.page.textContent('div.pagination-info');
    const match = paginationText?.match(/of\s+(\d+)/);

    if (match) {
      return parseInt(match[1]);
    }

    // Fallback: Find highest page number button
    const pageButtons = await this.page.$$eval('button.page-number', (buttons) => {
      return buttons.map(btn => parseInt(btn.textContent || '0'));
    });

    return Math.max(...pageButtons, 1);
  }

  /**
   * Check if there's a next page available
   */
  async hasNextPage(): Promise<boolean> {
    const nextButton = await this.page.$('button.next-page:not([disabled])');
    return nextButton !== null;
  }

  /**
   * Extract and export all pages to JSON
   */
  async exportAllPagesToJSON(filename: string): Promise<void> {
    const results = await this.extractAllPages();
    await fs.writeFile(filename, JSON.stringify(results, null, 2), 'utf-8');
    console.log(`Exported ${results.length} results to ${filename}`);
  }
}
```

---

## Conclusion

These 10 workflows demonstrate the power of NeuroForge's AI overlay system:

1. **Login Flow Identification** — Hover-based element detection with AI confirmation
2. **Data Extraction Zones** — Resizable selection boxes for content areas
3. **Form Auto-Fill Mapping** — Drag-to-connect UI for data field mapping
4. **Navigation Flow Graph** — Visual node graph tracking multi-page flows
5. **List/Table Column Selector** — Column highlighting with header association
6. **Multi-Step Wizard Detector** — Progress tracking for multi-step forms
7. **Search & Filter Pattern** — Input and filter control detection
8. **Infinite Scroll Handler** — Automatic scroll trigger detection
9. **Error Handling Flow** — Validation error capture and retry logic
10. **Pagination Pattern** — Auto-detection of pagination controls

### Common Patterns

All workflows share these characteristics:

- **Three-layer architecture**: AI Overlay → Neko Stream → Browser
- **Coordinate transformation**: Canvas → Display → Browser → CDP
- **AI decision points**: Context-aware intelligent choices
- **Dynamic UI generation**: Contextual overlays based on browser state
- **Code generation**: Production-ready TypeScript libraries

### Next Steps

With these workflow patterns defined, NeuroForge can:

1. **Recognize patterns** automatically during demonstrations
2. **Suggest workflow types** based on user actions
3. **Combine patterns** (e.g., Login + Pagination + Extraction)
4. **Generate complex APIs** that handle multiple scenarios
5. **Learn from demonstrations** to improve pattern recognition

The AI overlay transforms browser automation from low-level scripting to high-level intent demonstration, making automation accessible to everyone.
