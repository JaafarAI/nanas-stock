import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { StyleSheet, View } from 'react-native';

import { photoUri } from '@/services/photos';
import { colors } from '@/theme/colors';

type Props = {
  /** The item's photo (relative path), or null for the placeholder icon. */
  photoPath: string | null;
  size?: number;
};

/** The item's photo as a rounded square, or a grey box icon when it has none. */
export function ItemThumbnail({ photoPath, size = 44 }: Props) {
  const box = { width: size, height: size, borderRadius: size * 0.22 };

  if (photoPath) {
    return (
      <Image
        source={{ uri: photoUri(photoPath) }}
        style={[styles.box, box]}
        contentFit="cover"
        transition={150}
        accessibilityIgnoresInvertColors
      />
    );
  }

  return (
    <View style={[styles.box, box]}>
      <SymbolView name="shippingbox" size={size * 0.5} tintColor={colors.secondaryLabel} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: colors.fill,
    alignItems: 'center',
    justifyContent: 'center',
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
});
