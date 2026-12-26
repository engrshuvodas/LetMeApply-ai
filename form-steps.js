import { z } from 'zod'

// Values are displayed as plain text. Preserve whitespace, repeated labels and order.
const text = z.string().max(20000)
const label = z.string().trim().min(1).max(2000)
export const stepsSchema = z
  .array(
    z.object({
      title: label.describe('Page or section name, e.g. Screening'),
      url: z
        .string()
        .max(2000)
        .optional()
        .describe('Public page URL without session or access tokens'),
      action: text
        .optional()
        .describe(
          'Exact search, filters, links or buttons used to reach this page',
        ),
      fields: z
        .array(
          z.object({
            label: label.describe('Original question or field label'),
            type: z.string().trim().max(80).optional(),
            value: text.describe(
              'Exact response, selected options or filename only. Empty for a blank field.',
            ),
          }),
        )
        .max(150),
      result: text
        .optional()
        .describe(
          'Observed outcome, error or confirmation, verbatim where possible',
        ),
    }),
  )
  .min(1)
  .max(50)
