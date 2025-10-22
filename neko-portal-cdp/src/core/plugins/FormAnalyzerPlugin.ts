/**
 * Form Analyzer Plugin
 * Analyzes forms on the page with intent inference
 */

import type { Page } from 'playwright'
import type { AnalyzerPlugin, FormMetadata, InputMetadata, ButtonMetadata, ElementInspector } from '../types.js'

export class FormAnalyzerPlugin implements AnalyzerPlugin {
  name = 'forms'
  version = '1.0.0'

  async analyze(page: Page, inspector: ElementInspector): Promise<FormMetadata[]> {
    const formElements = await page.$$('form')
    const forms: FormMetadata[] = []

    for (const formEl of formElements) {
      const box = await formEl.boundingBox()
      if (!box) continue

      // Get form metadata
      const metadata = await inspector.getElementAtPoint({
        x: box.x + box.width / 2,
        y: box.y + box.height / 2,
      })

      if (!metadata) continue

      const action = await formEl.getAttribute('action')
      const method = await formEl.getAttribute('method')

      // Analyze inputs
      const inputEls = await formEl.$$('input, select, textarea')
      const inputs: InputMetadata[] = []

      for (const inputEl of inputEls) {
        const inputBox = await inputEl.boundingBox()
        if (!inputBox) continue

        const inputMeta = await inspector.getElementAtPoint({
          x: inputBox.x + inputBox.width / 2,
          y: inputBox.y + inputBox.height / 2,
        })

        if (inputMeta) {
          inputs.push({
            element: inputMeta,
            type: inputMeta.attributes.type || 'text',
            name: inputMeta.attributes.name,
            placeholder: inputMeta.attributes.placeholder,
            required: inputMeta.attributes.required === 'true',
            pattern: inputMeta.attributes.pattern,
            autocomplete: inputMeta.attributes.autocomplete,
          })
        }
      }

      // Find submit button
      const submitBtn = await formEl.$('button[type="submit"], input[type="submit"]')
      let submitButton: ButtonMetadata | undefined

      if (submitBtn) {
        const btnBox = await submitBtn.boundingBox()
        if (btnBox) {
          const btnMeta = await inspector.getElementAtPoint({
            x: btnBox.x + btnBox.width / 2,
            y: btnBox.y + btnBox.height / 2,
          })

          if (btnMeta) {
            submitButton = {
              element: btnMeta,
              text: btnMeta.text || btnMeta.attributes.value || 'Submit',
              type: btnMeta.attributes.type,
              disabled: btnMeta.attributes.disabled === 'true',
            }
          }
        }
      }

      // Infer intent
      const intent = this.inferFormIntent(inputs, submitButton)

      forms.push({
        element: metadata,
        action: action || undefined,
        method: method || undefined,
        inputs,
        submitButton,
        intent,
      })
    }

    return forms
  }

  private inferFormIntent(inputs: InputMetadata[], submitButton?: ButtonMetadata): FormMetadata['intent'] {
    const inputTypes = inputs.map((i) => i.type.toLowerCase())
    const inputNames = inputs.map((i) => i.name?.toLowerCase() || '')
    const btnText = submitButton?.text?.toLowerCase() || ''

    // Login detection
    if (
      inputTypes.includes('email') ||
      inputTypes.includes('password') ||
      inputNames.some((n) => n.includes('email') || n.includes('username') || n.includes('password')) ||
      btnText.includes('login') ||
      btnText.includes('sign in')
    ) {
      return 'login'
    }

    // Registration detection
    if (
      inputNames.some((n) => n.includes('confirm') || n.includes('register')) ||
      btnText.includes('register') ||
      btnText.includes('sign up') ||
      btnText.includes('create account')
    ) {
      return 'registration'
    }

    // Search detection
    if (
      inputTypes.includes('search') ||
      inputNames.some((n) => n.includes('search') || n.includes('query')) ||
      btnText.includes('search')
    ) {
      return 'search'
    }

    // Checkout detection
    if (
      inputNames.some((n) => n.includes('card') || n.includes('payment') || n.includes('billing')) ||
      btnText.includes('checkout') ||
      btnText.includes('purchase') ||
      btnText.includes('buy')
    ) {
      return 'checkout'
    }

    // Contact form detection
    if (
      inputNames.some((n) => n.includes('message') || n.includes('subject')) ||
      btnText.includes('send') ||
      btnText.includes('submit')
    ) {
      return 'contact'
    }

    return 'unknown'
  }
}
