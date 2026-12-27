import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import PermissionScreen from '../../components/PermissionScreen';
import { finishPermission } from '../../services/permissionOnboarding';

type Props = NativeStackScreenProps<RootStackParamList, 'Permissions'>;

export default function PermissionsScreen({ navigation }: Props) {
  async function proceed(allow: boolean) {
    const next = await finishPermission('Permissions', allow);
    navigation.reset({ index: 0, routes: [{ name: next }] });
  }

  return (
    <PermissionScreen
      kind="location"
      title="Allow location access"
      body="Find your pickup point and nearby drivers."
      onChoose={proceed}
    />
  );
}
