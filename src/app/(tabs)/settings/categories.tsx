/** Settings → Categories: add, rename and delete categories. */
import { Stack } from 'expo-router';
import { ActionSheetIOS, Alert, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { GroupedSection } from '@/components/GroupedSection';
import { HeaderButton } from '@/components/HeaderButton';
import { ListRow } from '@/components/ListRow';
import {
  createCategory,
  deleteCategory,
  listCategories,
  renameCategory,
  type CreateCategoryResult,
  type RenameCategoryResult,
} from '@/db/categoriesRepo';
import { useDatabase } from '@/db/DatabaseProvider';
import { haptics } from '@/feedback/haptics';
import { showToast } from '@/feedback/toast';
import { useDbQuery } from '@/hooks/useDbQuery';
import { categoryLabel } from '@/i18n/format';
import type { CategoryWithCount } from '@/types';

export default function CategoriesScreen() {
  const { t } = useTranslation();
  const db = useDatabase();
  const { data: categories } = useDbQuery(listCategories);

  /** Feedback after creating or renaming: a short message, or why it didn't work. */
  const report = (result: CreateCategoryResult | RenameCategoryResult, name: string) => {
    if (result.kind === 'created' || result.kind === 'renamed') {
      haptics.success();
      showToast(
        result.kind === 'created'
          ? t('categories.added', { name: name.trim() })
          : t('categories.renamed', { name: name.trim() }),
      );
    } else if (result.kind === 'duplicate') {
      haptics.warning();
      Alert.alert(t('categories.duplicate'));
    } else if (result.kind === 'invalidName') {
      haptics.warning();
      Alert.alert(t('categories.invalidName'));
    }
  };

  const add = () => {
    Alert.prompt(t('categories.newPrompt'), t('categories.newMessage'), async (name) => {
      report(await createCategory(db, name), name);
    });
  };

  const rename = (category: CategoryWithCount) => {
    Alert.prompt(
      t('categories.renamePrompt'),
      undefined,
      async (name) => report(await renameCategory(db, category.id, name), name),
      'plain-text',
      category.name,
    );
  };

  const confirmDelete = (category: CategoryWithCount) => {
    const message =
      category.itemCount === 0
        ? t('categories.deleteMessageEmpty')
        : t('categories.deleteMessage', { count: category.itemCount });
    Alert.alert(t('categories.deleteTitle', { name: category.name }), message, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: async () => {
          const result = await deleteCategory(db, category.id);
          if (result.kind === 'deleted') {
            haptics.success();
            showToast(
              result.movedItemCount > 0
                ? t('categories.deletedMoved', { count: result.movedItemCount })
                : t('categories.deleted'),
            );
          }
        },
      },
    ]);
  };

  const showActions = (category: CategoryWithCount) => {
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: category.name,
        options: [t('common.rename'), t('common.delete'), t('common.cancel')],
        destructiveButtonIndex: 1,
        cancelButtonIndex: 2,
      },
      (index) => {
        if (index === 0) rename(category);
        if (index === 1) confirmDelete(category);
      },
    );
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: t('categories.title'),
          headerRight: () => <HeaderButton symbol="plus" accessibilityLabel={t('categories.add')} onPress={add} />,
        }}
      />
      <ScrollView contentInsetAdjustmentBehavior="automatic">
        <View style={styles.top} />
        {categories ? (
          <GroupedSection footer={t('categories.footer')}>
            {categories.map((category) => (
              <ListRow
                key={category.id}
                title={categoryLabel(t, category)}
                value={t('categories.itemCount', { count: category.itemCount })}
                // "Uncategorized" can't be renamed or deleted, so it isn't tappable.
                onPress={category.isSystem ? undefined : () => showActions(category)}
              />
            ))}
          </GroupedSection>
        ) : null}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  top: { height: 8 },
});
