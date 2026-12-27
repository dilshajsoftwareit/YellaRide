import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import PermissionScreen from '../../components/PermissionScreen';
import { finishPermission } from '../../services/permissionOnboarding';

type Props = NativeStackScreenProps<RootStackParamList, 'NotificationPermissions'>;

export default function NotificationPermissionsScreen({ navigation }: Props) {
  async function proceed(allow: boolean) {
    const next = await finishPermission('NotificationPermissions', allow);
    navigation.reset({ index: 0, routes: [{ name: next }] });
  }

  return (
    <PermissionScreen
      kind="notifications"
      title="Enable notifications"
      body="Get pickup reminders and updates about your ride."
      onChoose={proceed}
    />
  );
}
