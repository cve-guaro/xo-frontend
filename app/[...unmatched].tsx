import { useRouter } from 'expo-router';
import { PlatformStatusScreen } from '../components/PlatformStatusScreen';
import { colors } from '../theme/tokens';

export default function CatchAllPage() {
  const router = useRouter();

  return (
    <PlatformStatusScreen
      code="404"
      title="Page not found"
      description="This link may be incorrect or out of date. Go home to continue."
      actionLabel="Go home"
      actionVariant="danger"
      accentColor={colors.danger}
      onAction={() => router.replace('/')}
    />
  );
}