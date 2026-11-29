/**
 * The full-screen barcode scanner.
 *
 * Route: /scanner/camera?mode=add | remove | capture
 *   add     → known barcode opens "Add how many?"; an unknown one asks
 *             "new item, or an item I already have?" (scanner/unknown.tsx)
 *   remove  → removes 1 right away and stays open for the next scan
 *             (an unknown barcode asks the same question)
 *   capture → reports the barcode to the item form and closes (Edit → Scan Barcode)
 *
 * Every barcode the camera reports goes through the scan gate first
 * (src/logic/scanGate.ts), so one physical scan triggers exactly one action.
 */
import { CameraView, useCameraPermissions, type BarcodeScanningResult, type BarcodeType } from 'expo-camera';
import { useFocusEffect, useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SymbolView, type SFSymbol } from 'expo-symbols';
import { useCallback, useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { SegmentedControl } from '@/components/SegmentedControl';
import { ToastHost } from '@/components/ToastHost';
import { useDatabase } from '@/db/DatabaseProvider';
import { lookUpForScanAdd, scanRemove } from '@/db/scanActions';
import { haptics } from '@/feedback/haptics';
import { showToast } from '@/feedback/toast';
import { normalizeBarcode } from '@/logic/barcode';
import { createScanGate } from '@/logic/scanGate';
import { reportCapturedBarcode } from '@/scanner/barcodeCapture';
import { removedMessage } from '@/scanner/messages';
import { colors } from '@/theme/colors';
import { typography } from '@/theme/typography';

const BARCODE_TYPES: BarcodeType[] = ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39'];

type Mode = 'add' | 'remove';

export default function ScannerScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const db = useDatabase();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ mode?: string }>();
  const isCapture = params.mode === 'capture';

  const [mode, setMode] = useState<Mode>(params.mode === 'remove' ? 'remove' : 'add');
  const [torchOn, setTorchOn] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();

  // False while a sheet is open on top of the scanner.
  const isFocused = useIsFocused();
  // One gate for as long as the scanner is open (useState keeps the same object).
  const [gate] = useState(() => createScanGate());
  // True while a scan is being handled, so a second one can't start meanwhile.
  const busy = useRef(false);

  // Pause scanning while a sheet covers the scanner; resume when it closes.
  useFocusEffect(
    useCallback(() => {
      gate.resume(Date.now());
      return () => gate.pause();
    }, [gate]),
  );

  /** A barcode no item has: ask "new item, or an item I already have?" */
  const openUnknownBarcode = (barcode: string, scanMode: Mode) => {
    gate.pause();
    router.push({ pathname: '/scanner/unknown', params: { barcode, mode: scanMode } });
  };

  const handleScan = async (barcode: string) => {
    if (isCapture) {
      haptics.success();
      reportCapturedBarcode(barcode);
      router.back();
      return;
    }

    if (mode === 'add') {
      const decision = await lookUpForScanAdd(db, barcode);
      haptics.tap();
      if (decision.kind === 'known') {
        gate.pause();
        router.push({ pathname: '/scanner/known', params: { itemId: String(decision.item.id) } });
      } else {
        openUnknownBarcode(decision.barcode, 'add');
      }
      return;
    }

    const result = await scanRemove(db, barcode);
    switch (result.kind) {
      case 'removed':
        if (result.nowRunningLow) {
          haptics.warning();
          showToast(removedMessage(t, result.item, true), 'warning');
        } else {
          haptics.success();
          showToast(removedMessage(t, result.item, false));
        }
        return;
      case 'alreadyZero':
        haptics.warning();
        showToast(t('item.alreadyZero', { name: result.item.name }), 'warning');
        return;
      case 'notFound':
        haptics.warning();
        openUnknownBarcode(result.barcode, 'remove');
        return;
    }
  };

  const onBarcodeScanned = async ({ data }: BarcodeScanningResult) => {
    if (busy.current || !gate.shouldHandle(data, Date.now())) {
      return;
    }
    const barcode = normalizeBarcode(data);
    if (barcode === null) {
      return;
    }
    busy.current = true;
    try {
      await handleScan(barcode);
    } catch (error) {
      console.error(error);
      haptics.warning();
      showToast(t('common.somethingWentWrong'), 'warning');
    } finally {
      busy.current = false;
    }
  };

  const hint = isCapture ? t('scanner.hintCapture') : mode === 'add' ? t('scanner.hintAdd') : t('scanner.hintRemove');
  const frameColor = isCapture ? colors.white : mode === 'add' ? colors.green : colors.orange;

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />

      {permission?.granted ? (
        <>
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            active={isFocused}
            enableTorch={torchOn}
            barcodeScannerSettings={{ barcodeTypes: BARCODE_TYPES }}
            onBarcodeScanned={isFocused ? (result) => void onBarcodeScanned(result) : undefined}
          />
          <View style={styles.center} pointerEvents="none">
            <View style={[styles.frame, { borderColor: frameColor }]} />
            <Text style={styles.hint}>{hint}</Text>
          </View>
        </>
      ) : permission ? (
        <PermissionMessage
          canAskAgain={permission.canAskAgain}
          onAllow={() => void requestPermission()}
          onOpenSettings={() => void Linking.openSettings()}
        />
      ) : null}

      {/* Top bar: close and flashlight */}
      <View style={[styles.topBar, { top: insets.top + 8 }]}>
        <CircleButton symbol="xmark" label={t('scanner.close')} onPress={() => router.back()} />
        {permission?.granted ? (
          <CircleButton
            symbol={torchOn ? 'flashlight.on.fill' : 'flashlight.off.fill'}
            label={torchOn ? t('scanner.torchOff') : t('scanner.torchOn')}
            active={torchOn}
            onPress={() => setTorchOn((on) => !on)}
          />
        ) : null}
      </View>

      {/* Bottom: switch between Add and Remove */}
      {!isCapture && permission?.granted ? (
        <View style={[styles.bottomBar, { bottom: insets.bottom + 24 }]}>
          <SegmentedControl
            values={[t('scanner.modeAdd'), t('scanner.modeRemove')]}
            selectedIndex={mode === 'add' ? 0 : 1}
            onChange={(event) => {
              haptics.tap();
              setMode(event.nativeEvent.selectedSegmentIndex === 0 ? 'add' : 'remove');
            }}
            appearance="dark"
            style={styles.segmented}
          />
        </View>
      ) : null}

      <ToastHost offsetTop={56} />
    </View>
  );
}

function CircleButton({
  symbol,
  label,
  onPress,
  active,
}: {
  symbol: SFSymbol;
  label: string;
  onPress: () => void;
  active?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      style={({ pressed }) => [
        styles.circle,
        active && { backgroundColor: colors.white },
        pressed && { opacity: 0.6 },
      ]}>
      <SymbolView name={symbol} size={20} weight="semibold" tintColor={active ? '#000000' : colors.white} />
    </Pressable>
  );
}

function PermissionMessage({
  canAskAgain,
  onAllow,
  onOpenSettings,
}: {
  canAskAgain: boolean;
  onAllow: () => void;
  onOpenSettings: () => void;
}) {
  const { t } = useTranslation();
  return (
    <View style={styles.permission}>
      <SymbolView name="camera.fill" size={56} tintColor={colors.white} />
      <Text style={styles.permissionTitle}>{t('scanner.permissionTitle')}</Text>
      <Text style={styles.permissionText}>
        {canAskAgain ? t('scanner.permissionMessage') : t('scanner.permissionDeniedMessage')}
      </Text>
      <Pressable
        onPress={canAskAgain ? onAllow : onOpenSettings}
        accessibilityRole="button"
        style={({ pressed }) => [styles.permissionButton, pressed && { opacity: 0.7 }]}>
        <Text style={styles.permissionButtonText}>
          {canAskAgain ? t('scanner.permissionAllow') : t('scanner.openSettings')}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#000000',
  },
  center: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 20,
  },
  frame: {
    width: 280,
    height: 170,
    borderWidth: 3,
    borderRadius: 20,
    borderCurve: 'continuous',
  },
  hint: {
    ...typography.subheadline,
    fontWeight: '600',
    color: colors.white,
    textAlign: 'center',
    marginHorizontal: 40,
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowRadius: 6,
  },
  topBar: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  circle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomBar: {
    position: 'absolute',
    left: 40,
    right: 40,
  },
  segmented: {
    height: 40,
  },
  permission: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
    gap: 16,
  },
  permissionTitle: {
    ...typography.title2,
    color: colors.white,
    textAlign: 'center',
  },
  permissionText: {
    ...typography.body,
    color: 'rgba(255, 255, 255, 0.85)',
    textAlign: 'center',
  },
  permissionButton: {
    marginTop: 8,
    backgroundColor: colors.tint,
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 14,
    borderCurve: 'continuous',
  },
  permissionButtonText: {
    ...typography.headline,
    color: colors.white,
  },
});
