'use client'

import { CheckIcon, ChevronDownIcon, XIcon } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useState, useTransition } from 'react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { SUN_SHADOW } from '@/lib/sunShadow'
import { cn } from '@/lib/utils'
import {
  CATALOG_DEVICES,
  CATALOG_SORTS,
  CATALOG_TYPES,
  type CatalogFilters,
  catalogHref,
  hasActiveFilters,
} from '@/schemas/catalogSchema'
import { STYLE_OPTIONS } from '@/schemas/productSchema'
import type { CatalogFacets } from '@/server/queries/catalogFilters'

const ALL = 'all'

const pill =
  'inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-60'
// Sem borda: o fundo azul bem suave e a seta azul dizem que é clicável.
const pillIdle = 'bg-azul/[0.08] text-foreground hover:bg-azul/[0.16]'
const pillActive =
  'bg-azul/[0.16] text-azul-forte hover:bg-azul/[0.22] dark:text-azul-claro'

type Option = { value: string; label: string; count?: number }

// Pedaleira: caixa com dois botões (o lucide não tem um ícone de pedal).
function PedalIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <rect x="3" y="6" width="18" height="12" rx="2" />
      <circle cx="8" cy="12" r="2" />
      <circle cx="16" cy="12" r="2" />
    </svg>
  )
}

// Menu de escolha única (Tipo, Estilo, Preço, Ordenar). Escolher navega para a
// URL nova: o servidor refaz a lista e as contagens.
function FilterMenu({
  label,
  prefix,
  value,
  options,
  active,
  onChange,
  align = 'start',
}: {
  label: string
  // "Ordenar:" fica sempre à frente do valor; nos filtros só aparece com valor.
  prefix?: string
  value: string
  options: Option[]
  active: boolean
  onChange: (value: string) => void
  align?: 'start' | 'end'
}) {
  const current = options.find((option) => option.value === value)

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(pill, SUN_SHADOW, active ? pillActive : pillIdle)}
      >
        {prefix ? (
          <span className="font-medium text-muted-foreground">{prefix}</span>
        ) : null}
        <span>{active || prefix ? (current?.label ?? label) : label}</span>
        <ChevronDownIcon
          aria-hidden
          className="size-3.5 text-azul dark:text-azul-claro"
          strokeWidth={2.5}
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} className="w-auto min-w-60">
        <DropdownMenuRadioGroup value={value} onValueChange={onChange}>
          {options.map((option) => (
            <DropdownMenuRadioItem
              key={option.value}
              value={option.value}
              closeOnClick
              // Sem produto, a opção só levaria a uma lista vazia.
              disabled={option.count === 0 && option.value !== value}
              className="min-h-11 text-sm font-medium"
            >
              <span className="flex-1">{option.label}</span>
              {option.count !== undefined && (
                <span className="text-muted-foreground tabular-nums">
                  {option.count}
                </span>
              )}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function CatalogToolbar({
  filters,
  facets,
}: {
  filters: CatalogFilters
  facets: CatalogFacets
}) {
  const t = useTranslations('catalogPage')
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [deviceOpen, setDeviceOpen] = useState(false)

  function go(patch: Partial<CatalogFilters>) {
    startTransition(() => router.push(catalogHref(filters, patch), { scroll: false }))
  }

  const picked = CATALOG_DEVICES.find((entry) => entry.slug === filters.device)

  return (
    <section
      aria-label={t('filtersLabel')}
      aria-busy={pending}
      className="relative z-10 flex flex-wrap items-center gap-2"
    >
      <Popover open={deviceOpen} onOpenChange={setDeviceOpen}>
        <PopoverTrigger
          className={cn(
            'inline-flex min-h-12 items-center gap-2.5 rounded-full px-5 text-[0.9375rem] font-semibold text-white outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
            picked ? 'bg-azul hover:bg-azul-forte' : 'bg-noite hover:bg-noite-2',
          )}
        >
          <PedalIcon className="size-4.5" />
          <span>
            {picked ? t('device.selected', { name: picked.label }) : t('device.all')}
          </span>
          <ChevronDownIcon aria-hidden className="size-3.5" strokeWidth={2.25} />
        </PopoverTrigger>
        <PopoverContent
          align="start"
          sideOffset={8}
          className="w-180 max-w-[calc(100vw-2rem)] gap-6 rounded-2xl p-7"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-col gap-1.5">
              <h2 className="font-display text-xl leading-tight">
                {t('device.title')}
              </h2>
              <p className="text-sm leading-5 text-muted-foreground">
                {t('device.help')}
              </p>
            </div>
            <button
              type="button"
              aria-label={t('device.close')}
              onClick={() => setDeviceOpen(false)}
              className="-mt-2 -mr-2 grid size-11 shrink-0 place-items-center rounded-full outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
            >
              <XIcon aria-hidden className="size-5" />
            </button>
          </div>
          <fieldset className="m-0 flex min-w-0 flex-wrap gap-2 border-0 p-0">
            <legend className="sr-only">{t('device.group')}</legend>
            {[{ slug: undefined, label: t('device.all') }, ...CATALOG_DEVICES].map(
              (entry) => {
                const selected = entry.slug === filters.device
                return (
                  <button
                    key={entry.slug ?? ALL}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setDeviceOpen(false)
                      go({ device: entry.slug })
                    }}
                    className={cn(
                      'inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4.5 text-[0.9375rem] font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                      selected
                        ? 'border-azul bg-azul text-white'
                        : 'border-border bg-card hover:border-foreground',
                    )}
                  >
                    {selected && (
                      <CheckIcon aria-hidden className="size-3.5" strokeWidth={3} />
                    )}
                    {entry.label}
                  </button>
                )
              },
            )}
          </fieldset>
        </PopoverContent>
      </Popover>

      <FilterMenu
        label={t('type.label')}
        value={filters.type ?? ALL}
        active={Boolean(filters.type)}
        onChange={(value) =>
          go({ type: value === ALL ? undefined : (value as CatalogFilters['type']) })
        }
        options={[
          { value: ALL, label: t('type.all'), count: facets.type[''] },
          ...CATALOG_TYPES.map((type) => ({
            value: type,
            label: t(`type.${type}`),
            count: facets.type[type],
          })),
        ]}
      />
      <FilterMenu
        label={t('style.label')}
        value={filters.style ?? ALL}
        active={Boolean(filters.style)}
        onChange={(value) =>
          go({ style: value === ALL ? undefined : (value as CatalogFilters['style']) })
        }
        options={[
          { value: ALL, label: t('style.all'), count: facets.style[''] },
          ...STYLE_OPTIONS.map((style) => ({
            value: style,
            label: style,
            count: facets.style[style],
          })),
        ]}
      />
      <FilterMenu
        label={t('price.label')}
        value={filters.price ?? ALL}
        active={Boolean(filters.price)}
        onChange={(value) =>
          go({ price: value === ALL ? undefined : (value as CatalogFilters['price']) })
        }
        options={[
          { value: ALL, label: t('price.all'), count: facets.price[''] },
          ...(['free', 'u30', 'u60'] as const).map((price) => ({
            value: price,
            label: t(`price.${price}`),
            count: facets.price[price],
          })),
        ]}
      />

      {filters.q && (
        <Link
          href={catalogHref(filters, { q: undefined })}
          className={cn(pill, pillActive, 'max-w-64')}
        >
          <span className="truncate">“{filters.q}”</span>
          <XIcon aria-hidden className="size-3.5 shrink-0" strokeWidth={2.5} />
          <span className="sr-only">{t('clear')}</span>
        </Link>
      )}

      {hasActiveFilters(filters) && (
        <Link
          href={catalogHref(filters, {
            device: undefined,
            type: undefined,
            style: undefined,
            price: undefined,
            q: undefined,
          })}
          className="inline-flex min-h-11 items-center rounded-sm px-3 text-sm font-semibold text-azul underline underline-offset-3 outline-none hover:text-azul-forte focus-visible:ring-2 focus-visible:ring-ring dark:text-azul-claro"
        >
          {t('clear')}
        </Link>
      )}

      <div className="ml-auto">
        <FilterMenu
          label={t('sort.label')}
          prefix={`${t('sort.label')}:`}
          value={filters.sort}
          active={false}
          align="end"
          onChange={(value) => go({ sort: value as CatalogFilters['sort'] })}
          options={CATALOG_SORTS.map((sort) => ({
            value: sort,
            label: t(`sort.${sort}`),
          }))}
        />
      </div>
    </section>
  )
}
