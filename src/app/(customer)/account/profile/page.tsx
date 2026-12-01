import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { AccountSection } from '@/components/account/AccountSection'
import { AvatarUpload } from '@/components/account/AvatarUpload'
import { ProfileForm } from '@/components/account/ProfileForm'
import { SignOutButton } from '@/components/account/SignOutButton'
import { Separator } from '@/components/ui/separator'
import { requireUser } from '@/lib/auth'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('account.profile')
  return { title: t('meta') }
}

export default async function ProfilePage() {
  const t = await getTranslations('account.profile')
  const user = await requireUser('/account/profile')

  return (
    <AccountSection id="profile" title={t('title')} description={t('description')}>
      <div className="flex flex-col gap-6">
        <AvatarUpload variant="pencil" user={{ name: user.name, image: user.image }} />
        <ProfileForm name={user.name} email={user.email} />
        <Separator />
        <SignOutButton />
      </div>
    </AccountSection>
  )
}
