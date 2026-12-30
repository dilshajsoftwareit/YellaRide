import React, { useEffect, useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { useTheme } from '../hooks/useTheme';
import { useUiText } from '../i18n/useUiText';
import { angles, readVehicleImages, VehicleImages } from '../services/storage/vehiclePhotos';
import { useAppStore } from '../store/useAppStore';
import { DocumentPreviewModal } from './guided/DocumentPreviewModal';

export function VehiclePhotoGallery({ fallback }: { fallback: React.ReactElement }) {
  const driver = useAppStore((s) => s.driver?.id);
  const docs = useAppStore((s) => s.kycDocuments);
  const draft = useAppStore((s) => s.kycDrafts.manualKyc);
  const vehicle = docs.find((d) => d.type === 'VEHICLE' && d.driver_id === driver);
  const original = docs.find(
    (d) =>
      d.type === 'PHOTOS' &&
      d.driver_id === driver &&
      (d.id.endsWith('_photos_manual') || d.id.endsWith('_vehicle_views')),
  );
  const replacement =
    vehicle?.uploaded_files?.uploaded_at && vehicle.extracted_data?.reg_no ? vehicle : undefined;
  const doc = original?.id.endsWith('_vehicle_views') ? original : (replacement ?? original);
  const files = doc?.uploaded_files;
  if (!doc || !files?.uploaded_at || doc.status === 'FAILED') return fallback;
  // The original manual submission stores the plate (back) first.
  const photos =
    replacement || !doc.id.endsWith('_photos_manual') || doc.status === 'RE_SUBMITTED'
      ? { front: files.front_uri, back: files.back_uri, extra: files.extra_uri }
      : {
          front: files.back_uri ?? draft?.fullBikeUri,
          back: files.front_uri ?? draft?.numberPlateUri,
          extra: draft?.frontViewUri,
        };
  return (
    <Gallery
      key={doc.id + files.uploaded_at}
      driver={doc.driver_id}
      stamp={files.uploaded_at}
      fallback={fallback}
      photos={photos}
    />
  );
}

function Gallery({
  driver,
  stamp,
  photos,
  fallback,
}: {
  fallback: React.ReactElement;
  driver: string;
  stamp: string;
  photos: VehicleImages;
}) {
  const { colors, spacing, typography } = useTheme();
  const ui = useUiText();
  const [selected, setSelected] = useState(angles[0] as (typeof angles)[number]);
  const [stored, setStored] = useState<VehicleImages>({});
  const [failed, setFailed] = useState<string[]>([]);
  const [preview, setPreview] = useState<{ uri: string; title: string }>();
  useEffect(() => {
    let active = true;
    readVehicleImages(driver, stamp)
      .then((result) => {
        if (active) setStored(result);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [driver, stamp]);
  const labels = { front: ui('Front'), back: ui('Back'), extra: ui('Side') };
  const items = angles.flatMap((angle) => {
    const uri = [stored[angle], photos[angle]].find(
      (value) => value && !failed.includes(value) && !/\.pdf($|\?)/i.test(value),
    );
    return uri ? [{ uri, angle, title: labels[angle] }] : [];
  });
  const current = items.find((item) => item.angle === selected) ?? items[0];
  if (!current) return fallback;
  return (
    <View style={{ width: '100%', gap: spacing.sm }}>
      <Pressable
        accessibilityRole="imagebutton"
        accessibilityLabel={current.title}
        onPress={() => setPreview(current)}
      >
        <Image
          source={{ uri: current.uri }}
          onError={() => setFailed((old) => [...old, current.uri])}
          style={{
            width: '100%',
            aspectRatio: 1.35,
            borderRadius: 16,
            backgroundColor: colors.surface,
          }}
        />
      </Pressable>
      {items.length > 1 && (
        <View style={{ flexDirection: 'row', gap: spacing.sm, justifyContent: 'center' }}>
          {items.map((item) => {
            const active = item.angle === current.angle;
            return (
              <Pressable
                key={item.angle}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => setSelected(item.angle)}
                style={{ flex: 1, alignItems: 'center', gap: 4 }}
              >
                <View
                  style={{
                    width: '100%',
                    padding: 2,
                    borderWidth: 2,
                    borderRadius: 12,
                    borderColor: active ? colors.primary : 'transparent',
                  }}
                >
                  <Image
                    source={{ uri: item.uri }}
                    onError={() =>
                      setFailed((old) => (old.includes(item.uri) ? old : [...old, item.uri]))
                    }
                    style={{ width: '100%', height: 52, borderRadius: 8 }}
                  />
                </View>
                <Text
                  style={[
                    typography.caption,
                    { color: active ? colors.primary : colors.textSecondary },
                  ]}
                >
                  {item.title}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}
      {preview && (
        <DocumentPreviewModal
          uri={preview.uri}
          title={preview.title}
          onClose={() => setPreview(undefined)}
        />
      )}
    </View>
  );
}
