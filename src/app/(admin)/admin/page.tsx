import { redirect } from 'next/navigation'

// Por enquanto a área da equipe só tem a análise de produtos.
export default function AdminPage() {
  redirect('/admin/products')
}
