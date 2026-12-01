import 'server-only'
import * as z from 'zod'

// Valida as variáveis de ambiente uma única vez, no import — falha cedo (no
// boot do servidor) em vez de deixar um `undefined` vazar até um `fetch` ou
// uma query dar erro obscuro em produção.
//
// Só é obrigatório o que o app não roda sem. O resto é opcional: sem
// GOOGLE_CLIENT_ID/SECRET o botão do Google some, sem RESEND_API_KEY o
// e-mail cai pro console, sem as variáveis do R2 o upload de avatar fica
// indisponível.
// Variável presente mas vazia (`X=""` no .env) conta como ausente.
const optionalText = z.preprocess(
  (value) => (value === '' ? undefined : value),
  z.string().min(1).optional(),
)

const envSchema = z
  .object({
    DATABASE_URL: z.string().min(1, 'DATABASE_URL é obrigatória'),
    DIRECT_URL: z.string().min(1, 'DIRECT_URL é obrigatória'),
    BETTER_AUTH_SECRET: z.string().min(1, 'BETTER_AUTH_SECRET é obrigatória'),
    BETTER_AUTH_URL: z.url('BETTER_AUTH_URL precisa ser uma URL válida'),

    GOOGLE_CLIENT_ID: z.string().min(1).optional(),
    GOOGLE_CLIENT_SECRET: z.string().min(1).optional(),

    RESEND_API_KEY: z.string().min(1).optional(),
    EMAIL_FROM: z.email().optional(),
    EMAIL_TRANSPORT: z.enum(['resend', 'console', 'file']).default('console'),

    R2_ACCOUNT_ID: z.string().min(1).optional(),
    R2_ACCESS_KEY_ID: z.string().min(1).optional(),
    R2_SECRET_ACCESS_KEY: z.string().min(1).optional(),
    R2_PUBLIC_BUCKET: z.string().min(1).optional(),
    R2_PUBLIC_URL: z.url().optional(),
    // Opcional: outro serviço compatível com S3 no lugar do R2 (MinIO local
    // em desenvolvimento). Sem ele, usa o endpoint do R2 da Cloudflare.
    R2_ENDPOINT: z.url().optional(),
    // Bucket privado dos entregáveis (nunca público). Sem ele, o upload de
    // arquivos de produto fica indisponível; o de avatar continua.
    R2_PRIVATE_BUCKET: z.string().min(1).optional(),

    // Cloudinary: foto e capa do produtor e capa do produto. Sem as três, essas
    // imagens continuam no bucket público do R2.
    CLOUDINARY_CLOUD_NAME: optionalText,
    CLOUDINARY_API_KEY: optionalText,
    CLOUDINARY_API_SECRET: optionalText,

    CRON_SECRET: z.string().min(1).optional(),

    // Stripe. Sem a chave, conectar recebimento e comprar ficam indisponíveis
    // (o resto do app roda). Chave secreta (sk_) ou restrita (rk_); a de
    // produção (_live_) só na Vercel, nunca no .env local.
    STRIPE_SECRET_KEY: z
      .string()
      .regex(
        /^(sk|rk)_(test|live)_/,
        'STRIPE_SECRET_KEY precisa começar com sk_ ou rk_',
      )
      .optional(),
    // Segredo do endpoint de webhook (whsec_). Localmente sai do `stripe listen`.
    STRIPE_WEBHOOK_SECRET: z.string().startsWith('whsec_').optional(),

    // Início do Programa Fundador (ISO 8601). Sem ele, o painel do vendedor
    // omite os dias que faltam do programa.
    FOUNDER_PROGRAM_STARTS_AT: z.iso.datetime().optional(),

    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    // Setado pelo playwright.config.ts / .env.e2e — nunca à mão.
    E2E: z
      .string()
      .optional()
      .transform((v) => v === 'true'),
  })
  .refine(
    (env) => !env.GOOGLE_CLIENT_ID === !env.GOOGLE_CLIENT_SECRET,
    'GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET têm que ser definidos juntos',
  )
  .refine(
    (env) => env.EMAIL_TRANSPORT !== 'resend' || !!env.RESEND_API_KEY,
    'EMAIL_TRANSPORT=resend exige RESEND_API_KEY',
  )
  .refine(
    (env) => !env.R2_PRIVATE_BUCKET || env.R2_PRIVATE_BUCKET !== env.R2_PUBLIC_BUCKET,
    'R2_PRIVATE_BUCKET tem que ser diferente de R2_PUBLIC_BUCKET (senão os entregáveis ficam públicos)',
  )

const parsed = envSchema.safeParse(process.env)

if (!parsed.success) {
  console.error('❌ Variáveis de ambiente inválidas:', z.treeifyError(parsed.error))
  throw new Error('Variáveis de ambiente inválidas — veja o log acima.')
}

export const env = parsed.data

export const googleOAuthEnabled = Boolean(
  env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET,
)

export const r2Enabled = Boolean(
  env.R2_ACCOUNT_ID &&
    env.R2_ACCESS_KEY_ID &&
    env.R2_SECRET_ACCESS_KEY &&
    env.R2_PUBLIC_BUCKET &&
    env.R2_PUBLIC_URL,
)

export const cloudinaryEnabled = Boolean(
  env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET,
)

export const stripeEnabled = Boolean(env.STRIPE_SECRET_KEY)

// Comprar exige os dois: sem o segredo do webhook o pagamento passaria na
// Stripe e o pedido nunca seria liberado.
export const paymentsEnabled = stripeEnabled && Boolean(env.STRIPE_WEBHOOK_SECRET)

// Upload de arquivos de produto: entregável no bucket privado, prévia e capa
// no público — precisa dos dois.
export const r2ProductsEnabled = r2Enabled && Boolean(env.R2_PRIVATE_BUCKET)
