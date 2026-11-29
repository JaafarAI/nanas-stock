/**
 * The form for a new item and for editing one. Shown as a sheet that slides
 * up, with Cancel and Save at the top, like the Contacts app.
 *
 * The form keeps its own copy of the values while she types; nothing is
 * saved until she taps Save.
 */
import * as ImagePicker from 'expo-image-picker';
import { Stack, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useRef, useState } from 'react';
import {
  ActionSheetIOS,
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';

import { GroupedSection } from '@/components/GroupedSection';
import { HeaderButton } from '@/components/HeaderButton';
import { ItemThumbnail } from '@/components/ItemThumbnail';
import { ListRow } from '@/components/ListRow';
import { NumberStepper } from '@/components/NumberStepper';
import { TextFieldRow } from '@/components/TextFieldRow';
import { createCategory, listCategories } from '@/db/categoriesRepo';
import { useDatabase } from '@/db/DatabaseProvider';
import { findItemWithSameName, type SaveItemResult } from '@/db/itemsRepo';
import { UNCATEGORIZED_ID } from '@/db/migrations';
import { haptics } from '@/feedback/haptics';
import { useDbQuery } from '@/hooks/useDbQuery';
import { capitalize, categoryLabel, unitLabel } from '@/i18n/format';
import { normalizeBarcode } from '@/logic/barcode';
import { photosToDeleteAfterEdit } from '@/logic/photos';
import { BUILT_IN_UNITS, DEFAULT_UNIT, isBuiltInUnit } from '@/logic/units';
import { hasErrors, validateItemInput, type ItemInputErrors } from '@/logic/validation';
import { onBarcodeCaptured } from '@/scanner/barcodeCapture';
import { deletePhotos, savePhoto } from '@/services/photos';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';
import type { Item, ItemInput } from '@/types';

/** The starting values for a new item: 1 piece, Uncategorized, minimum 0. */
export function newItemInput(overrides: Partial<ItemInput> = {}): ItemInput {
  return {
    name: '',
    barcodes: [],
    quantity: 1,
    unit: DEFAULT_UNIT,
    categoryId: UNCATEGORIZED_ID,
    minimumLevel: 0,
    photoPath: null,
    ...overrides,
  };
}

/** Adds a barcode to a list, cleaned up, unless it's empty or already there. */
function withBarcode(barcodes: string[], raw: string): string[] {
  const barcode = normalizeBarcode(raw);
  return barcode === null || barcodes.includes(barcode) ? barcodes : [...barcodes, barcode];
}

type Props = {
  title: string;
  initial: ItemInput;
  onSave: (input: ItemInput) => Promise<SaveItemResult>;
  /** Called after a successful save, just before the sheet closes. */
  onSaved?: (item: Item) => void;
  /**
   * For new items: when an item with the same name already exists and she
   * says it's the same item, this is called instead of saving. Return true
   * when it worked (the sheet then closes).
   */
  onSameItem?: (existing: Item, input: ItemInput) => Promise<boolean>;
  /** Put the cursor in the name field right away (for new items). */
  autoFocusName?: boolean;
  /** Show the "Scan Barcode" button (default true). */
  allowScan?: boolean;
};

type SameNameChoice = 'same' | 'new' | 'cancel';

export function ItemFormScreen({
  title,
  initial,
  onSave,
  onSaved,
  onSameItem,
  autoFocusName,
  allowScan = true,
}: Props) {
  const { t } = useTranslation();
  const router = useRouter();
  const db = useDatabase();
  const { data: categories } = useDbQuery(listCategories);

  const [input, setInput] = useState<ItemInput>(initial);
  const [errors, setErrors] = useState<ItemInputErrors>({});
  const [saving, setSaving] = useState(false);

  const isDirty = JSON.stringify(input) !== JSON.stringify(initial);
  const update = (changes: Partial<ItemInput>) => setInput((current) => ({ ...current, ...changes }));

  // "Scan Barcode" opens the scanner; it sends the barcode back here.
  useEffect(
    () =>
      onBarcodeCaptured((barcode) =>
        setInput((current) => ({ ...current, barcodes: withBarcode(current.barcodes, barcode) })),
      ),
    [],
  );

  // Photos are saved to the phone as soon as they're taken. This remembers
  // which ones, so that when the form closes we can delete the ones that
  // aren't used: all new ones after Cancel, or the replaced one after Save.
  const photoSession = useRef({
    originalPath: initial.photoPath,
    newPaths: [] as string[],
    /** Set after a successful save; undefined means "not saved". */
    savedPath: undefined as string | null | undefined,
  });
  useEffect(() => {
    const session = photoSession.current;
    return () => {
      const finalPath = session.savedPath !== undefined ? session.savedPath : session.originalPath;
      deletePhotos(photosToDeleteAfterEdit(session.originalPath, session.newPaths, finalPath));
    };
  }, []);
  const [photoBusy, setPhotoBusy] = useState(false);

  const category = categories?.find((c) => c.id === input.categoryId);

  // --- Header buttons -------------------------------------------------------

  const cancel = () => {
    if (!isDirty) {
      router.back();
      return;
    }
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: t('common.discardChangesTitle'),
        options: [t('common.discardChanges'), t('common.keepEditing')],
        destructiveButtonIndex: 0,
        cancelButtonIndex: 1,
      },
      (index) => {
        if (index === 0) {
          router.back();
        }
      },
    );
  };

  /** "“Milk” already exists. Is it the same item?" */
  const askSameName = (existing: Item) =>
    new Promise<SameNameChoice>((resolve) => {
      Alert.alert(t('item.sameNameTitle', { name: existing.name }), t('item.sameNameMessage'), [
        { text: t('common.cancel'), style: 'cancel', onPress: () => resolve('cancel') },
        { text: t('item.newItemAnyway'), onPress: () => resolve('new') },
        { text: t('item.sameItem'), isPreferred: true, onPress: () => resolve('same') },
      ]);
    });

  const save = async () => {
    setSaving(true);
    try {
      // New items: first check whether she already has an item with this name.
      if (onSameItem) {
        const problems = validateItemInput(input);
        if (hasErrors(problems)) {
          haptics.warning();
          setErrors(problems);
          return;
        }
        const existing = await findItemWithSameName(db, input.name);
        if (existing) {
          const choice = await askSameName(existing);
          if (choice === 'cancel') {
            return;
          }
          if (choice === 'same') {
            if (await onSameItem(existing, input)) {
              router.back();
            }
            return;
          }
          // 'new': she really wants a separate item, so carry on saving.
        }
      }

      const result = await onSave(input);
      switch (result.kind) {
        case 'saved':
          haptics.success();
          photoSession.current.savedPath = result.item.photoPath;
          onSaved?.(result.item);
          router.back();
          return;
        case 'invalid':
          haptics.warning();
          setErrors(result.errors);
          // The name error shows under the field; the others (rare, the
          // steppers prevent them) get a message so Save never fails silently.
          if (result.errors.quantity || result.errors.minimumLevel) {
            Alert.alert(t('item.errors.notWholeNumber'));
          } else if (result.errors.unit) {
            Alert.alert(t('item.errors.unitRequired'));
          }
          return;
        case 'barcodeInUse':
          haptics.warning();
          Alert.alert(
            t('item.errors.barcodeInUseTitle'),
            t('item.errors.barcodeInUseMessage', { barcode: result.barcode, name: result.itemName }),
          );
          return;
        case 'categoryNotFound':
          haptics.warning();
          Alert.alert(t('item.errors.categoryNotFound'));
          return;
        case 'notFound':
          Alert.alert(t('item.notFound'));
          router.back();
          return;
      }
    } catch (error) {
      Alert.alert(t('common.somethingWentWrong'), String(error));
    } finally {
      setSaving(false);
    }
  };

  // --- Barcodes ---------------------------------------------------------------

  const typeBarcode = () => {
    Alert.prompt(t('item.addBarcodePrompt'), t('item.addBarcodeMessage'), (typed) => {
      setInput((current) => ({ ...current, barcodes: withBarcode(current.barcodes, typed) }));
    });
  };

  const removeBarcode = (barcode: string) => {
    haptics.tap();
    setInput((current) => ({ ...current, barcodes: current.barcodes.filter((code) => code !== barcode) }));
  };

  // --- Photo ------------------------------------------------------------------

  const storePickedPhoto = async (result: ImagePicker.ImagePickerResult) => {
    if (result.canceled) return;
    setPhotoBusy(true);
    try {
      const path = await savePhoto(result.assets[0].uri);
      photoSession.current.newPaths.push(path);
      update({ photoPath: path });
    } catch (error) {
      console.error(error);
      Alert.alert(t('item.photoFailed'));
    } finally {
      setPhotoBusy(false);
    }
  };

  // allowsEditing shows Apple's square crop screen after taking/choosing.
  const pickerOptions: ImagePicker.ImagePickerOptions = {
    mediaTypes: 'images',
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.9,
  };

  const takePhoto = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(t('item.cameraDeniedTitle'), t('item.cameraDeniedMessage'), [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('scanner.openSettings'), onPress: () => void Linking.openSettings() },
      ]);
      return;
    }
    await storePickedPhoto(await ImagePicker.launchCameraAsync(pickerOptions));
  };

  const choosePhoto = async () => {
    // The iOS photo picker needs no permission: she picks one photo, and only that one is shared.
    await storePickedPhoto(await ImagePicker.launchImageLibraryAsync(pickerOptions));
  };

  const pickPhoto = () => {
    const hasPhoto = input.photoPath !== null;
    const options = [t('item.takePhoto'), t('item.choosePhoto')];
    if (hasPhoto) options.push(t('item.removePhoto'));
    options.push(t('common.cancel'));
    ActionSheetIOS.showActionSheetWithOptions(
      {
        options,
        destructiveButtonIndex: hasPhoto ? 2 : undefined,
        cancelButtonIndex: options.length - 1,
      },
      (index) => {
        if (index === 0) void takePhoto();
        if (index === 1) void choosePhoto();
        // The file itself is deleted when she saves (and kept if she cancels).
        if (hasPhoto && index === 2) update({ photoPath: null });
      },
    );
  };

  // --- Pickers (Apple's action sheets) ----------------------------------------

  const pickUnit = () => {
    const labels = BUILT_IN_UNITS.map((unit) => capitalize(t(`units.${unit}`, { count: 2 })));
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: t('item.unit'),
        options: [...labels, t('item.otherUnit'), t('common.cancel')],
        cancelButtonIndex: labels.length + 1,
      },
      (index) => {
        if (index < labels.length) {
          update({ unit: BUILT_IN_UNITS[index] });
        } else if (index === labels.length) {
          Alert.prompt(
            t('item.otherUnitPrompt'),
            t('item.otherUnitMessage'),
            (typed) => {
              if (typed.trim() !== '') {
                update({ unit: typed.trim() });
              }
            },
            'plain-text',
            isBuiltInUnit(input.unit) ? '' : input.unit,
          );
        }
      },
    );
  };

  const addCategory = () => {
    Alert.prompt(t('categories.newPrompt'), t('categories.newMessage'), async (typed) => {
      const result = await createCategory(db, typed);
      if (result.kind === 'created') {
        update({ categoryId: result.category.id });
      } else {
        haptics.warning();
        Alert.alert(result.kind === 'duplicate' ? t('categories.duplicate') : t('categories.invalidName'));
      }
    });
  };

  const pickCategory = () => {
    if (!categories) {
      return;
    }
    const labels = categories.map((c) => categoryLabel(t, c));
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: t('item.category'),
        options: [...labels, t('item.newCategory'), t('common.cancel')],
        cancelButtonIndex: labels.length + 1,
      },
      (index) => {
        if (index < labels.length) {
          update({ categoryId: categories[index].id });
        } else if (index === labels.length) {
          addCategory();
        }
      },
    );
  };

  // --- The form ---------------------------------------------------------------

  return (
    <>
      <Stack.Screen
        options={{
          title,
          // Swiping the sheet down would lose her changes, so only allow it when nothing changed.
          gestureEnabled: !isDirty,
          headerLeft: () => <HeaderButton title={t('common.cancel')} onPress={cancel} />,
          headerRight: () => (
            <HeaderButton
              title={t('common.save')}
              prominent
              disabled={saving || photoBusy}
              onPress={() => void save()}
            />
          ),
        }}
      />
      <ScrollView contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
        <View style={styles.photoArea}>
          <Pressable
            onPress={pickPhoto}
            disabled={photoBusy}
            accessibilityRole="button"
            accessibilityLabel={input.photoPath ? t('item.changePhoto') : t('item.addPhoto')}>
            <ItemThumbnail photoPath={input.photoPath} size={96} />
            {photoBusy ? <ActivityIndicator style={StyleSheet.absoluteFill} /> : null}
          </Pressable>
          <Pressable onPress={pickPhoto} disabled={photoBusy} hitSlop={8}>
            <Text style={styles.photoButton}>{input.photoPath ? t('item.changePhoto') : t('item.addPhoto')}</Text>
          </Pressable>
        </View>

        <GroupedSection>
          <TextFieldRow
            label={t('item.name')}
            value={input.name}
            onChangeText={(name) => update({ name })}
            placeholder={t('item.namePlaceholder')}
            autoFocus={autoFocusName}
            autoCapitalize="sentences"
            returnKeyType="done"
            error={errors.name === 'required' ? t('item.errors.nameRequired') : undefined}
          />
        </GroupedSection>

        <GroupedSection>
          <ListRow
            title={t('item.quantity')}
            accessory={
              <NumberStepper
                value={input.quantity}
                onChange={(quantity) => update({ quantity })}
                accessibilityLabel={t('item.quantity')}
              />
            }
          />
          <ListRow title={t('item.unit')} value={capitalize(unitLabel(t, input.unit, 2))} onPress={pickUnit} />
          <ListRow
            title={t('item.category')}
            value={category ? categoryLabel(t, category) : '…'}
            onPress={pickCategory}
          />
        </GroupedSection>

        <GroupedSection footer={t('item.minimumFooter')}>
          <ListRow
            title={t('item.minimum')}
            accessory={
              <NumberStepper
                value={input.minimumLevel}
                onChange={(minimumLevel) => update({ minimumLevel })}
                accessibilityLabel={t('item.minimum')}
              />
            }
          />
        </GroupedSection>

        <GroupedSection header={t('item.barcodes')} footer={t('item.barcodesFooter')}>
          {input.barcodes.length === 0 ? <ListRow title={t('item.noBarcodes')} muted /> : null}
          {input.barcodes.map((barcode) => (
            <ListRow
              key={barcode}
              title={barcode}
              accessory={
                <Pressable
                  onPress={() => removeBarcode(barcode)}
                  accessibilityRole="button"
                  accessibilityLabel={t('item.removeBarcode', { barcode })}
                  hitSlop={10}>
                  <SymbolView name="minus.circle.fill" size={22} tintColor={colors.red} />
                </Pressable>
              }
            />
          ))}
          <ListRow title={t('item.addBarcode')} action onPress={typeBarcode} />
          {allowScan ? (
            <ListRow
              title={t('item.scanBarcode')}
              action
              onPress={() => router.push({ pathname: '/scanner/camera', params: { mode: 'capture' } })}
            />
          ) : null}
        </GroupedSection>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  photoArea: {
    alignItems: 'center',
    gap: 10,
    marginTop: 8,
    marginBottom: 24,
  },
  photoButton: {
    ...typography.body,
    color: colors.tint,
  },
});
