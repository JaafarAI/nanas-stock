/**
 * A scrolling list of items in iOS "inset grouped" style, with swipe
 * actions: swipe a row to the left to show −1 and Delete.
 *
 * FlatList only draws the rows that are on screen, so it stays fast even
 * with hundreds of items.
 */
import { useRef, type ReactElement } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import Swipeable, { type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import { useTranslation } from 'react-i18next';

import { confirmDeleteAction, removeOneAction } from '@/actions/itemActions';
import { useDatabase } from '@/db/DatabaseProvider';
import { colors } from '@/theme/colors';
import type { Item } from '@/types';

import { ItemRow } from './ItemRow';

type Props = {
  items: Item[];
  onPressItem: (item: Item) => void;
  /** Shown when `items` is empty. */
  emptyComponent: ReactElement;
  /** Shown above the list, e.g. which filters are on. */
  header?: ReactElement | null;
};

const ACTION_WIDTH = 76;

export function ItemList({ items, onPressItem, emptyComponent, header }: Props) {
  return (
    <FlatList
      data={items}
      keyExtractor={(item) => String(item.id)}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={styles.content}
      keyboardDismissMode="on-drag"
      ListHeaderComponent={header ?? undefined}
      ListEmptyComponent={emptyComponent}
      ItemSeparatorComponent={Separator}
      renderItem={({ item, index }) => (
        <SwipeableItemRow
          item={item}
          isFirst={index === 0}
          isLast={index === items.length - 1}
          onPress={() => onPressItem(item)}
        />
      )}
    />
  );
}

function SwipeableItemRow({
  item,
  isFirst,
  isLast,
  onPress,
}: {
  item: Item;
  isFirst: boolean;
  isLast: boolean;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const db = useDatabase();
  const swipeable = useRef<SwipeableMethods>(null);

  const close = () => swipeable.current?.close();

  return (
    <View style={[styles.rowContainer, isFirst && styles.first, isLast && styles.last]}>
      <Swipeable
        ref={swipeable}
        friction={2}
        rightThreshold={40}
        overshootRight={false}
        renderRightActions={() => (
          <View style={styles.actions}>
            <SwipeAction
              label={t('stock.swipeRemoveOne')}
              color={colors.orange}
              onPress={() => {
                close();
                void removeOneAction({ t, db }, item);
              }}
            />
            <SwipeAction
              label={t('common.delete')}
              color={colors.red}
              onPress={() => {
                close();
                confirmDeleteAction({ t, db }, item);
              }}
            />
          </View>
        )}>
        <ItemRow item={item} onPress={onPress} />
      </Swipeable>
    </View>
  );
}

function SwipeAction({ label, color, onPress }: { label: string; color: typeof colors.red; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.action, { backgroundColor: color }, pressed && { opacity: 0.8 }]}>
      <Text style={styles.actionText} numberOfLines={1} adjustsFontSizeToFit>
        {label}
      </Text>
    </Pressable>
  );
}

function Separator() {
  return (
    <View style={styles.separatorContainer}>
      <View style={styles.separator} />
    </View>
  );
}

const RADIUS = 10;

const styles = StyleSheet.create({
  content: {
    paddingTop: 8,
    paddingBottom: 32,
  },
  rowContainer: {
    marginHorizontal: 16,
    overflow: 'hidden',
    backgroundColor: colors.cellBackground,
  },
  first: {
    borderTopLeftRadius: RADIUS,
    borderTopRightRadius: RADIUS,
  },
  last: {
    borderBottomLeftRadius: RADIUS,
    borderBottomRightRadius: RADIUS,
  },
  actions: {
    flexDirection: 'row',
  },
  action: {
    width: ACTION_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  actionText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: '600',
  },
  separatorContainer: {
    marginHorizontal: 16,
    backgroundColor: colors.cellBackground,
  },
  separator: {
    // Starts after the photo, like Apple's lists.
    marginLeft: 16 + 44 + 12,
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.separator,
  },
});
