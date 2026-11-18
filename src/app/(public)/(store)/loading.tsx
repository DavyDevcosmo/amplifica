import { Skeleton } from '@/components/ui/skeleton'

// Sem isso, o clique numa rota de (public) fica "congelado" até o servidor
// responder (não há streaming visual nenhum). O Next mostra este skeleton
// na hora, enquanto a página real carrega. Ocupa ao menos a altura da tela:
// mais baixo que isso, o rodapé aparecia no meio da tela e pulava quando a
// página chegava (CLS 0,37 no /sell).
export default function PublicLoading() {
  return (
    <div className="min-h-dvh space-y-4 px-4 py-16">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-4 w-full max-w-md" />
      <Skeleton className="h-4 w-full max-w-sm" />
    </div>
  )
}
