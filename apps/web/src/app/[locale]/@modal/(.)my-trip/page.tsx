import { setRequestLocale } from 'next-intl/server';
import { Overlay } from '@/components/overlay';
import { MyTrip } from '@/components/my-trip';
export default async function BuilderModal({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  setRequestLocale((await params).locale);
  return (
    <Overlay kind="builder">
      <MyTrip overlay />
    </Overlay>
  );
}
