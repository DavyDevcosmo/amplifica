import * as z from 'zod'

// Limites do texto da avaliação. As mensagens são chaves do namespace `errors`.
export const REVIEW_TEXT_MIN = 10
export const REVIEW_TEXT_MAX = 1000

export const productReviewSchema = z.object({
  productSlug: z.string().trim().min(1).max(120),
  rating: z
    .number()
    .int()
    .min(1, 'reviewRatingRequired')
    .max(5, 'reviewRatingRequired'),
  text: z
    .string()
    .trim()
    .min(REVIEW_TEXT_MIN, 'reviewTextTooShort')
    .max(REVIEW_TEXT_MAX, 'reviewTextTooLong'),
})
export type ProductReviewInput = z.input<typeof productReviewSchema>
