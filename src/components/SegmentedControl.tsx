/**
 * Apple's native segmented control ( Add | Remove ).
 * The library's type definitions are older than React 19, so TypeScript
 * doesn't accept it as a component; this re-export gives it the right type.
 */
import NativeSegmentedControl, { type SegmentedControlProps } from '@react-native-segmented-control/segmented-control';
import type { ComponentType } from 'react';

export const SegmentedControl = NativeSegmentedControl as unknown as ComponentType<SegmentedControlProps>;
